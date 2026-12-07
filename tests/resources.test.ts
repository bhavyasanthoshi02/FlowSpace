import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyFileType,
  listResourcesQuerySchema,
  updateResourceMetadataSchema,
} from "../src/lib/resources/validation";

describe("Resource Library file type classification", () => {
  it("classifies MIME types into clean library categories", () => {
    assert.equal(classifyFileType("application/pdf"), "pdf");
    assert.equal(classifyFileType("image/png"), "image");
    assert.equal(
      classifyFileType(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
      "document",
    );
    assert.equal(classifyFileType("text/csv"), "spreadsheet");
    assert.equal(
      classifyFileType(
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      ),
      "presentation",
    );
    assert.equal(classifyFileType("text/markdown"), "text");
    assert.equal(classifyFileType("application/octet-stream"), "other");
  });
});

describe("Resource Library Zod validation", () => {
  it("validates combined filter queries and metadata updates", () => {
    const query = listResourcesQuerySchema.safeParse({
      search: "midterm",
      fileType: "pdf",
      semesterId: "11111111-1111-4111-8111-111111111111",
      subjectId: "22222222-2222-4222-8222-222222222222",
      sort: "name",
    });
    assert.equal(query.success, true);

    assert.equal(
      updateResourceMetadataSchema.safeParse({
        title: "OS Midterm Review",
        description: "Covers units 1-3",
        subjectId: null,
      }).success,
      true,
    );

    assert.equal(
      listResourcesQuerySchema.safeParse({ sort: "invalid" }).success,
      false,
    );
    assert.equal(
      updateResourceMetadataSchema.safeParse({ subjectId: "not-a-uuid" })
        .success,
      false,
    );
  });
});
