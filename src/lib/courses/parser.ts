export interface ParsedSubtopicDraft {
  id: string;
  title: string;
}

export interface ParsedChapterDraft {
  id: string;
  title: string;
  subtopics: ParsedSubtopicDraft[];
}

export interface ParsedUnitDraft {
  id: string;
  title: string;
  chapters: ParsedChapterDraft[];
}

export interface UnclassifiedLineDraft {
  id: string;
  text: string;
}

export interface SyllabusParseResult {
  units: ParsedUnitDraft[];
  unclassified: UnclassifiedLineDraft[];
  warnings: string[];
  duplicateWarningCount: number;
}

// Strip markdown bold/italic wrappers & decorative leading emojis for classification
function unwrapDecorations(raw: string): string {
  return raw
    .trim()
    .replace(/^[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F\s]+/u, "")
    .replace(/^\*{1,3}(.*?)\*{1,3}$/, "$1")
    .replace(/^_{1,2}(.*?)_{1,2}$/, "$1")
    .trim();
}

// Matches UNIT 1, UNIT - 1, UNIT – 1, UNIT — I, UNIT 01: Title, MODULE 2, PART III, # Heading
const UNIT_RE =
  /^(?:#\s+|(?:unit|module|part)\s*[-–—:.\s]*\s*(?:\d+|[IVXLCDM]+)(?:$|[\s:.\-–—]))/i;

// Matches Chapter 1, Topic 2, Lesson 3, Section 1, ## Heading, 1. Heading, A. Heading
const EXPLICIT_CHAPTER_RE =
  /^(?:##{1,2}\s+|(?:chapter|lesson|topic|section)\s*[-–—:.\s]*\s*(?:\d+|[IVXLCDM]+)(?:$|[\s:.\-–—]))/i;

const TOP_NUMBERED_RE = /^\d+[.)]\s+/;
const ALPHA_UPPER_RE = /^[A-Z][.)]\s+/;
const DECIMAL_SUB_RE = /^\d+\.\d+(?:\.\d+)*[\s.)-]+/;
const BULLET_RE = /^(?:[-*•◦▪‣→–—]\s+|[a-z][.)]\s+)/;

function cleanUnitTitle(raw: string): string {
  return unwrapDecorations(raw)
    .replace(/^#\s+/, "")
    .replace(/:$/, "")
    .trim();
}

function cleanChapterTitle(raw: string): string {
  return unwrapDecorations(raw)
    .replace(/^#{1,4}\s+/, "")
    .replace(
      /^(?:chapter|lesson|topic|section)\s*[-–—:.\s]*\s*(?:\d+|[IVXLCDM]+)[\s:.\-–—]+/i,
      "",
    )
    .replace(/^\d+[.)]\s+/, "")
    .replace(/^[A-Z][.)]\s+/, "")
    .replace(/:$/, "")
    .trim();
}

function cleanSubtopicTitle(raw: string): string {
  return unwrapDecorations(raw)
    .replace(DECIMAL_SUB_RE, "")
    .replace(BULLET_RE, "")
    .replace(/^\d+[.)]\s+/, "")
    .trim();
}

export function computeSyllabusWarnings(
  units: ParsedUnitDraft[],
  unclassified: UnclassifiedLineDraft[],
  existingUnitTitles: string[] = [],
  existingChapterTitles: string[] = [],
): { warnings: string[]; duplicateWarningCount: number } {
  const warnings: string[] = [];
  let duplicateWarningCount = 0;

  const existingUnits = new Set(
    existingUnitTitles.map((t) => t.trim().toLowerCase()),
  );
  const existingChapters = new Set(
    existingChapterTitles.map((t) => t.trim().toLowerCase()),
  );
  const seenUnits = new Set<string>();
  const seenChapters = new Set<string>();

  for (const unit of units) {
    const uTitle = unit.title.trim();
    if (!uTitle) {
      warnings.push("One or more units have an empty title.");
    } else {
      const uKey = uTitle.toLowerCase();
      if (existingUnits.has(uKey)) {
        duplicateWarningCount += 1;
        warnings.push(
          `Unit "${uTitle}" already exists — new chapters will be merged without overwriting progress.`,
        );
      }
      if (seenUnits.has(uKey)) {
        duplicateWarningCount += 1;
        warnings.push(`Duplicate unit "${uTitle}" detected in preview.`);
      }
      seenUnits.add(uKey);
    }

    if (unit.chapters.length === 0) {
      warnings.push(`Unit "${uTitle || "Untitled"}" has no chapters.`);
    }

    for (const ch of unit.chapters) {
      const cTitle = ch.title.trim();
      if (!cTitle) {
        warnings.push("One or more chapters have an empty title.");
        continue;
      }
      if (ch.subtopics.length === 0) {
        warnings.push(`Chapter "${cTitle}" has no subtopics.`);
      }

      const cKey = cTitle.toLowerCase();
      if (existingChapters.has(cKey)) {
        duplicateWarningCount += 1;
        warnings.push(
          `Chapter "${cTitle}" already exists — new subtopics will be merged without overwriting progress.`,
        );
      }
      if (seenChapters.has(cKey)) {
        duplicateWarningCount += 1;
        warnings.push(`Duplicate chapter "${cTitle}" detected in preview.`);
      }
      seenChapters.add(cKey);

      const seenSubs = new Set<string>();
      for (const sub of ch.subtopics) {
        const sTitle = sub.title.trim();
        if (!sTitle) continue;
        const sKey = sTitle.toLowerCase();
        if (seenSubs.has(sKey)) {
          duplicateWarningCount += 1;
          warnings.push(`Duplicate subtopic "${sTitle}" in "${cTitle}".`);
        }
        seenSubs.add(sKey);
      }
    }
  }

  if (unclassified.length > 0) {
    warnings.push(
      `${unclassified.length} unclassified ${unclassified.length === 1 ? "line" : "lines"} need manual review.`,
    );
  }

  return { warnings, duplicateWarningCount };
}

export function parseRawSyllabus(
  rawText: string,
  existingUnitTitles: string[] = [],
  existingChapterTitles: string[] = [],
): SyllabusParseResult {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return {
      units: [],
      unclassified: [],
      warnings: [],
      duplicateWarningCount: 0,
    };
  }

  const units: ParsedUnitDraft[] = [];
  const unclassified: UnclassifiedLineDraft[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-${++seq}`;

  const rawLines = normalized.split("\n");
  const nonEmptyLines = rawLines.filter((l) => l.trim().length > 0);

  const hasAnyUnitHeading = nonEmptyLines.some((l) => {
    const unwrapped = unwrapDecorations(l);
    return UNIT_RE.test(unwrapped);
  });

  if (hasAnyUnitHeading) {
    let currentUnit: ParsedUnitDraft | null = null;
    let currentChapter: ParsedChapterDraft | null = null;
    let sawBlankLine = false;

    for (const rawLine of rawLines) {
      if (rawLine.trim().length === 0) {
        sawBlankLine = true;
        continue;
      }

      const indentMatch = /^(\s*)/.exec(rawLine);
      const indent = indentMatch
        ? indentMatch[1]!.replace(/\t/g, "  ").length
        : 0;
      const trimmed = rawLine.trim();
      const unwrapped = unwrapDecorations(trimmed);

      const isUnit = UNIT_RE.test(unwrapped);
      const isBullet = BULLET_RE.test(trimmed);
      const isDecimalSub = DECIMAL_SUB_RE.test(unwrapped);
      const isExplicitChapter = EXPLICIT_CHAPTER_RE.test(unwrapped);
      const isTopNumbered =
        TOP_NUMBERED_RE.test(unwrapped) && !isDecimalSub && indent <= 2;
      const isAlphaHeading = ALPHA_UPPER_RE.test(unwrapped) && indent <= 2;

      if (isUnit) {
        // Close previous chapter & unit, start a fresh unit
        currentUnit = {
          id: nextId("unit"),
          title: cleanUnitTitle(trimmed) || unwrapped,
          chapters: [],
        };
        units.push(currentUnit);
        currentChapter = null;
        sawBlankLine = false;
        continue;
      }

      if (!currentUnit) {
        // Content appearing before the first Unit heading -> unclassified
        unclassified.push({ id: nextId("unc"), text: trimmed });
        sawBlankLine = false;
        continue;
      }

      const startsNewChapter =
        isExplicitChapter ||
        isTopNumbered ||
        isAlphaHeading ||
        (!isBullet &&
          !isDecimalSub &&
          indent === 0 &&
          (!currentChapter || (sawBlankLine && currentChapter.subtopics.length > 0)));

      if (startsNewChapter) {
        currentChapter = {
          id: nextId("ch"),
          title: cleanChapterTitle(trimmed) || unwrapped,
          subtopics: [],
        };
        currentUnit.chapters.push(currentChapter);
        sawBlankLine = false;
        continue;
      }

      // Subtopic under current chapter
      if (!currentChapter) {
        currentChapter = {
          id: nextId("ch"),
          title: currentUnit.title,
          subtopics: [],
        };
        currentUnit.chapters.push(currentChapter);
      }

      const cleanedSub = cleanSubtopicTitle(trimmed);
      if (cleanedSub) {
        currentChapter.subtopics.push({
          id: nextId("sub"),
          title: cleanedSub,
        });
      }
      sawBlankLine = false;
    }
  } else {
    // Fallback when no Unit headings exist in the text: group chapters under Unit 1
    const blocks = normalized
      .split(/\n\s*\n+/)
      .map((b) => b.split("\n").filter((line) => line.trim().length > 0))
      .filter((lines) => lines.length > 0);

    const defaultUnit: ParsedUnitDraft = {
      id: nextId("unit"),
      title: "Unit 1",
      chapters: [],
    };

    if (blocks.length > 1) {
      for (const lines of blocks) {
        if (lines.length === 1) {
          unclassified.push({ id: nextId("unc"), text: lines[0]!.trim() });
          continue;
        }
        const chTitle =
          cleanChapterTitle(lines[0]!) || unwrapDecorations(lines[0]!);
        const subtopics: ParsedSubtopicDraft[] = [];
        for (let i = 1; i < lines.length; i += 1) {
          const cleaned = cleanSubtopicTitle(lines[i]!);
          if (cleaned) subtopics.push({ id: nextId("sub"), title: cleaned });
        }
        defaultUnit.chapters.push({
          id: nextId("ch"),
          title: chTitle,
          subtopics,
        });
      }
    } else {
      let currentChapter: ParsedChapterDraft | null = null;
      for (const rawLine of nonEmptyLines) {
        const isIndented = /^\s{2,}|\t/.test(rawLine);
        const trimmed = rawLine.trim();
        const unwrapped = unwrapDecorations(trimmed);
        const isSub =
          isIndented ||
          BULLET_RE.test(trimmed) ||
          DECIMAL_SUB_RE.test(unwrapped);

        if (!isSub && (!currentChapter || currentChapter.subtopics.length > 0)) {
          currentChapter = {
            id: nextId("ch"),
            title: cleanChapterTitle(trimmed) || unwrapped,
            subtopics: [],
          };
          defaultUnit.chapters.push(currentChapter);
        } else if (currentChapter) {
          const cleaned = cleanSubtopicTitle(trimmed);
          if (cleaned) {
            currentChapter.subtopics.push({
              id: nextId("sub"),
              title: cleaned,
            });
          }
        } else {
          unclassified.push({ id: nextId("unc"), text: trimmed });
        }
      }
    }

    if (defaultUnit.chapters.length > 0) {
      units.push(defaultUnit);
    }
  }

  const { warnings, duplicateWarningCount } = computeSyllabusWarnings(
    units,
    unclassified,
    existingUnitTitles,
    existingChapterTitles,
  );

  return { units, unclassified, warnings, duplicateWarningCount };
}
