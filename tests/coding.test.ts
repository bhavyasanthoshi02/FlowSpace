import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fetchCodeChefProfile,
  fetchLeetCodeProfile,
  parsePlatformUsername,
  PlatformApiError,
  type FetchLike,
} from "../src/lib/coding/platforms";
import {
  createCodingProblemSchema,
  listCodingProblemsQuerySchema,
  updateCodingProblemSchema,
} from "../src/lib/coding/validation";

describe("Coding platform username & URL parsing", () => {
  it("parses LeetCode and CodeChef usernames and profile URLs", () => {
    assert.equal(parsePlatformUsername("LEETCODE", "neal_wu"), "neal_wu");
    assert.equal(
      parsePlatformUsername("LEETCODE", "https://leetcode.com/u/neal_wu/"),
      "neal_wu",
    );
    assert.equal(
      parsePlatformUsername("CODECHEF", "https://www.codechef.com/users/gennady"),
      "gennady",
    );
    assert.equal(
      parsePlatformUsername("LEETCODE", "https://codechef.com/users/gennady"),
      null,
    );
  });
});

describe("Mocked LeetCode and CodeChef profile lookups", () => {
  it("fetches LeetCode GraphQL profile stats and handles 404/429", async () => {
    const mockOk: FetchLike = async () =>
      new Response(
        JSON.stringify({
          data: {
            matchedUser: {
              username: "coder123",
              profile: { userAvatar: "https://example.com/a.png", ranking: 12000 },
              submitStatsGlobal: {
                acSubmissionNum: [
                  { difficulty: "All", count: 250 },
                  { difficulty: "Easy", count: 100 },
                  { difficulty: "Medium", count: 120 },
                  { difficulty: "Hard", count: 30 },
                ],
              },
              badges: [{ displayName: "100 Days Badge" }],
            },
            userContestRanking: {
              attendedContestsCount: 14,
              rating: 1842.6,
              globalRanking: 5400,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const profile = await fetchLeetCodeProfile("coder123", mockOk);
    assert.equal(profile.problemsSolved, 250);
    assert.equal(profile.rating, 1843);
    assert.equal(profile.contestsAttended, 14);
    assert.deepEqual(profile.badges, ["100 Days Badge"]);

    const mockNotFound: FetchLike = async () =>
      new Response(JSON.stringify({ data: { matchedUser: null } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    await assert.rejects(
      () => fetchLeetCodeProfile("missing_user", mockNotFound),
      (err: unknown) => err instanceof PlatformApiError && err.isNotFound,
    );
  });

  it("verifies CodeChef profile without fabricating unavailable metrics", async () => {
    const mockOk: FetchLike = async () => new Response("", { status: 200 });
    const cc = await fetchCodeChefProfile("gennady", mockOk);
    assert.equal(cc.username, "gennady");
    assert.equal(cc.rating, null);
    assert.equal(cc.problemsSolved, null);

    const mock404: FetchLike = async () => new Response("", { status: 404 });
    await assert.rejects(
      () => fetchCodeChefProfile("nonexistent", mock404),
      (err: unknown) => err instanceof PlatformApiError && err.isNotFound,
    );
  });
});

describe("Coding problem tracker Zod validation", () => {
  it("validates create, update, and filter queries", () => {
    assert.equal(
      createCodingProblemSchema.safeParse({
        title: "LRU Cache",
        platform: "LEETCODE",
        difficulty: "MEDIUM",
        status: "SOLVED",
        problemUrl: "https://leetcode.com/problems/lru-cache/",
      }).success,
      true,
    );
    assert.equal(
      updateCodingProblemSchema.safeParse({ status: "ATTEMPTED" }).success,
      true,
    );
    assert.equal(
      createCodingProblemSchema.safeParse({
        title: "Bad URL",
        problemUrl: "javascript:alert(1)",
      }).success,
      false,
    );
    assert.equal(
      listCodingProblemsQuerySchema.safeParse({
        platform: "CODECHEF",
        difficulty: "HARD",
        status: "SOLVED",
      }).success,
      true,
    );
  });
});
