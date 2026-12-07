import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildExcerpt,
  createNoteSchema,
  extractPlainText,
  noteSubjectLinkSchema,
  updateNoteSchema,
} from "../src/lib/notes/validation";

describe("Notes Zod validation", () => {
  it("applies defaults on create and validates update payloads", () => {
    const created = createNoteSchema.safeParse({});
    assert.equal(created.success, true);
    if (created.success) {
      assert.equal(created.data.title, "Untitled note");
      assert.equal(created.data.content, "");
    }

    assert.equal(
      updateNoteSchema.safeParse({
        title: "Distributed Systems Notes",
        content: "<p>Consensus algorithms</p>",
        clientRevision: 3,
      }).success,
      true,
    );

    assert.equal(updateNoteSchema.safeParse({ title: "   " }).success, false);
    assert.equal(
      noteSubjectLinkSchema.safeParse({ subjectId: "not-a-uuid" }).success,
      false,
    );
  });
});

describe("Notes plain-text extraction and excerpts", () => {
  it("strips HTML tags and builds clean search text and excerpts", () => {
    const html =
      "<h1>Operating Systems</h1><p>Deadlocks &amp; <strong>Mutexes</strong></p>";
    assert.equal(extractPlainText(html), "Operating Systems Deadlocks & Mutexes");
    assert.equal(buildExcerpt(""), "Empty note");
    assert.equal(buildExcerpt(html, 20), "Operating Systems D…");
  });
});
