import type { ProfilePlatformValue } from "./validation";

export type FetchLike = typeof fetch;

export class PlatformApiError extends Error {
  readonly status: number;
  readonly isNotFound: boolean;
  readonly isRateLimited: boolean;

  constructor(
    message: string,
    status: number,
    options?: { isNotFound?: boolean; isRateLimited?: boolean },
  ) {
    super(message);
    this.name = "PlatformApiError";
    this.status = status;
    this.isNotFound = Boolean(options?.isNotFound);
    this.isRateLimited = Boolean(options?.isRateLimited);
  }
}

export interface PlatformProfileData {
  platform: ProfilePlatformValue;
  username: string;
  profileUrl: string;
  avatarUrl: string | null;
  rating: number | null;
  globalRank: number | null;
  problemsSolved: number | null;
  easySolved: number | null;
  mediumSolved: number | null;
  hardSolved: number | null;
  contestsAttended: number | null;
  badges: string[];
}

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{2,40}$/;

export function parsePlatformUsername(
  platform: ProfilePlatformValue,
  rawInput: string,
): string | null {
  const trimmed = rawInput.trim().replace(/^@/, "");
  if (!trimmed) return null;

  if (USERNAME_REGEX.test(trimmed) && !trimmed.includes("/")) {
    return trimmed;
  }

  const candidateUrl = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.toLowerCase().includes("leetcode.com/") ||
        trimmed.toLowerCase().includes("codechef.com/")
      ? `https://${trimmed}`
      : null;

  if (!candidateUrl) return null;

  try {
    const parsed = new URL(candidateUrl);
    const host = parsed.hostname.toLowerCase();
    const segments = parsed.pathname.split("/").filter(Boolean);

    if (platform === "LEETCODE") {
      if (host !== "leetcode.com" && host !== "www.leetcode.com") return null;
      const username =
        segments[0] === "u" || segments[0] === "profile"
          ? segments[1]
          : segments[0];
      return username && USERNAME_REGEX.test(username) ? username : null;
    }

    if (host !== "codechef.com" && host !== "www.codechef.com") return null;
    const username = segments[0] === "users" ? segments[1] : segments[0];
    return username && USERNAME_REGEX.test(username) ? username : null;
  } catch {
    return null;
  }
}

const LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql";

const LEETCODE_PROFILE_QUERY = `
  query getUserProfile($username: String!) {
    matchedUser(username: $username) {
      username
      profile {
        userAvatar
        ranking
      }
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
        }
      }
      badges {
        displayName
      }
    }
    userContestRanking(username: $username) {
      attendedContestsCount
      rating
      globalRanking
    }
  }
`;

export async function fetchLeetCodeProfile(
  username: string,
  fetchFn: FetchLike = fetch,
): Promise<PlatformProfileData> {
  let res: Response;
  try {
    res = await fetchFn(LEETCODE_GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Flowspace",
      },
      body: JSON.stringify({
        query: LEETCODE_PROFILE_QUERY,
        variables: { username },
      }),
    });
  } catch {
    throw new PlatformApiError(
      "Could not reach LeetCode right now. Please try again later.",
      502,
    );
  }

  if (res.status === 429) {
    throw new PlatformApiError(
      "LeetCode rate limit reached. Please try again later.",
      429,
      { isRateLimited: true },
    );
  }

  if (!res.ok) {
    throw new PlatformApiError(
      `LeetCode request failed with status ${res.status}.`,
      res.status,
    );
  }

  const payload = (await res.json()) as {
    data?: {
      matchedUser?: {
        username: string;
        profile?: { userAvatar?: string | null; ranking?: number | null };
        submitStatsGlobal?: {
          acSubmissionNum?: Array<{ difficulty: string; count: number }>;
        };
        badges?: Array<{ displayName: string }>;
      } | null;
      userContestRanking?: {
        attendedContestsCount?: number | null;
        rating?: number | null;
        globalRanking?: number | null;
      } | null;
    };
  };

  const user = payload.data?.matchedUser;
  if (!user) {
    throw new PlatformApiError(
      `LeetCode user "${username}" was not found.`,
      404,
      { isNotFound: true },
    );
  }

  const counts = user.submitStatsGlobal?.acSubmissionNum ?? [];
  const findCount = (diff: string): number | null => {
    const entry = counts.find((c) => c.difficulty === diff);
    return typeof entry?.count === "number" ? entry.count : null;
  };

  const contest = payload.data?.userContestRanking;

  return {
    platform: "LEETCODE",
    username: user.username,
    profileUrl: `https://leetcode.com/u/${encodeURIComponent(user.username)}/`,
    avatarUrl: user.profile?.userAvatar ?? null,
    rating:
      typeof contest?.rating === "number" ? Math.round(contest.rating) : null,
    globalRank:
      typeof contest?.globalRanking === "number" && contest.globalRanking > 0
        ? contest.globalRanking
        : typeof user.profile?.ranking === "number" && user.profile.ranking > 0
          ? user.profile.ranking
          : null,
    problemsSolved: findCount("All"),
    easySolved: findCount("Easy"),
    mediumSolved: findCount("Medium"),
    hardSolved: findCount("Hard"),
    contestsAttended:
      typeof contest?.attendedContestsCount === "number"
        ? contest.attendedContestsCount
        : null,
    badges: (user.badges ?? [])
      .map((b) => b.displayName)
      .filter(Boolean)
      .slice(0, 10),
  };
}

function parseOptionalInt(value: string | undefined): number | null {
  if (!value) return null;
  const cleaned = value.replace(/,/g, "").trim();
  if (!/^\d+$/.test(cleaned)) return null;
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function parseCodeChefProfileHtml(
  html: string,
  username: string,
  profileUrl: string,
): PlatformProfileData {
  // Rating: <div class="rating-number">1642</div> or rating-number with ?i suffix
  const ratingMatch =
    html.match(/class=["'][^"']*rating-number[^"']*["'][^>]*>\s*([\d,]+)/i) ??
    html.match(/"current_rating"\s*:\s*(\d+)/i);
  const rating = parseOptionalInt(ratingMatch?.[1]);

  // Global rank: <strong>12345</strong> ... Global Rank
  const globalRankMatch =
    html.match(
      /href=["'][^"']*\/ratings\/all[^"']*["'][^>]*>\s*<strong>\s*([\d,]+)\s*<\/strong>/i,
    ) ??
    html.match(/<strong>\s*([\d,]+)\s*<\/strong>\s*<\/a>\s*Global\s+Rank/i) ??
    html.match(/Global\s+Rank[\s\S]{0,120}?<strong>\s*([\d,]+)\s*<\/strong>/i);
  const globalRank = parseOptionalInt(globalRankMatch?.[1]);

  // Total Problems Solved: <h3>Total Problems Solved: 123</h3>
  const solvedMatch =
    html.match(/Total\s+Problems\s+Solved\s*:\s*([\d,]+)/i) ??
    html.match(/Fully\s+Solved\s*\(\s*([\d,]+)\s*\)/i);
  const problemsSolved = parseOptionalInt(solvedMatch?.[1]);

  // Contests attended: all_rating = [...] array in page script
  let contestsAttended: number | null = null;
  const allRatingMatch = html.match(/all_rating\s*=\s*(\[[\s\S]*?\]);/);
  if (allRatingMatch?.[1]) {
    try {
      const parsed = JSON.parse(allRatingMatch[1]) as unknown;
      if (Array.isArray(parsed)) {
        contestsAttended = parsed.length;
      }
    } catch {
      // Ignore malformed embedded JSON
    }
  }

  // Avatar image
  const avatarMatch =
    html.match(/<img[^>]+class=["'][^"']*profileImage[^"']*["'][^>]+src=["']([^"']+)["']/i) ??
    html.match(/<img[^>]+src=["']([^"']+)["'][^>]+class=["'][^"']*profileImage[^"']*["']/i);
  const avatarUrl =
    avatarMatch?.[1] && /^https?:\/\//i.test(avatarMatch[1])
      ? avatarMatch[1]
      : null;

  // Star rating badge (e.g. "3★")
  const starMatch = html.match(
    /<span[^>]+class=["'][^"']*rating[^"']*["'][^>]*>\s*([1-7]\s*★)\s*<\/span>/i,
  );
  const badges: string[] = [];
  if (starMatch?.[1]) {
    badges.push(starMatch[1].replace(/\s+/g, ""));
  }

  return {
    platform: "CODECHEF",
    username,
    profileUrl,
    avatarUrl,
    rating,
    globalRank,
    problemsSolved,
    easySolved: null,
    mediumSolved: null,
    hardSolved: null,
    contestsAttended,
    badges,
  };
}

export async function fetchCodeChefProfile(
  username: string,
  fetchFn: FetchLike = fetch,
): Promise<PlatformProfileData> {
  const profileUrl = `https://www.codechef.com/users/${encodeURIComponent(username)}`;

  try {
    const res = await fetchFn(profileUrl, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
      redirect: "follow",
    });

    if (res.status === 404) {
      throw new PlatformApiError(
        `CodeChef user "${username}" was not found.`,
        404,
        { isNotFound: true },
      );
    }
    if (res.status === 429) {
      throw new PlatformApiError(
        "CodeChef rate limit reached. Please try again later.",
        429,
        { isRateLimited: true },
      );
    }

    if (res.ok) {
      const html = await res.text();
      return parseCodeChefProfileHtml(html, username, profileUrl);
    }
  } catch (error) {
    if (error instanceof PlatformApiError) {
      throw error;
    }
    // Network unreachable: still allow saving verified username cleanly with null stats
  }

  return {
    platform: "CODECHEF",
    username,
    profileUrl,
    avatarUrl: null,
    rating: null,
    globalRank: null,
    problemsSolved: null,
    easySolved: null,
    mediumSolved: null,
    hardSolved: null,
    contestsAttended: null,
    badges: [],
  };
}
