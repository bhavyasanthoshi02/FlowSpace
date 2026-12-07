export const GITHUB_OAUTH_STATE_COOKIE = "flowspace_github_oauth_state";
export const GITHUB_OAUTH_SCOPE = "read:user repo";

const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const GITHUB_TOKEN_URL = "https://oauth2.googleapis.com"; // unused placeholder removed below
void GITHUB_TOKEN_URL;
const GITHUB_OAUTH_TOKEN_URL = "https://github.com/login/oauth/access_token";
const GITHUB_API_BASE = "https://api.github.com";
const MAX_REPO_PAGES = 10;
const PER_PAGE = 100;

export type FetchLike = typeof fetch;

export class GitHubApiError extends Error {
  readonly status: number;
  readonly isRateLimited: boolean;
  readonly isAuthRevoked: boolean;
  readonly isNotFound: boolean;

  constructor(
    message: string,
    status: number,
    options?: {
      isRateLimited?: boolean;
      isAuthRevoked?: boolean;
      isNotFound?: boolean;
    },
  ) {
    super(message);
    this.name = "GitHubApiError";
    this.status = status;
    this.isRateLimited = Boolean(options?.isRateLimited);
    this.isAuthRevoked = Boolean(options?.isAuthRevoked);
    this.isNotFound = Boolean(options?.isNotFound);
  }
}

export interface GitHubProfileSummary {
  username: string;
  avatarUrl: string | null;
  profileUrl: string;
  bio: string | null;
  publicRepoCount: number;
}

export interface GitHubRepoSummary {
  id: string;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  primaryLanguage: string | null;
  topics: string[];
  stars: number;
  forks: number;
  defaultBranch: string | null;
  visibility: string;
  createdAt: string;
  updatedAt: string;
}

const GITHUB_USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

/**
 * Extracts and validates a GitHub username from either a plain username
 * (e.g. "octocat" or "@octocat") or a GitHub profile URL.
 */
export function parseGitHubUsername(rawInput: string): string | null {
  const trimmed = rawInput.trim().replace(/^@/, "");
  if (!trimmed) return null;

  if (GITHUB_USERNAME_REGEX.test(trimmed)) {
    return trimmed;
  }

  const candidateUrl = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.toLowerCase().startsWith("github.com/") ||
        trimmed.toLowerCase().startsWith("www.github.com/")
      ? `https://${trimmed}`
      : null;

  if (!candidateUrl) return null;

  try {
    const parsed = new URL(candidateUrl);
    const host = parsed.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") {
      return null;
    }
    const segments = parsed.pathname.split("/").filter(Boolean);
    const username = segments[0];
    if (!username || !GITHUB_USERNAME_REGEX.test(username)) {
      return null;
    }
    return username;
  } catch {
    return null;
  }
}

export function isGitHubOAuthConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() &&
      process.env.GITHUB_CLIENT_SECRET?.trim() &&
      process.env.GITHUB_REDIRECT_URI?.trim(),
  );
}

function getGitHubOAuthConfig(): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  const redirectUri = process.env.GITHUB_REDIRECT_URI?.trim();

  if (!clientId || !clientSecret || !redirectUri) {
    throw new GitHubApiError(
      "GitHub OAuth is not configured on this server.",
      500,
    );
  }

  return { clientId, clientSecret, redirectUri };
}

export function buildGitHubAuthUrl(state: string): string {
  const { clientId, redirectUri } = getGitHubOAuthConfig();
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", GITHUB_OAUTH_SCOPE);
  url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeGitHubCode(
  code: string,
  fetchFn: FetchLike = fetch,
): Promise<{ accessToken: string; scope: string }> {
  const { clientId, clientSecret, redirectUri } = getGitHubOAuthConfig();

  const res = await fetchFn(GITHUB_OAUTH_TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!res.ok) {
    throw new GitHubApiError(
      "Failed to exchange GitHub authorization code.",
      res.status,
    );
  }

  const data = (await res.json()) as {
    access_token?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!data.access_token || data.error) {
    throw new GitHubApiError(
      data.error_description ?? "GitHub authorization failed.",
      401,
      { isAuthRevoked: true },
    );
  }

  return {
    accessToken: data.access_token,
    scope: data.scope ?? GITHUB_OAUTH_SCOPE,
  };
}

function handleGitHubError(res: Response, context?: string): GitHubApiError {
  const remaining = res.headers.get("x-ratelimit-remaining");
  const isRateLimited =
    res.status === 429 || (res.status === 403 && remaining === "0");
  const isAuthRevoked = res.status === 401;
  const isNotFound = res.status === 404;

  if (isRateLimited) {
    return new GitHubApiError(
      "GitHub API rate limit reached. Connect via GitHub OAuth or try again later.",
      429,
      { isRateLimited: true },
    );
  }

  if (isAuthRevoked) {
    return new GitHubApiError(
      "GitHub authorization has expired or been revoked. Please reconnect GitHub.",
      401,
      { isAuthRevoked: true },
    );
  }

  if (isNotFound) {
    return new GitHubApiError(
      context ?? "GitHub profile or repository was not found.",
      404,
      { isNotFound: true },
    );
  }

  return new GitHubApiError(
    `GitHub API request failed with status ${res.status}.`,
    res.status,
  );
}

interface RawGitHubUser {
  login: string;
  avatar_url?: string | null;
  html_url?: string;
  bio?: string | null;
  public_repos?: number;
}

interface RawGitHubRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  language: string | null;
  topics?: string[];
  stargazers_count?: number;
  forks_count?: number;
  default_branch?: string | null;
  private?: boolean;
  visibility?: string;
  created_at: string;
  updated_at: string;
}

function mapRepo(repo: RawGitHubRepo): GitHubRepoSummary {
  return {
    id: String(repo.id),
    name: repo.name,
    fullName: repo.full_name,
    description: repo.description,
    htmlUrl: repo.html_url,
    primaryLanguage: repo.language,
    topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 15) : [],
    stars: repo.stargazers_count ?? 0,
    forks: repo.forks_count ?? 0,
    defaultBranch: repo.default_branch ?? null,
    visibility: repo.visibility ?? (repo.private ? "private" : "public"),
    createdAt: repo.created_at,
    updatedAt: repo.updated_at,
  };
}

function buildHeaders(accessToken?: string | null): Record<string, string> {
  return {
    Accept: "application/vnd.github+json",
    "User-Agent": "Flowspace",
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
  };
}

export async function fetchPublicGitHubProfile(
  username: string,
  fetchFn: FetchLike = fetch,
): Promise<GitHubProfileSummary> {
  const res = await fetchFn(
    `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}`,
    { headers: buildHeaders() },
  );

  if (!res.ok) {
    throw handleGitHubError(res, `GitHub user "${username}" was not found.`);
  }

  const data = (await res.json()) as RawGitHubUser;
  return {
    username: data.login,
    avatarUrl: data.avatar_url ?? null,
    profileUrl: data.html_url ?? `https://github.com/${data.login}`,
    bio: data.bio ?? null,
    publicRepoCount: data.public_repos ?? 0,
  };
}

export async function fetchAuthenticatedGitHubProfile(
  accessToken: string,
  fetchFn: FetchLike = fetch,
): Promise<GitHubProfileSummary> {
  const res = await fetchFn(`${GITHUB_API_BASE}/user`, {
    headers: buildHeaders(accessToken),
  });

  if (!res.ok) {
    throw handleGitHubError(res);
  }

  const data = (await res.json()) as RawGitHubUser;
  return {
    username: data.login,
    avatarUrl: data.avatar_url ?? null,
    profileUrl: data.html_url ?? `https://github.com/${data.login}`,
    bio: data.bio ?? null,
    publicRepoCount: data.public_repos ?? 0,
  };
}

export async function fetchAllPublicRepositories(
  username: string,
  fetchFn: FetchLike = fetch,
): Promise<GitHubRepoSummary[]> {
  const all: GitHubRepoSummary[] = [];

  for (let page = 1; page <= MAX_REPO_PAGES; page += 1) {
    const res = await fetchFn(
      `${GITHUB_API_BASE}/users/${encodeURIComponent(username)}/repos?per_page=${PER_PAGE}&sort=updated&type=owner&page=${page}`,
      { headers: buildHeaders() },
    );

    if (!res.ok) {
      throw handleGitHubError(res, `Unable to fetch repositories for "${username}".`);
    }

    const batch = (await res.json()) as RawGitHubRepo[];
    all.push(...batch.map(mapRepo));
    if (batch.length < PER_PAGE) {
      break;
    }
  }

  return all;
}

export async function fetchAllAuthenticatedRepositories(
  accessToken: string,
  fetchFn: FetchLike = fetch,
): Promise<GitHubRepoSummary[]> {
  const all: GitHubRepoSummary[] = [];

  for (let page = 1; page <= MAX_REPO_PAGES; page += 1) {
    const res = await fetchFn(
      `${GITHUB_API_BASE}/user/repos?per_page=${PER_PAGE}&sort=updated&affiliation=owner,collaborator&page=${page}`,
      { headers: buildHeaders(accessToken) },
    );

    if (!res.ok) {
      throw handleGitHubError(res);
    }

    const batch = (await res.json()) as RawGitHubRepo[];
    all.push(...batch.map(mapRepo));
    if (batch.length < PER_PAGE) {
      break;
    }
  }

  return all;
}
