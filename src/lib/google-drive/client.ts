export const GOOGLE_DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

const GOOGLE_OAUTH_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_OAUTH_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const GOOGLE_DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const GOOGLE_DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";
const FLOWSPACE_FOLDER_NAME = "Flowspace";

export type FetchLike = typeof fetch;

export class GoogleDriveApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly isQuotaExceeded: boolean;
  readonly isAuthRevoked: boolean;

  constructor(
    message: string,
    status: number,
    code = "DRIVE_API_ERROR",
    options?: { isQuotaExceeded?: boolean; isAuthRevoked?: boolean },
  ) {
    super(message);
    this.name = "GoogleDriveApiError";
    this.status = status;
    this.code = code;
    this.isQuotaExceeded = Boolean(options?.isQuotaExceeded);
    this.isAuthRevoked = Boolean(options?.isAuthRevoked);
  }
}

export interface GoogleTokenResponse {
  access_token: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
}

export interface DriveFileMetadata {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  trashed?: boolean;
}

function getOAuthConfig(): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GOOGLE_DRIVE_REDIRECT_URI?.trim();

  if (!clientId || !clientSecret || !redirectUri) {
    throw new GoogleDriveApiError(
      "Google Drive OAuth environment variables are not fully configured.",
      500,
      "MISSING_OAUTH_CONFIG",
    );
  }

  return { clientId, clientSecret, redirectUri };
}

async function parseGoogleError(response: Response): Promise<GoogleDriveApiError> {
  let reason = "";
  let message = `Google API request failed with status ${response.status}.`;

  try {
    const body = (await response.json()) as {
      error?: string | { message?: string; errors?: Array<{ reason?: string }> };
      error_description?: string;
    };

    if (typeof body.error === "string") {
      reason = body.error;
      message = body.error_description || body.error;
    } else if (body.error && typeof body.error === "object") {
      message = body.error.message || message;
      reason = body.error.errors?.[0]?.reason || "";
    }
  } catch {
    // Keep generic status message
  }

  const isQuotaExceeded =
    response.status === 429 ||
    reason === "storageQuotaExceeded" ||
    reason === "userRateLimitExceeded" ||
    reason === "rateLimitExceeded";

  const isAuthRevoked =
    response.status === 401 ||
    reason === "invalid_grant" ||
    reason === "authError";

  return new GoogleDriveApiError(
    isQuotaExceeded
      ? "Google Drive storage or API quota has been exceeded."
      : isAuthRevoked
        ? "Google Drive authorization has expired or been revoked. Please reconnect."
        : message,
    response.status,
    reason || "DRIVE_API_ERROR",
    { isQuotaExceeded, isAuthRevoked },
  );
}

export function buildGoogleDriveAuthUrl(state: string): string {
  const { clientId, redirectUri } = getOAuthConfig();

  const url = new URL(GOOGLE_OAUTH_AUTH_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GOOGLE_DRIVE_SCOPE);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  url.searchParams.set("state", state);

  return url.toString();
}

export async function exchangeAuthCodeForTokens(
  code: string,
  fetchFn: FetchLike = fetch,
): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret, redirectUri } = getOAuthConfig();

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  const response = await fetchFn(GOOGLE_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!response.ok) {
    throw await parseGoogleError(response);
  }

  return (await response.json()) as GoogleTokenResponse;
}

export async function refreshGoogleAccessToken(
  refreshToken: string,
  fetchFn: FetchLike = fetch,
): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret } = getOAuthConfig();

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const response = await fetchFn(GOOGLE_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!response.ok) {
    throw await parseGoogleError(response);
  }

  return (await response.json()) as GoogleTokenResponse;
}

export async function revokeGoogleToken(
  token: string,
  fetchFn: FetchLike = fetch,
): Promise<void> {
  const body = new URLSearchParams({ token });
  await fetchFn(GOOGLE_OAUTH_REVOKE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  }).catch(() => {
    // Best-effort revocation; local disconnect still proceeds.
  });
}

export async function fetchDriveAccountEmail(
  accessToken: string,
  fetchFn: FetchLike = fetch,
): Promise<string | null> {
  const response = await fetchFn(
    `${GOOGLE_DRIVE_API_BASE}/about?fields=user(emailAddress)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as {
    user?: { emailAddress?: string };
  };
  return data.user?.emailAddress ?? null;
}

export async function findOrCreateFlowspaceFolder(
  accessToken: string,
  existingFolderId?: string | null,
  fetchFn: FetchLike = fetch,
): Promise<string> {
  if (existingFolderId) {
    const checkRes = await fetchFn(
      `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(existingFolderId)}?fields=id,trashed,mimeType`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );

    if (checkRes.ok) {
      const folder = (await checkRes.json()) as {
        id: string;
        trashed?: boolean;
        mimeType?: string;
      };
      if (
        !folder.trashed &&
        folder.mimeType === "application/vnd.google-apps.folder"
      ) {
        return folder.id;
      }
    }
  }

  const query = `name = '${FLOWSPACE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
  const searchUrl = new URL(`${GOOGLE_DRIVE_API_BASE}/files`);
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("fields", "files(id,name)");
  searchUrl.searchParams.set("pageSize", "1");

  const searchRes = await fetchFn(searchUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (searchRes.ok) {
    const found = (await searchRes.json()) as {
      files?: Array<{ id: string }>;
    };
    const first = found.files?.[0];
    if (first?.id) {
      return first.id;
    }
  }

  const createRes = await fetchFn(`${GOOGLE_DRIVE_API_BASE}/files?fields=id`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: FLOWSPACE_FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
    }),
  });

  if (!createRes.ok) {
    throw await parseGoogleError(createRes);
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadFileToDrive(
  accessToken: string,
  params: {
    name: string;
    mimeType: string;
    data: Buffer;
    folderId?: string | null;
  },
  fetchFn: FetchLike = fetch,
): Promise<DriveFileMetadata> {
  const boundary = `flowspace_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  const metadata = {
    name: params.name,
    mimeType: params.mimeType,
    ...(params.folderId ? { parents: [params.folderId] } : {}),
  };

  const preamble = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
    "utf8",
  );
  const epilogue = Buffer.from(`\r\n--${boundary}--`, "utf8");
  const body = Buffer.concat([preamble, params.data, epilogue]);

  const response = await fetchFn(
    `${GOOGLE_DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(body.length),
      },
      body,
    },
  );

  if (!response.ok) {
    throw await parseGoogleError(response);
  }

  return (await response.json()) as DriveFileMetadata;
}

export async function downloadFileFromDrive(
  accessToken: string,
  driveFileId: string,
  fetchFn: FetchLike = fetch,
): Promise<Response> {
  const response = await fetchFn(
    `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw await parseGoogleError(response);
  }

  return response;
}

export async function getDriveFileMetadata(
  accessToken: string,
  driveFileId: string,
  fetchFn: FetchLike = fetch,
): Promise<DriveFileMetadata> {
  const response = await fetchFn(
    `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}?fields=id,name,mimeType,size,modifiedTime,trashed`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    throw await parseGoogleError(response);
  }

  return (await response.json()) as DriveFileMetadata;
}

export async function deleteDriveFile(
  accessToken: string,
  driveFileId: string,
  fetchFn: FetchLike = fetch,
): Promise<void> {
  const response = await fetchFn(
    `${GOOGLE_DRIVE_API_BASE}/files/${encodeURIComponent(driveFileId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (response.status === 404) {
    return;
  }

  if (!response.ok) {
    throw await parseGoogleError(response);
  }
}
