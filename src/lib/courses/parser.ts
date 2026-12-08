export interface ParsedSubtopicDraft {
  id: string;
  title: string;
}

export interface ParsedChapterDraft {
  id: string;
  title: string;
  subtopics: ParsedSubtopicDraft[];
}

export interface UnclassifiedLineDraft {
  id: string;
  text: string;
}

export interface SyllabusParseResult {
  chapters: ParsedChapterDraft[];
  unclassified: UnclassifiedLineDraft[];
  warnings: string[];
  duplicateWarningCount: number;
}

const EXPLICIT_CHAPTER_RE =
  /^(?:#{1,3}\s+|(?:chapter|unit|module|section|part)\s+[\divxlcdm]+[\s:.\-–—]*|(?:[IVXLCDM]+)\.\s+)/i;

const DECIMAL_SUBTOPIC_RE = /^\d+\.\d+(?:\.\d+)*[\s.)-]+/;
const TOP_NUMBERED_HEADING_RE = /^\d+[.)]\s+/;
const ALPHA_HEADING_RE = /^[A-Z][.)]\s+/;
const BULLET_OR_SUB_RE = /^(?:[-*•–—]\s+|[a-z][.)]\s+)/;

function cleanHeading(raw: string): string {
  return raw
    .trim()
    .replace(/^#{1,3}\s+/, "")
    .replace(
      /^(?:chapter|unit|module|section|part)\s+[\divxlcdm]+[\s:.\-–—]+/i,
      "",
    )
    .replace(/^(?:[IVXLCDM]+)\.\s+/, "")
    .replace(/^[A-Z][.)]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/:$/, "")
    .trim();
}

function cleanSubtopic(raw: string): string {
  return raw
    .trim()
    .replace(DECIMAL_SUBTOPIC_RE, "")
    .replace(BULLET_OR_SUB_RE, "")
    .replace(/^\d+[.)]\s+/, "")
    .trim();
}

export function computeSyllabusWarnings(
  chapters: ParsedChapterDraft[],
  unclassified: UnclassifiedLineDraft[],
  existingChapterTitles: string[] = [],
): { warnings: string[]; duplicateWarningCount: number } {
  const warnings: string[] = [];
  let duplicateWarningCount = 0;

  const existingSet = new Set(
    existingChapterTitles.map((t) => t.trim().toLowerCase()),
  );
  const seenChapters = new Set<string>();

  for (const ch of chapters) {
    const trimmedTitle = ch.title.trim();
    if (!trimmedTitle) {
      warnings.push("One or more chapters have an empty heading.");
      continue;
    }

    if (ch.subtopics.length === 0) {
      warnings.push(
        `Chapter "${trimmedTitle}" has no subtopics — you can add subtopics or remove it.`,
      );
    }

    const key = trimmedTitle.toLowerCase();
    if (existingSet.has(key)) {
      duplicateWarningCount += 1;
      warnings.push(
        `Chapter "${trimmedTitle}" already exists in this course — new subtopics will be merged without overwriting existing progress.`,
      );
    }
    if (seenChapters.has(key)) {
      duplicateWarningCount += 1;
      warnings.push(`Duplicate chapter "${trimmedTitle}" detected in preview.`);
    }
    seenChapters.add(key);

    const seenSubs = new Set<string>();
    for (const sub of ch.subtopics) {
      const subTitle = sub.title.trim();
      if (!subTitle) continue;
      const subKey = subTitle.toLowerCase();
      if (seenSubs.has(subKey)) {
        duplicateWarningCount += 1;
        warnings.push(
          `Duplicate subtopic "${subTitle}" in chapter "${trimmedTitle}".`,
        );
      }
      seenSubs.add(subKey);
    }
  }

  if (unclassified.length > 0) {
    warnings.push(
      `${unclassified.length} unclassified ${unclassified.length === 1 ? "line" : "lines"} need manual review before importing.`,
    );
  }

  return { warnings, duplicateWarningCount };
}

export function parseRawSyllabus(
  rawText: string,
  existingChapterTitles: string[] = [],
): SyllabusParseResult {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return {
      chapters: [],
      unclassified: [],
      warnings: [],
      duplicateWarningCount: 0,
    };
  }

  const chapters: ParsedChapterDraft[] = [];
  const unclassified: UnclassifiedLineDraft[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-${++seq}`;

  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((b) => b.split("\n").filter((line) => line.trim().length > 0))
    .filter((lines) => lines.length > 0);

  // Check if decimal textbook numbering (1. / 1.1) or explicit headings are present
  const allLines = normalized
    .split("\n")
    .filter((line) => line.trim().length > 0);
  const hasDecimalNumbering = allLines.some((l) =>
    DECIMAL_SUBTOPIC_RE.test(l.trim()),
  );
  const hasExplicitChapters = allLines.some((l) =>
    EXPLICIT_CHAPTER_RE.test(l.trim()),
  );

  if (blocks.length > 1 && !hasDecimalNumbering && !hasExplicitChapters) {
    for (const lines of blocks) {
      if (lines.length === 1) {
        // Single isolated line between blank lines: ambiguous — flag as unclassified
        unclassified.push({
          id: nextId("unc"),
          text: lines[0]!.trim(),
        });
        continue;
      }

      const firstLine = lines[0]!;
      const title = cleanHeading(firstLine) || firstLine.trim();
      const subtopics: ParsedSubtopicDraft[] = [];

      for (let i = 1; i < lines.length; i += 1) {
        const cleaned = cleanSubtopic(lines[i]!);
        if (cleaned) {
          subtopics.push({ id: nextId("sub"), title: cleaned });
        }
      }

      chapters.push({ id: nextId("ch"), title, subtopics });
    }
  } else {
    let current: ParsedChapterDraft | null = null;

    for (const rawLine of allLines) {
      const isIndented = /^\s{2,}|\t/.test(rawLine);
      const trimmed = rawLine.trim();
      const isDecimalSub = DECIMAL_SUBTOPIC_RE.test(trimmed);
      const isBullet = BULLET_OR_SUB_RE.test(trimmed);
      const isExplicit = EXPLICIT_CHAPTER_RE.test(trimmed) && !isIndented;
      const isTopNumbered =
        TOP_NUMBERED_HEADING_RE.test(trimmed) && !isIndented && !isDecimalSub;
      const isAlphaHeading = ALPHA_HEADING_RE.test(trimmed) && !isIndented;

      if (
        isExplicit ||
        (hasDecimalNumbering && isTopNumbered) ||
        isAlphaHeading
      ) {
        const title = cleanHeading(trimmed) || trimmed;
        current = { id: nextId("ch"), title, subtopics: [] };
        chapters.push(current);
      } else if (isIndented || isBullet || isDecimalSub) {
        const cleaned = cleanSubtopic(trimmed);
        if (!current) {
          unclassified.push({ id: nextId("unc"), text: trimmed });
        } else if (cleaned) {
          current.subtopics.push({ id: nextId("sub"), title: cleaned });
        }
      } else if (
        !current ||
        (current.subtopics.length > 0 && !isTopNumbered)
      ) {
        const title = cleanHeading(trimmed) || trimmed;
        current = { id: nextId("ch"), title, subtopics: [] };
        chapters.push(current);
      } else {
        const cleaned = cleanSubtopic(trimmed);
        if (cleaned) {
          current.subtopics.push({ id: nextId("sub"), title: cleaned });
        }
      }
    }
  }

  const { warnings, duplicateWarningCount } = computeSyllabusWarnings(
    chapters,
    unclassified,
    existingChapterTitles,
  );

  return { chapters, unclassified, warnings, duplicateWarningCount };
}
