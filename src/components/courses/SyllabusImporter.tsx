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
  type ParsedChapterDraft,
  type UnclassifiedLineDraft,
} from "@/lib/courses/parser";
import styles from "./Courses.module.css";

interface SyllabusImporterProps {
  existingChapterTitles: string[];
  isImporting: boolean;
  onConfirmImport: (
    chapters: Array<{ title: string; subtopics: string[] }>,
  ) => void;
  onClose: () => void;
}

export function SyllabusImporter({
  existingChapterTitles,
  isImporting,
  onConfirmImport,
  onClose,
}: SyllabusImporterProps) {
  const [step, setStep] = useState<"paste" | "preview">("paste");
  const [rawText, setRawText] = useState("");
  const [chapters, setChapters] = useState<ParsedChapterDraft[]>([]);
  const [unclassified, setUnclassified] = useState<UnclassifiedLineDraft[]>([]);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [modifiedCount, setModifiedCount] = useState(0);

  const { warnings, duplicateWarningCount } = useMemo(
    () =>
      computeSyllabusWarnings(chapters, unclassified, existingChapterTitles),
    [chapters, unclassified, existingChapterTitles],
  );

  const totalSubtopics = useMemo(
    () => chapters.reduce((sum, ch) => sum + ch.subtopics.length, 0),
    [chapters],
  );

  function handlePreview() {
    const parsed = parseRawSyllabus(rawText, existingChapterTitles);
    setChapters(parsed.chapters);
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

  function moveChapter(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= chapters.length) return;
    setChapters((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved!);
      return next;
    });
    markModified();
  }

  function moveSubtopicOrder(chapterId: string, subIdx: number, delta: -1 | 1) {
    setChapters((prev) =>
      prev.map((ch) => {
        if (ch.id !== chapterId) return ch;
        const target = subIdx + delta;
        if (target < 0 || target >= ch.subtopics.length) return ch;
        const nextSubs = [...ch.subtopics];
        const [moved] = nextSubs.splice(subIdx, 1);
        nextSubs.splice(target, 0, moved!);
        return { ...ch, subtopics: nextSubs };
      }),
    );
    markModified();
  }

  function moveSubtopicToChapter(
    fromChapterId: string,
    subId: string,
    toChapterId: string,
  ) {
    if (fromChapterId === toChapterId) return;
    setChapters((prev) => {
      let movedSub: { id: string; title: string } | null = null;
      const without = prev.map((ch) => {
        if (ch.id !== fromChapterId) return ch;
        const found = ch.subtopics.find((s) => s.id === subId) ?? null;
        movedSub = found;
        return {
          ...ch,
          subtopics: ch.subtopics.filter((s) => s.id !== subId),
        };
      });
      if (!movedSub) return prev;
      return without.map((ch) =>
        ch.id === toChapterId
          ? { ...ch, subtopics: [...ch.subtopics, movedSub!] }
          : ch,
      );
    });
    markModified();
  }

  function handleConfirm() {
    const cleaned = chapters
      .map((ch) => ({
        title: ch.title.trim(),
        subtopics: ch.subtopics.map((s) => s.title.trim()).filter(Boolean),
      }))
      .filter((ch) => ch.title.length > 0);
    if (cleaned.length === 0) return;
    onConfirmImport(cleaned);
  }

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          {step === "paste"
            ? "Import Syllabus from Raw Text"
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
              Paste raw syllabus text (plain headings, 1 / 1.1 numbering, Roman
              numerals, bullets, or blank-line sections)
            </label>
            <textarea
              id="raw-syllabus-input"
              className={styles.textarea}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                "Arrays\nIntroduction to Arrays\nArray Traversal\n\nLinked Lists\nSingly Linked List\nDoubly Linked List"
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
          {/* Import Summary */}
          <div className={styles.actionsRow}>
            <span className={`${styles.pill} ${styles.pillApricot}`}>
              {chapters.length} chapters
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

          {/* Warnings */}
          {warnings.map((w, i) => (
            <div key={i} className={styles.bannerWarn}>
              {w}
            </div>
          ))}

          {/* Expand / Collapse / Add Chapter controls */}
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
                setCollapsedIds(new Set(chapters.map((c) => c.id)))
              }
            >
              Collapse All
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                setChapters((prev) => [
                  ...prev,
                  {
                    id: `ch-${Date.now()}`,
                    title: "New Chapter",
                    subtopics: [],
                  },
                ]);
                markModified();
              }}
            >
              <Plus size={13} /> Add Chapter
            </button>
          </div>

          {/* Editable Chapter Hierarchy */}
          {chapters.map((ch, chIdx) => {
            const isCollapsed = collapsedIds.has(ch.id);
            return (
              <div key={ch.id} className={styles.previewChapter}>
                <div className={styles.actionsRow}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    aria-label={isCollapsed ? "Expand chapter" : "Collapse chapter"}
                    onClick={() => toggleCollapse(ch.id)}
                  >
                    {isCollapsed ? (
                      <ChevronRight size={14} />
                    ) : (
                      <ChevronDown size={14} />
                    )}
                  </button>
                  <input
                    type="text"
                    className={styles.input}
                    style={{ flex: 1, minWidth: 160 }}
                    aria-label={`Chapter ${chIdx + 1} title`}
                    value={ch.title}
                    onChange={(e) => {
                      const val = e.target.value;
                      setChapters((prev) =>
                        prev.map((item) =>
                          item.id === ch.id ? { ...item, title: val } : item,
                        ),
                      );
                      markModified();
                    }}
                  />
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={chIdx === 0}
                    aria-label="Move chapter up"
                    onClick={() => moveChapter(chIdx, -1)}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={chIdx === chapters.length - 1}
                    aria-label="Move chapter down"
                    onClick={() => moveChapter(chIdx, 1)}
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => {
                      setChapters((prev) =>
                        prev.map((item) =>
                          item.id === ch.id
                            ? {
                                ...item,
                                subtopics: [
                                  ...item.subtopics,
                                  {
                                    id: `sub-${Date.now()}`,
                                    title: "New subtopic",
                                  },
                                ],
                              }
                            : item,
                        ),
                      );
                      markModified();
                    }}
                  >
                    <Plus size={13} /> Subtopic
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    aria-label="Delete chapter"
                    onClick={() => {
                      setChapters((prev) =>
                        prev.filter((item) => item.id !== ch.id),
                      );
                      markModified();
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                {!isCollapsed
                  ? ch.subtopics.map((sub, subIdx) => (
                      <div key={sub.id} className={styles.previewSubRow}>
                        <input
                          type="text"
                          className={styles.input}
                          style={{ flex: 1, minWidth: 140 }}
                          aria-label={`Subtopic ${subIdx + 1}`}
                          value={sub.title}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChapters((prev) =>
                              prev.map((item) =>
                                item.id === ch.id
                                  ? {
                                      ...item,
                                      subtopics: item.subtopics.map((s) =>
                                        s.id === sub.id
                                          ? { ...s, title: val }
                                          : s,
                                      ),
                                    }
                                  : item,
                              ),
                            );
                            markModified();
                          }}
                        />
                        {chapters.length > 1 ? (
                          <select
                            aria-label="Move subtopic to chapter"
                            className={styles.statusSelect}
                            value={ch.id}
                            onChange={(e) =>
                              moveSubtopicToChapter(
                                ch.id,
                                sub.id,
                                e.target.value,
                              )
                            }
                          >
                            {chapters.map((targetCh) => (
                              <option key={targetCh.id} value={targetCh.id}>
                                {targetCh.title || "Untitled"}
                              </option>
                            ))}
                          </select>
                        ) : null}
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          disabled={subIdx === 0}
                          aria-label="Move subtopic up"
                          onClick={() => moveSubtopicOrder(ch.id, subIdx, -1)}
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          disabled={subIdx === ch.subtopics.length - 1}
                          aria-label="Move subtopic down"
                          onClick={() => moveSubtopicOrder(ch.id, subIdx, 1)}
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          aria-label="Delete subtopic"
                          onClick={() => {
                            setChapters((prev) =>
                              prev.map((item) =>
                                item.id === ch.id
                                  ? {
                                      ...item,
                                      subtopics: item.subtopics.filter(
                                        (s) => s.id !== sub.id,
                                      ),
                                    }
                                  : item,
                              ),
                            );
                            markModified();
                          }}
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ))
                  : null}
              </div>
            );
          })}

          {/* Unclassified Content Section */}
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
                      setChapters((prev) => [
                        ...prev,
                        {
                          id: `ch-${Date.now()}`,
                          title: u.text.trim() || "New Chapter",
                          subtopics: [],
                        },
                      ]);
                      setUnclassified((prev) =>
                        prev.filter((item) => item.id !== u.id),
                      );
                      markModified();
                    }}
                  >
                    Make Chapter
                  </button>
                  {chapters.length > 0 ? (
                    <select
                      aria-label="Move unclassified line into chapter"
                      className={styles.statusSelect}
                      defaultValue=""
                      onChange={(e) => {
                        const targetId = e.target.value;
                        if (!targetId) return;
                        setChapters((prev) =>
                          prev.map((ch) =>
                            ch.id === targetId
                              ? {
                                  ...ch,
                                  subtopics: [
                                    ...ch.subtopics,
                                    { id: `sub-${Date.now()}`, title: u.text },
                                  ],
                                }
                              : ch,
                          ),
                        );
                        setUnclassified((prev) =>
                          prev.filter((item) => item.id !== u.id),
                        );
                        markModified();
                      }}
                    >
                      <option value="">Move to chapter...</option>
                      {chapters.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.title || "Untitled"}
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
              disabled={chapters.length === 0 || isImporting}
              onClick={handleConfirm}
            >
              {isImporting ? "Importing..." : "Confirm Import"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
