import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  fetchAllAuthenticatedRepositories,
  fetchAllPublicRepositories,
  fetchPublicGitHubProfile,
  GitHubApiError,
  parseGitHubUsername,
  type FetchLike,
} from "../src/lib/projects/github";
import {
  connectPublicGitHubSchema,
  createProjectSchema,
  importGitHubReposSchema,
  normalizeTechStack,
} from "../src/lib/projects/validation";

describe("GitHub username & profile URL parsing", () => {
  it("parses valid usernames and GitHub profile URLs and rejects invalid inputs", () => {
    assert.equal(parseGitHubUsername("octocat"), "octocat");
    assert.equal(parseGitHubUsername("@octocat"), "octocat");
    assert.equal(
      parseGitHubUsername("https://github.com/bhavyasanthoshi02/"),
      "bhavyasanthoshi02",
    );
    assert.equal(parseGitHubUsername("github.com/octocat"), "octocat");
    assert.equal(parseGitHubUsername("https://gitlab.com/octocat"), null);
    assert.equal(parseGitHubUsername("not a valid user!"), null);
  });
});

describe("Projects Zod validation", () => {
  it("validates projects, public connect, and import payloads", () => {
    assert.equal(
      connectPublicGitHubSchema.safeParse({ profileInput: "octocat" }).success,
      true,
    );
    assert.equal(
      importGitHubReposSchema.safeParse({ repoIds: ["123", "456"] }).success,
      true,
    );
    assert.equal(
      createProjectSchema.safeParse({
        name: "Flowspace",
        status: "ACTIVE",
        personalNotes: "Keep user notes separate from GitHub metadata",
      }).success,
      true,
    );
    assert.deepEqual(
      normalizeTechStack(["TypeScript", "typescript", "Next.js"]),
      ["TypeScript", "Next.js"],
    );
  });
});

describe("Mocked GitHub profile lookup, pagination, and error handling", () => {
  it("fetches public profile and handles 404", async () => {
    const mockProfile: FetchLike = async () =>
      new Response(
        JSON.stringify({
          login: "octocat",
          avatar_url: "https://avatars.githubusercontent.com/u/583231",
          html_url: "https://github.com/octocat",
          bio: "GitHub mascot",
          public_repos: 8,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const profile = await fetchPublicGitHubProfile("octocat", mockProfile);
    assert.equal(profile.username, "octocat");
    assert.equal(profile.publicRepoCount, 8);

    const mock404: FetchLike = async () => new Response(null, { status: 404 });
    await assert.rejects(
      () => fetchPublicGitHubProfile("missing-user", mock404),
      (err: unknown) => err instanceof GitHubApiError && err.isNotFound,
    );
  });

  it("paginates public repositories across multiple pages", async () => {
    let calls = 0;
    const mockPaginated: FetchLike = async () => {
      calls += 1;
      const count = calls === 1 ? 100 : 2;
      const items = Array.from({ length: count }, (_, idx) => ({
        id: calls * 1000 + idx,
        name: `repo-${calls}-${idx}`,
        full_name: `octocat/repo-${calls}-${idx}`,
        description: "Test repo",
        html_url: `https://github.com/octocat/repo-${calls}-${idx}`,
        language: "TypeScript",
        topics: ["nextjs"],
        stargazers_count: 5,
        forks_count: 1,
        default_branch: "main",
        private: false,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-12-07T00:00:00Z",
      }));
      return new Response(JSON.stringify(items), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };

    const repos = await fetchAllPublicRepositories("octocat", mockPaginated);
    assert.equal(calls, 2);
    assert.equal(repos.length, 102);
  });

  it("classifies revoked OAuth and rate-limit errors", async () => {
    const mockRevoked: FetchLike = async () => new Response(null, { status: 401 });
    await assert.rejects(
      () => fetchAllAuthenticatedRepositories("bad-token", mockRevoked),
      (err: unknown) => err instanceof GitHubApiError && err.isAuthRevoked,
    );

    const mockRateLimit: FetchLike = async () =>
      new Response(null, {
        status: 403,
        headers: { "x-ratelimit-remaining": "0" },
      });
    await assert.rejects(
      () => fetchAllPublicRepositories("octocat", mockRateLimit),
      (err: unknown) => err instanceof GitHubApiError && err.isRateLimited,
    );
  });
});
