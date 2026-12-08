"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  computeSyllabusWarnings,
  parseRawSyllabus,
  type ParsedUnitDraft,
  type UnclassifiedLineDraft,
} from "@/lib/courses/parser";
import styles from "./Courses.module.css";

interface SyllabusImporterProps {
  existingUnitTitles: string[];
  existingChapterTitles: string[];
  initialRawText?: string;
  isImporting: boolean;
  onConfirmImport: (payload: {
    mode: "MERGE" | "REPLACE";
    units: Array<{
      title: string;
      chapters: Array<{ title: string; subtopics: string[] }>;
    }>;
  }) => void;
  onClose: () => void;
}

export function SyllabusImporter({
  existingUnitTitles,
  existingChapterTitles,
  initialRawText = "",
  isImporting,
  onConfirmImport,
  onClose,
}: SyllabusImporterProps) {
  const [step, setStep] = useState<"paste" | "preview">("paste");
  const [rawText, setRawText] = useState(initialRawText);
  const [importMode, setImportMode] = useState<"MERGE" | "REPLACE">("MERGE");
  const [units, setUnits] = useState<ParsedUnitDraft[]>([]);
  const [unclassified, setUnclassified] = useState<UnclassifiedLineDraft[]>([]);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [modifiedCount, setModifiedCount] = useState(0);

  const { warnings, duplicateWarningCount } = useMemo(
    () =>
      computeSyllabusWarnings(
        units,
        unclassified,
        existingUnitTitles,
        existingChapterTitles,
      ),
    [units, unclassified, existingUnitTitles, existingChapterTitles],
  );

  const totalChapters = useMemo(
    () => units.reduce((sum, u) => sum + u.chapters.length, 0),
    [units],
  );
  const totalSubtopics = useMemo(
    () =>
      units.reduce(
        (sum, u) =>
          sum + u.chapters.reduce((s2, c) => s2 + c.subtopics.length, 0),
        0,
      ),
    [units],
  );

  const allChaptersFlat = useMemo(
    () =>
      units.flatMap((u) =>
        u.chapters.map((c) => ({
          unitId: u.id,
          unitTitle: u.title,
          chapterId: c.id,
          chapterTitle: c.title,
        })),
      ),
    [units],
  );

  function handlePreview() {
    const parsed = parseRawSyllabus(
      rawText,
      existingUnitTitles,
      existingChapterTitles,
    );
    setUnits(parsed.units);
    setUnclassified(parsed.unclassified);
    setCollapsedIds(new Set());
    setModifiedCount(0);
    setStep("preview");
  }

  function markModified() {
    setModifiedCount((c) => c + 1);
  }

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function moveUnit(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= units.length) return;
    setUnits((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved!);
      return next;
    });
    markModified();
  }

  function moveChapterOrder(unitId: string, chIdx: number, delta: -1 | 1) {
    setUnits((prev) =>
      prev.map((u) => {
        if (u.id !== unitId) return u;
        const target = chIdx + delta;
        if (target < 0 || target >= u.chapters.length) return u;
        const nextChs = [...u.chapters];
        const [moved] = nextChs.splice(chIdx, 1);
        nextChs.splice(target, 0, moved!);
        return { ...u, chapters: nextChs };
      }),
    );
    markModified();
  }

  function moveChapterToUnit(
    fromUnitId: string,
    chapterId: string,
    toUnitId: string,
  ) {
    if (fromUnitId === toUnitId) return;
    setUnits((prev) => {
      let movedCh: ParsedUnitDraft["chapters"][number] | null = null;
      const without = prev.map((u) => {
        if (u.id !== fromUnitId) return u;
        movedCh = u.chapters.find((c) => c.id === chapterId) ?? null;
        return {
          ...u,
          chapters: u.chapters.filter((c) => c.id !== chapterId),
        };
      });
      if (!movedCh) return prev;
      return without.map((u) =>
        u.id === toUnitId ? { ...u, chapters: [...u.chapters, movedCh!] } : u,
      );
    });
    markModified();
  }

  function moveSubtopicOrder(
    unitId: string,
    chapterId: string,
    subIdx: number,
    delta: -1 | 1,
  ) {
    setUnits((prev) =>
      prev.map((u) => {
        if (u.id !== unitId) return u;
        return {
          ...u,
          chapters: u.chapters.map((c) => {
            if (c.id !== chapterId) return c;
            const target = subIdx + delta;
            if (target < 0 || target >= c.subtopics.length) return c;
            const nextSubs = [...c.subtopics];
            const [moved] = nextSubs.splice(subIdx, 1);
            nextSubs.splice(target, 0, moved!);
            return { ...c, subtopics: nextSubs };
          }),
        };
      }),
    );
    markModified();
  }

  function handleConfirm() {
    const cleaned = units
      .map((u) => ({
        title: u.title.trim(),
        chapters: u.chapters
          .map((c) => ({
            title: c.title.trim(),
            subtopics: c.subtopics.map((s) => s.title.trim()).filter(Boolean),
          }))
          .filter((c) => c.title.length > 0),
      }))
      .filter((u) => u.title.length > 0);
    if (cleaned.length === 0) return;
    onConfirmImport({ mode: importMode, units: cleaned });
  }

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          {step === "paste"
            ? "Import Syllabus (Units → Chapters → Subtopics)"
            : "Review & Edit Parsed Syllabus"}
        </h2>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={onClose}
        >
          <X size={14} /> Close
        </button>
      </div>

      {step === "paste" ? (
        <>
          <div className={styles.field}>
            <label htmlFor="raw-syllabus-input" className={styles.label}>
              Paste raw syllabus text (Unit/Module headings, Chapters, and
              Subtopics)
            </label>
            <textarea
              id="raw-syllabus-input"
              className={styles.textarea}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                "Unit 1: Linear Data Structures\n1. Arrays\n- Introduction to Arrays\n- Array Traversal\n2. Linked Lists\n- Singly Linked List\n- Doubly Linked List"
              }
            />
          </div>

          <div className={styles.actionsRow}>
            <button
              type="button"
              className={styles.primaryButton}
              disabled={!rawText.trim()}
              onClick={handlePreview}
            >
              Preview Syllabus
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={onClose}
            >
              Cancel
            </button>
          </div>
        </>
      ) : (
        <>
          <div className={styles.actionsRow}>
            <span className={`${styles.pill} ${styles.pillApricot}`}>
              {units.length} units
            </span>
            <span className={`${styles.pill} ${styles.pillApricot}`}>
              {totalChapters} chapters
            </span>
            <span className={`${styles.pill} ${styles.pillSage}`}>
              {totalSubtopics} subtopics
            </span>
            <span className={styles.pill}>{modifiedCount} modified</span>
            {unclassified.length > 0 ? (
              <span className={styles.pill}>
                {unclassified.length} unclassified
              </span>
            ) : null}
            {duplicateWarningCount > 0 ? (
              <span className={styles.pill}>
                {duplicateWarningCount} duplicate warnings
              </span>
            ) : null}
          </div>

          {warnings.map((w, i) => (
            <div key={i} className={styles.bannerWarn}>
              {w}
            </div>
          ))}

          <div className={styles.actionsRow}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setCollapsedIds(new Set())}
            >
              Expand All
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() =>
                setCollapsedIds(new Set(units.map((u) => u.id)))
              }
            >
              Collapse All
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                setUnits((prev) => [
                  ...prev,
                  {
                    id: `unit-${Date.now()}`,
                    title: `Unit ${prev.length + 1}`,
                    chapters: [],
                  },
                ]);
                markModified();
              }}
            >
              <Plus size={13} /> Add Unit
            </button>
          </div>

          {units.map((unit, uIdx) => {
            const isUnitCollapsed = collapsedIds.has(unit.id);
            return (
              <div key={unit.id} className={styles.previewChapter}>
                <div className={styles.actionsRow}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => toggleCollapse(unit.id)}
                  >
                    {isUnitCollapsed ? (
                      <ChevronRight size={14} />
                    ) : (
                      <ChevronDown size={14} />
                    )}
                  </button>
                  <input
                    type="text"
                    className={styles.input}
                    style={{ flex: 1, minWidth: 160, fontWeight: 800 }}
                    aria-label={`Unit ${uIdx + 1} title`}
                    value={unit.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setUnits((prev) =>
                        prev.map((u) =>
                          u.id === unit.id ? { ...u, title: val } : u,
                        ),
                      );
                      markModified();
                    }}
                  />
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={uIdx === 0}
                    aria-label="Move unit up"
                    onClick={() => moveUnit(uIdx, -1)}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={uIdx === units.length - 1}
                    aria-label="Move unit down"
                    onClick={() => moveUnit(uIdx, 1)}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => {
                      setUnits((prev) =>
                        prev.map((u) =>
                          u.id === unit.id
                            ? {
                                ...u,
                                chapters: [
                                  ...u.chapters,
                                  {
                                    id: `ch-${Date.now()}`,
                                    title: "New Chapter",
                                    subtopics: [],
                                  },
                                ],
                              }
                            : u,
                        ),
                      );
                      markModified();
                    }}
                  >
                    <Plus size={13} /> Chapter
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    aria-label="Delete unit"
                    onClick={() => {
                      setUnits((prev) => prev.filter((u) => u.id !== unit.id));
                      markModified();
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {!isUnitCollapsed
                  ? unit.chapters.map((ch, chIdx) => (
                      <div
                        key={ch.id}
                        className={styles.previewChapter}
                        style={{ marginLeft: 16 }}
                      >
                        <div className={styles.actionsRow}>
                          <input
                            type="text"
                            className={styles.input}
                            style={{ flex: 1, minWidth: 140 }}
                            aria-label={`Chapter ${chIdx + 1} title`}
                            value={ch.title}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUnits((prev) =>
                                prev.map((u) =>
                                  u.id === unit.id
                                    ? {
                                        ...u,
                                        chapters: u.chapters.map((c) =>
                                          c.id === ch.id
                                            ? { ...c, title: val }
                                            : c,
                                        ),
                                      }
                                    : u,
                                ),
                              );
                              markModified();
                            }}
                          />
                          {units.length > 1 ? (
                            <select
                              aria-label="Move chapter to unit"
                              className={styles.statusSelect}
                              value={unit.id}
                              onChange={(e) =>
                                moveChapterToUnit(
                                  unit.id,
                                  ch.id,
                                  e.target.value,
                                )
                              }
                            >
                              {units.map((targetU) => (
                                <option key={targetU.id} value={targetU.id}>
                                  {targetU.title || "Untitled Unit"}
                                </option>
                              ))}
                            </select>
                          ) : null}
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            disabled={chIdx === 0}
                            aria-label="Move chapter up"
                            onClick={() => moveChapterOrder(unit.id, chIdx, -1)}
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            disabled={chIdx === unit.chapters.length - 1}
                            aria-label="Move chapter down"
                            onClick={() => moveChapterOrder(unit.id, chIdx, 1)}
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => {
                              setUnits((prev) =>
                                prev.map((u) =>
                                  u.id === unit.id
                                    ? {
                                        ...u,
                                        chapters: u.chapters.map((c) =>
                                          c.id === ch.id
                                            ? {
                                                ...c,
                                                subtopics: [
                                                  ...c.subtopics,
                                                  {
                                                    id: `sub-${Date.now()}`,
                                                    title: "New subtopic",
                                                  },
                                                ],
                                              }
                                            : c,
                                        ),
                                      }
                                    : u,
                                ),
                              );
                              markModified();
                            }}
                          >
                            <Plus size={12} /> Subtopic
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            aria-label="Delete chapter"
                            onClick={() => {
                              setUnits((prev) =>
                                prev.map((u) =>
                                  u.id === unit.id
                                    ? {
                                        ...u,
                                        chapters: u.chapters.filter(
                                          (c) => c.id !== ch.id,
                                        ),
                                      }
                                    : u,
                                ),
                              );
                              markModified();
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>

                        {ch.subtopics.map((sub, subIdx) => (
                          <div key={sub.id} className={styles.previewSubRow}>
                            <input
                              type="text"
                              className={styles.input}
                              style={{ flex: 1, minWidth: 140 }}
                              value={sub.title}
                              onChange={(e) => {
                                const val = e.target.value;
                                setUnits((prev) =>
                                  prev.map((u) =>
                                    u.id === unit.id
                                      ? {
                                          ...u,
                                          chapters: u.chapters.map((c) =>
                                            c.id === ch.id
                                              ? {
                                                  ...c,
                                                  subtopics: c.subtopics.map(
                                                    (s) =>
                                                      s.id === sub.id
                                                        ? { ...s, title: val }
                                                        : s,
                                                  ),
                                                }
                                              : c,
                                          ),
                                        }
                                      : u,
                                  ),
                                );
                                markModified();
                              }}
                            />
                            <button
                              type="button"
                              className={styles.secondaryButton}
                              disabled={subIdx === 0}
                              aria-label="Move subtopic up"
                              onClick={() =>
                                moveSubtopicOrder(unit.id, ch.id, subIdx, -1)
                              }
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              className={styles.secondaryButton}
                              disabled={subIdx === ch.subtopics.length - 1}
                              aria-label="Move subtopic down"
                              onClick={() =>
                                moveSubtopicOrder(unit.id, ch.id, subIdx, 1)
                              }
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              className={styles.secondaryButton}
                              aria-label="Delete subtopic"
                              onClick={() => {
                                setUnits((prev) =>
                                  prev.map((u) =>
                                    u.id === unit.id
                                      ? {
                                          ...u,
                                          chapters: u.chapters.map((c) =>
                                            c.id === ch.id
                                              ? {
                                                  ...c,
                                                  subtopics:
                                                    c.subtopics.filter(
                                                      (s) => s.id !== sub.id,
                                                    ),
                                                }
                                              : c,
                                          ),
                                        }
                                      : u,
                                  ),
                                );
                                markModified();
                              }}
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ))}
                      </div>
                    ))
                  : null}
              </div>
            );
          })}

          {unclassified.length > 0 ? (
            <div className={styles.previewChapter}>
              <span className={styles.label}>
                Unclassified Content (review before importing)
              </span>
              {unclassified.map((u) => (
                <div key={u.id} className={styles.actionsRow}>
                  <input
                    type="text"
                    className={styles.input}
                    style={{ flex: 1, minWidth: 140 }}
                    value={u.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setUnclassified((prev) =>
                        prev.map((item) =>
                          item.id === u.id ? { ...item, text: val } : item,
                        ),
                      );
                      markModified();
                    }}
                  />
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => {
                      setUnits((prev) => [
                        ...prev,
                        {
                          id: `unit-${Date.now()}`,
                          title: u.text.trim() || "New Unit",
                          chapters: [],
                        },
                      ]);
                      setUnclassified((prev) =>
                        prev.filter((item) => item.id !== u.id),
                      );
                      markModified();
                    }}
                  >
                    Make Unit
                  </button>
                  {allChaptersFlat.length > 0 ? (
                    <select
                      aria-label="Move unclassified line into chapter"
                      className={styles.statusSelect}
                      defaultValue=""
                      onChange={(e) => {
                        const targetChId = e.target.value;
                        if (!targetChId) return;
                        setUnits((prev) =>
                          prev.map((unit) => ({
                            ...unit,
                            chapters: unit.chapters.map((c) =>
                              c.id === targetChId
                                ? {
                                    ...c,
                                    subtopics: [
                                      ...c.subtopics,
                                      { id: `sub-${Date.now()}`, title: u.text },
                                    ],
                                  }
                                : c,
                            ),
                          })),
                        );
                        setUnclassified((prev) =>
                          prev.filter((item) => item.id !== u.id),
                        );
                        markModified();
                      }}
                    >
                      <option value="">Move to chapter...</option>
                      {allChaptersFlat.map((item) => (
                        <option key={item.chapterId} value={item.chapterId}>
                          {item.unitTitle} → {item.chapterTitle}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    aria-label="Remove unclassified line"
                    onClick={() => {
                      setUnclassified((prev) =>
                        prev.filter((item) => item.id !== u.id),
                      );
                      markModified();
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {existingUnitTitles.length > 0 || existingChapterTitles.length > 0 ? (
            <div className={styles.field}>
              <label htmlFor="import-mode" className={styles.label}>
                Existing Syllabus Handling
              </label>
              <select
                id="import-mode"
                className={styles.statusSelect}
                value={importMode}
                onChange={(e) =>
                  setImportMode(e.target.value as "MERGE" | "REPLACE")
                }
              >
                <option value="MERGE">
                  Add &amp; merge with existing syllabus (preserve progress)
                </option>
                <option value="REPLACE">
                  Replace existing syllabus (removes previous units &amp; progress)
                </option>
              </select>
            </div>
          ) : null}

          <div className={styles.actionsRow}>
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={isImporting}
              onClick={() => setStep("paste")}
            >
              Back to Edit
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              disabled={units.length === 0 || isImporting}
              onClick={handleConfirm}
            >
              {isImporting
                ? "Importing..."
                : importMode === "REPLACE"
                  ? "Confirm Replace & Import"
                  : "Confirm Import"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
