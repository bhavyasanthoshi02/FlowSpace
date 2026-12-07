import { createHash } from "crypto";
import { prisma } from "@/lib/prisma";
import { assertUserOwnership } from "@/lib/ownership";
import {
  deleteDriveFile,
  downloadFileFromDrive,
  fetchDriveAccountEmail,
  findOrCreateFlowspaceFolder,
  GOOGLE_DRIVE_SCOPE,
  GoogleDriveApiError,
  refreshGoogleAccessToken,
  revokeGoogleToken,
  uploadFileToDrive,
  type FetchLike,
  type GoogleTokenResponse,
} from "./client";
import { decryptSecret, encryptSecret } from "./crypto";
import { PREVIEWABLE_MIME_TYPES, validateUploadFile } from "./validation";

const TOKEN_REFRESH_BUFFER_MS = 60 * 1000;

export class DriveNotConnectedError extends Error {
  constructor(message = "Google Drive is not connected for this account.") {
    super(message);
    this.name = "DriveNotConnectedError";
  }
}

export class DriveReconnectRequiredError extends Error {
  constructor(
    message = "Google Drive authorization expired or was revoked. Please reconnect Google Drive in Settings.",
  ) {
    super(message);
    this.name = "DriveReconnectRequiredError";
  }
}

export class FileNotFoundError extends Error {
  constructor(message = "File not found.") {
    super(message);
    this.name = "FileNotFoundError";
  }
}

export interface DriveConnectionStatus {
  connected: boolean;
  googleEmail: string | null;
  scope: string | null;
  updatedAt: string | null;
}

export interface UserFileSummary {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  previewable: boolean;
}

export async function getDriveConnectionStatus(
  userId: string,
): Promise<DriveConnectionStatus> {
  const connection = await prisma.googleDriveConnection.findUnique({
    where: { userId },
    select: {
      googleEmail: true,
      scope: true,
      updatedAt: true,
    },
  });

  if (!connection) {
    return {
      connected: false,
      googleEmail: null,
      scope: null,
      updatedAt: null,
    };
  }

  return {
    connected: true,
    googleEmail: connection.googleEmail,
    scope: connection.scope,
    updatedAt: connection.updatedAt.toISOString(),
  };
}

export async function saveDriveConnection(
  userId: string,
  tokens: GoogleTokenResponse,
  fetchFn: FetchLike = fetch,
): Promise<DriveConnectionStatus> {
  const existing = await prisma.googleDriveConnection.findUnique({
    where: { userId },
    select: {
      encryptedRefreshToken: true,
      driveFolderId: true,
    },
  });

  const encryptedAccessToken = encryptSecret(tokens.access_token);
  const encryptedRefreshToken = tokens.refresh_token
    ? encryptSecret(tokens.refresh_token)
    : existing?.encryptedRefreshToken ?? null;

  const accessTokenExpiresAt = tokens.expires_in
    ? new Date(Date.now() + tokens.expires_in * 1000)
    : null;

  const [googleEmail, driveFolderId] = await Promise.all([
    fetchDriveAccountEmail(tokens.access_token, fetchFn),
    findOrCreateFlowspaceFolder(
      tokens.access_token,
      existing?.driveFolderId,
      fetchFn,
    ).catch(() => existing?.driveFolderId ?? null),
  ]);

  const saved = await prisma.googleDriveConnection.upsert({
    where: { userId },
    create: {
      userId,
      googleEmail,
      encryptedAccessToken,
      encryptedRefreshToken,
      accessTokenExpiresAt,
      scope: tokens.scope ?? GOOGLE_DRIVE_SCOPE,
      driveFolderId,
    },
    update: {
      googleEmail,
      encryptedAccessToken,
      encryptedRefreshToken,
      accessTokenExpiresAt,
      scope: tokens.scope ?? GOOGLE_DRIVE_SCOPE,
      driveFolderId,
    },
    select: {
      googleEmail: true,
      scope: true,
      updatedAt: true,
    },
  });

  return {
    connected: true,
    googleEmail: saved.googleEmail,
    scope: saved.scope,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

export async function disconnectDrive(
  userId: string,
  fetchFn: FetchLike = fetch,
): Promise<void> {
  const existing = await prisma.googleDriveConnection.findUnique({
    where: { userId },
    select: {
      encryptedAccessToken: true,
      encryptedRefreshToken: true,
    },
  });

  if (!existing) {
    return;
  }

  try {
    const tokenToRevoke = existing.encryptedRefreshToken
      ? decryptSecret(existing.encryptedRefreshToken)
      : decryptSecret(existing.encryptedAccessToken);
    await revokeGoogleToken(tokenToRevoke, fetchFn);
  } catch {
    // Proceed with local disconnection even if remote revocation fails
  }

  await prisma.googleDriveConnection.delete({
    where: { userId },
  });
}

export async function getValidDriveAccess(
  userId: string,
  fetchFn: FetchLike = fetch,
): Promise<{ accessToken: string; driveFolderId: string | null }> {
  const connection = await prisma.googleDriveConnection.findUnique({
    where: { userId },
  });

  if (!connection) {
    throw new DriveNotConnectedError();
  }

  const isExpired =
    !connection.accessTokenExpiresAt ||
    connection.accessTokenExpiresAt.getTime() <=
      Date.now() + TOKEN_REFRESH_BUFFER_MS;

  if (!isExpired) {
    return {
      accessToken: decryptSecret(connection.encryptedAccessToken),
      driveFolderId: connection.driveFolderId,
    };
  }

  if (!connection.encryptedRefreshToken) {
    throw new DriveReconnectRequiredError();
  }

  let refreshed: GoogleTokenResponse;
  try {
    const refreshToken = decryptSecret(connection.encryptedRefreshToken);
    refreshed = await refreshGoogleAccessToken(refreshToken, fetchFn);
  } catch (error) {
    if (error instanceof GoogleDriveApiError && error.isAuthRevoked) {
      throw new DriveReconnectRequiredError();
    }
    throw error;
  }

  const newEncryptedAccess = encryptSecret(refreshed.access_token);
  const newEncryptedRefresh = refreshed.refresh_token
    ? encryptSecret(refreshed.refresh_token)
    : connection.encryptedRefreshToken;
  const newExpiresAt = refreshed.expires_in
    ? new Date(Date.now() + refreshed.expires_in * 1000)
    : new Date(Date.now() + 55 * 60 * 1000);

  await prisma.googleDriveConnection.update({
    where: { userId },
    data: {
      encryptedAccessToken: newEncryptedAccess,
      encryptedRefreshToken: newEncryptedRefresh,
      accessTokenExpiresAt: newExpiresAt,
    },
  });

  return {
    accessToken: refreshed.access_token,
    driveFolderId: connection.driveFolderId,
  };
}

export async function uploadUserFile(
  userId: string,
  input: {
    name: string;
    mimeType: string;
    size: number;
    data: Buffer;
  },
  fetchFn: FetchLike = fetch,
): Promise<UserFileSummary> {
  const validation = validateUploadFile({
    name: input.name,
    type: input.mimeType,
    size: input.size,
  });

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const { accessToken, driveFolderId } = await getValidDriveAccess(
    userId,
    fetchFn,
  );

  const folderId = await findOrCreateFlowspaceFolder(
    accessToken,
    driveFolderId,
    fetchFn,
  );

  if (folderId !== driveFolderId) {
    await prisma.googleDriveConnection.update({
      where: { userId },
      data: { driveFolderId: folderId },
    });
  }

  const uploaded = await uploadFileToDrive(
    accessToken,
    {
      name: validation.sanitizedName,
      mimeType: validation.mimeType,
      data: input.data,
      folderId,
    },
    fetchFn,
  );

  const checksum = createHash("sha256").update(input.data).digest("hex");

  const asset = await prisma.fileAsset.create({
    data: {
      userId,
      originalName: validation.sanitizedName,
      mimeType: validation.mimeType,
      sizeBytes: input.data.length,
      storageProvider: "google_drive",
      storageKey: `gdrive:${uploaded.id}`,
      driveFileId: uploaded.id,
      checksum,
    },
  });

  return {
    id: asset.id,
    originalName: asset.originalName,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    createdAt: asset.createdAt.toISOString(),
    previewable: PREVIEWABLE_MIME_TYPES.has(asset.mimeType),
  };
}

export async function listUserFiles(userId: string): Promise<UserFileSummary[]> {
  const assets = await prisma.fileAsset.findMany({
    where: {
      userId,
      deletedAt: null,
      archivedAt: null,
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
    },
  });

  return assets.map((asset) => ({
    id: asset.id,
    originalName: asset.originalName,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    createdAt: asset.createdAt.toISOString(),
    previewable: PREVIEWABLE_MIME_TYPES.has(asset.mimeType),
  }));
}

export async function downloadUserFile(
  userId: string,
  fileAssetId: string,
  fetchFn: FetchLike = fetch,
): Promise<{
  response: Response;
  originalName: string;
  mimeType: string;
  previewable: boolean;
}> {
  const asset = await prisma.fileAsset.findUnique({
    where: { id: fileAssetId },
  });

  if (!asset || asset.deletedAt) {
    throw new FileNotFoundError();
  }

  assertUserOwnership(asset.userId, userId);

  if (!asset.driveFileId) {
    throw new FileNotFoundError("File is missing its Google Drive reference.");
  }

  const { accessToken } = await getValidDriveAccess(userId, fetchFn);
  const response = await downloadFileFromDrive(
    accessToken,
    asset.driveFileId,
    fetchFn,
  );

  return {
    response,
    originalName: asset.originalName,
    mimeType: asset.mimeType,
    previewable: PREVIEWABLE_MIME_TYPES.has(asset.mimeType),
  };
}

export async function deleteUserFile(
  userId: string,
  fileAssetId: string,
  fetchFn: FetchLike = fetch,
): Promise<void> {
  const asset = await prisma.fileAsset.findUnique({
    where: { id: fileAssetId },
  });

  if (!asset || asset.deletedAt) {
    throw new FileNotFoundError();
  }

  assertUserOwnership(asset.userId, userId);

  if (asset.driveFileId) {
    const { accessToken } = await getValidDriveAccess(userId, fetchFn);
    await deleteDriveFile(accessToken, asset.driveFileId, fetchFn);
  }

  await prisma.$transaction(async (tx) => {
    await tx.fileAttachment.deleteMany({
      where: { fileAssetId: asset.id, userId },
    });
    await tx.fileAsset.update({
      where: { id: asset.id },
      data: { deletedAt: new Date() },
    });
  });
}
