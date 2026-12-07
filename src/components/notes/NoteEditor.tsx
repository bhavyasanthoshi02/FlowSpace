"use client";

import { useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import styles from "./NoteEditor.module.css";

interface NoteEditorProps {
  initialContent: string;
  onChange: (html: string) => void;
}

export function NoteEditor({ initialContent, onChange }: NoteEditorProps) {
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          rel: "noopener noreferrer nofollow",
          target: "_blank",
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({
        placeholder: "Start writing your note...",
      }),
    ],
    content: initialContent,
    onUpdate: ({ editor: activeEditor }) => {
      onChange(activeEditor.getHTML());
    },
  });

  if (!editor) {
    return (
      <div className={styles.editorWrapper}>
        <div className={styles.contentArea}>Loading editor...</div>
      </div>
    );
  }

  function applyLink() {
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      const safeUrl = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed}`;
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: safeUrl })
        .run();
    }
    setLinkUrl("");
    setShowLinkInput(false);
  }

  return (
    <div className={styles.editorWrapper}>
      <div className={styles.toolbar} role="toolbar" aria-label="Formatting">
        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("bold") ? styles.toolButtonActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().toggleBold().run()}
          aria-label="Bold"
          title="Bold"
        >
          <Bold size={15} />
        </button>

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("italic") ? styles.toolButtonActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          aria-label="Italic"
          title="Italic"
        >
          <Italic size={15} />
        </button>

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("underline") ? styles.toolButtonActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          aria-label="Underline"
          title="Underline"
        >
          <UnderlineIcon size={15} />
        </button>

        <span className={styles.divider} aria-hidden="true" />

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("heading", { level: 1 })
              ? styles.toolButtonActive
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 1 }).run()
          }
          aria-label="Heading 1"
          title="Heading 1"
        >
          <Heading1 size={15} />
        </button>

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("heading", { level: 2 })
              ? styles.toolButtonActive
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          aria-label="Heading 2"
          title="Heading 2"
        >
          <Heading2 size={15} />
        </button>

        <span className={styles.divider} aria-hidden="true" />

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("bulletList") ? styles.toolButtonActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          aria-label="Bullet list"
          title="Bullet list"
        >
          <List size={15} />
        </button>

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("orderedList") ? styles.toolButtonActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          aria-label="Numbered list"
          title="Numbered list"
        >
          <ListOrdered size={15} />
        </button>

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("taskList") ? styles.toolButtonActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          aria-label="Checklist"
          title="Checklist"
        >
          <ListChecks size={15} />
        </button>

        <span className={styles.divider} aria-hidden="true" />

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive("link") ? styles.toolButtonActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => {
            const existing = editor.getAttributes("link").href as
              | string
              | undefined;
            setLinkUrl(existing ?? "");
            setShowLinkInput((prev) => !prev);
          }}
          aria-label="Add or edit link"
          title="Link"
        >
          <Link2 size={15} />
        </button>

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive({ textAlign: "left" })
              ? styles.toolButtonActive
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          aria-label="Align left"
          title="Align left"
        >
          <AlignLeft size={15} />
        </button>

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive({ textAlign: "center" })
              ? styles.toolButtonActive
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          aria-label="Align center"
          title="Align center"
        >
          <AlignCenter size={15} />
        </button>

        <button
          type="button"
          className={[
            styles.toolButton,
            editor.isActive({ textAlign: "right" })
              ? styles.toolButtonActive
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
          aria-label="Align right"
          title="Align right"
        >
          <AlignRight size={15} />
        </button>

        <span className={styles.divider} aria-hidden="true" />

        <button
          type="button"
          className={styles.toolButton}
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          aria-label="Undo"
          title="Undo"
        >
          <Undo2 size={15} />
        </button>

        <button
          type="button"
          className={styles.toolButton}
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          aria-label="Redo"
          title="Redo"
        >
          <Redo2 size={15} />
        </button>

        <button
          type="button"
          className={styles.toolButton}
          onClick={() =>
            editor.chain().focus().unsetAllMarks().clearNodes().run()
          }
          aria-label="Clear formatting"
          title="Clear formatting"
        >
          <RemoveFormatting size={15} />
        </button>
      </div>

      {showLinkInput ? (
        <div className={styles.linkBar}>
          <input
            type="url"
            className={styles.linkInput}
            placeholder="https://example.com (leave empty to remove link)"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
            }}
          />
          <button
            type="button"
            className={styles.linkAction}
            onClick={applyLink}
          >
            Apply
          </button>
          <button
            type="button"
            className={styles.linkCancel}
            onClick={() => setShowLinkInput(false)}
          >
            Cancel
          </button>
        </div>
      ) : null}

      <div className={styles.contentArea}>
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
