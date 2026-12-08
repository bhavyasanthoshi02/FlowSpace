export interface ParsedChapterDraft {
  id: string;
  title: string;
  subtopics: Array<{ id: string; title: string }>;
}

export interface SyllabusParseResult {
  chapters: ParsedChapterDraft[];
  warnings: string[];
}

const EXPLICIT_CHAPTER_RE =
  /^(?:#{1,3}\s+|(?:chapter|unit|module|section|part)\s+[\divxlcdm]+[\s:.\-–—]*|(?:[IVXLCDM]+)\.\s+)/i;

const BULLET_OR_NUMBER_RE =
  /^(?:[-*•–—]\s+|\d+[.)]\s+|[a-zA-Z][.)]\s+)/;

function cleanHeading(raw: string): string {
  return raw
    .trim()
    .replace(/^#{1,3}\s+/, "")
    .replace(/^(?:chapter|unit|module|section|part)\s+[\divxlcdm]+[\s:.\-–—]+/i, "")
    .replace(/^(?:[IVXLCDM]+)\.\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/:$/, "")
    .trim();
}

function cleanSubtopic(raw: string): string {
  return raw.trim().replace(BULLET_OR_NUMBER_RE, "").trim();
}

export function parseRawSyllabus(
  rawText: string,
  existingChapterTitles: string[] = [],
): SyllabusParseResult {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return { chapters: [], warnings: [] };
  }

  const warnings: string[] = [];
  const chapters: ParsedChapterDraft[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-${++seq}`;

  // Split into blank-line-separated blocks first
  const blocks = normalized
    .split(/\n\s*\n+/)
    .map((b) => b.split("\n").filter((line) => line.trim().length > 0))
    .filter((lines) => lines.length > 0);

  const hasMultipleBlocks = blocks.length > 1;

  if (hasMultipleBlocks) {
    for (const lines of blocks) {
      const firstLine = lines[0]!;
      const title = cleanHeading(firstLine) || firstLine.trim();
      const subtopics: Array<{ id: string; title: string }> = [];

      for (let i = 1; i < lines.length; i += 1) {
        const cleaned = cleanSubtopic(lines[i]!);
        if (cleaned) {
          subtopics.push({ id: nextId("sub"), title: cleaned });
        }
      }

      if (subtopics.length === 0) {
        warnings.push(
          `Chapter "${title}" has no detected subtopics — you can add or merge it in the preview.`,
        );
      }

      chapters.push({
        id: nextId("ch"),
        title,
        subtopics,
      });
    }
  } else {
    // Single continuous block: detect headings via explicit markers or indentation/bullets
    const lines = blocks[0] ?? [];
    let current: ParsedChapterDraft | null = null;

    for (const rawLine of lines) {
      const isIndented = /^\s{2,}|\t/.test(rawLine);
      const trimmed = rawLine.trim();
      const isBullet = BULLET_OR_NUMBER_RE.test(trimmed);
      const isExplicitHeading = EXPLICIT_CHAPTER_RE.test(trimmed) && !isIndented;

      if (isExplicitHeading || (!isIndented && !isBullet && !current)) {
        const title = cleanHeading(trimmed) || trimmed;
        current = { id: nextId("ch"), title, subtopics: [] };
        chapters.push(current);
      } else if (!isIndented && !isBullet && current && current.subtopics.length > 0) {
        // Plain non-bullet line after bulleted/indented subtopics starts a new chapter
        const title = cleanHeading(trimmed) || trimmed;
        current = { id: nextId("ch"), title, subtopics: [] };
        chapters.push(current);
      } else {
        const cleaned = cleanSubtopic(trimmed);
        if (!current) {
          current = { id: nextId("ch"), title: "General", subtopics: [] };
          chapters.push(current);
          warnings.push(
            'No top-level chapter heading was detected; items were placed under "General".',
          );
        }
        if (cleaned) {
          current.subtopics.push({ id: nextId("sub"), title: cleaned });
        }
      }
    }
  }

  // Duplicate detection (within import & against existing chapters)
  const existingSet = new Set(
    existingChapterTitles.map((t) => t.trim().toLowerCase()),
  );
  const seenChapters = new Set<string>();

  for (const ch of chapters) {
    const key = ch.title.trim().toLowerCase();
    if (existingSet.has(key)) {
      warnings.push(
        `Chapter "${ch.title}" already exists in this course — new subtopics will be merged without overwriting existing progress.`,
      );
    }
    if (seenChapters.has(key)) {
      warnings.push(`Duplicate chapter "${ch.title}" detected in pasted text.`);
    }
    seenChapters.add(key);

    const seenSubs = new Set<string>();
    for (const sub of ch.subtopics) {
      const subKey = sub.title.trim().toLowerCase();
      if (seenSubs.has(subKey)) {
        warnings.push(
          `Duplicate subtopic "${sub.title}" in chapter "${ch.title}".`,
        );
      }
      seenSubs.add(subKey);
    }
  }

  return { chapters, warnings };
}
