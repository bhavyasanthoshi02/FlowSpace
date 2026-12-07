import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  decryptSecret,
  encryptSecret,
  TokenCryptoError,
} from "../src/lib/google-drive/crypto";
import {
  createOAuthState,
  verifyOAuthState,
} from "../src/lib/google-drive/oauth-state";
import {
  sanitizeFilename,
  validateUploadFile,
} from "../src/lib/google-drive/validation";
import {
  deleteDriveFile,
  findOrCreateFlowspaceFolder,
  GoogleDriveApiError,
  uploadFileToDrive,
  type FetchLike,
} from "../src/lib/google-drive/client";

const TEST_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const OTHER_KEY = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";

describe("Google Drive token encryption (AES-256-GCM)", () => {
  it("encrypts and decrypts tokens cleanly with unique IVs", () => {
    const token = "ya29.test-access-token-value";
    const enc1 = encryptSecret(token, TEST_KEY);
    const enc2 = encryptSecret(token, TEST_KEY);

    assert.notEqual(enc1, token);
    assert.notEqual(enc1, enc2);
    assert.equal(decryptSecret(enc1, TEST_KEY), token);
    assert.equal(decryptSecret(enc2, TEST_KEY), token);
  });

  it("rejects tampered payloads and wrong keys", () => {
    const encrypted = encryptSecret("refresh-token-123", TEST_KEY);
    const tampered = `${encrypted.slice(0, -2)}AA`;

    assert.throws(() => decryptSecret(tampered, TEST_KEY), TokenCryptoError);
    assert.throws(() => decryptSecret(encrypted, OTHER_KEY), TokenCryptoError);
    assert.throws(() => encryptSecret("abc", "short"), TokenCryptoError);
  });
});

describe("Google Drive OAuth CSRF state", () => {
  it("validates matching user, nonce, and signature within TTL", () => {
    const now = 1_700_000_000_000;
    const { state, cookieValue } = createOAuthState("user-1", TEST_KEY, now);

    assert.equal(
      verifyOAuthState(state, cookieValue, "user-1", TEST_KEY, now + 60_000),
      true,
    );
  });

  it("rejects wrong user, mismatched state, expired state, and tampered signature", () => {
    const now = 1_700_000_000_000;
    const { state, cookieValue } = createOAuthState("user-1", TEST_KEY, now);

    assert.equal(
      verifyOAuthState(state, cookieValue, "user-2", TEST_KEY, now + 1000),
      false,
    );
    assert.equal(
      verifyOAuthState("wrong-nonce", cookieValue, "user-1", TEST_KEY, now + 1000),
      false,
    );
    assert.equal(
      verifyOAuthState(state, cookieValue, "user-1", TEST_KEY, now + 11 * 60_000),
      false,
    );
    assert.equal(
      verifyOAuthState(state, `${cookieValue}x`, "user-1", TEST_KEY, now + 1000),
      false,
    );
  });
});

describe("File validation and filename sanitization", () => {
  it("strips path traversal and unsafe characters", () => {
    assert.equal(sanitizeFilename("../../secret/notes.pdf"), "notes.pdf");
    assert.equal(sanitizeFilename("C:\\Users\\test\\slides.pptx"), "slides.pptx");
    assert.equal(sanitizeFilename(".."), "untitled");
  });

  it("accepts valid PDF and rejects unsupported MIME or extension mismatch", () => {
    const valid = validateUploadFile({
      name: "lecture-1.pdf",
      type: "application/pdf",
      size: 1024,
    });
    assert.equal(valid.ok, true);

    const html = validateUploadFile({
      name: "evil.html",
      type: "text/html",
      size: 512,
    });
    assert.equal(html.ok, false);

    const mismatch = validateUploadFile({
      name: "script.exe",
      type: "application/pdf",
      size: 512,
    });
    assert.equal(mismatch.ok, false);

    const tooLarge = validateUploadFile({
      name: "huge.pdf",
      type: "application/pdf",
      size: 50 * 1024 * 1024,
    });
    assert.equal(tooLarge.ok, false);
  });
});

describe("Mocked Google Drive API client", () => {
  it("uploads a file and returns Drive metadata", async () => {
    const mockFetch: FetchLike = async () =>
      new Response(
        JSON.stringify({
          id: "drive-file-123",
          name: "syllabus.pdf",
          mimeType: "application/pdf",
          size: "10",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const meta = await uploadFileToDrive(
      "access-token",
      {
        name: "syllabus.pdf",
        mimeType: "application/pdf",
        data: Buffer.from("hello-pdf!"),
        folderId: "folder-1",
      },
      mockFetch,
    );

    assert.equal(meta.id, "drive-file-123");
    assert.equal(meta.name, "syllabus.pdf");
  });

  it("reuses existing Flowspace folder and treats 404 on delete as success", async () => {
    const mockFolderFetch: FetchLike = async () =>
      new Response(
        JSON.stringify({
          id: "folder-99",
          trashed: false,
          mimeType: "application/vnd.google-apps.folder",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const folderId = await findOrCreateFlowspaceFolder(
      "access-token",
      "folder-99",
      mockFolderFetch,
    );
    assert.equal(folderId, "folder-99");

    const mockDelete404: FetchLike = async () => new Response(null, { status: 404 });
    await assert.doesNotReject(() =>
      deleteDriveFile("access-token", "missing-id", mockDelete404),
    );
  });

  it("classifies quota exceeded and revoked auth errors", async () => {
    const mockQuota: FetchLike = async () =>
      new Response(
        JSON.stringify({
          error: {
            message: "Quota exceeded",
            errors: [{ reason: "storageQuotaExceeded" }],
          },
        }),
        { status: 403, headers: { "Content-Type": "application/json" } },
      );

    await assert.rejects(
      () =>
        uploadFileToDrive(
          "access-token",
          {
            name: "notes.txt",
            mimeType: "text/plain",
            data: Buffer.from("abc"),
          },
          mockQuota,
        ),
      (err: unknown) =>
        err instanceof GoogleDriveApiError && err.isQuotaExceeded === true,
    );

    const mockRevoked: FetchLike = async () =>
      new Response(
        JSON.stringify({ error: "invalid_grant", error_description: "Token revoked" }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      );

    await assert.rejects(
      () => deleteDriveFile("expired-token", "file-1", mockRevoked),
      (err: unknown) =>
        err instanceof GoogleDriveApiError && err.isAuthRevoked === true,
    );
  });
});
