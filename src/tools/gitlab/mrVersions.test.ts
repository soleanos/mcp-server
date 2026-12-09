import { test } from "vitest";
import { assertEquals, assertStringIncludes } from "../../test/assertions.ts";
import {
  getGitlabMrVersionDiffTool,
  getGitlabMrVersionsTool,
} from "./mrVersions.ts";
import type { GenericToolDefinition } from "../genericTool.ts";
import { ZodType } from "zod";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Minimal fake context with a valid token. */
const fakeContext = {
  authInfo: {
    clientId: "test-user",
    scopes: [],
    extra: { user: { token: "fake-token" } },
  },
};

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

/**
 * Patches the GitlabService fetchData on the tool's execute path.
 * We override globalThis.fetch since MCPToolset creates the service internally.
 */
function withFetchStub<T>(data: unknown, fn: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = () => Promise.resolve(jsonResponse(data));
  return fn().finally(() => {
    globalThis.fetch = original;
  });
}

// ---------------------------------------------------------------------------
// getGitlabMergeRequestVersions
// ---------------------------------------------------------------------------

test("getGitlabMergeRequestVersions — returns versions array", async () => {
  const versions = [
    {
      id: 10,
      head_commit_sha: "abc",
      base_commit_sha: "def",
      start_commit_sha: "def",
      created_at: "2026-05-22",
      merge_request_id: 1,
      state: "collected",
      real_size: "3",
    },
    {
      id: 9,
      head_commit_sha: "xxx",
      base_commit_sha: "yyy",
      start_commit_sha: "yyy",
      created_at: "2026-05-20",
      merge_request_id: 1,
      state: "collected",
      real_size: "1",
    },
  ];

  const tool = getGitlabMrVersionsTool as unknown as GenericToolDefinition<
    ZodType
  >;
  const result = await withFetchStub(
    versions,
    () =>
      (tool as unknown as {
        execute: (args: unknown, ctx: unknown) => Promise<unknown>;
      })
        .execute({ project: "group/project", id: 42 }, fakeContext),
  );

  const typed = result as { versions: typeof versions };
  assertEquals(typed.versions.length, 2);
  assertEquals(typed.versions[0].id, 10);
});

// ---------------------------------------------------------------------------
// getGitlabMergeRequestVersionDiff
// ---------------------------------------------------------------------------

test("getGitlabMergeRequestVersionDiff — returns formatted incremental diff", async () => {
  const versionDetail = {
    id: 10,
    head_commit_sha: "deadbeef",
    base_commit_sha: "cafebabe",
    start_commit_sha: "cafebabe",
    created_at: "2026-05-22",
    merge_request_id: 42,
    state: "collected",
    real_size: "1",
    diffs: [
      {
        old_path: "src/handler.ts",
        new_path: "src/handler.ts",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "@@ -10,4 +10,4 @@\n-return null;\n+return result;",
      },
    ],
  };

  const tool = getGitlabMrVersionDiffTool as unknown as GenericToolDefinition<
    ZodType
  >;
  const result = await withFetchStub(
    versionDetail,
    () =>
      (tool as unknown as {
        execute: (args: unknown, ctx: unknown) => Promise<unknown>;
      })
        .execute(
          { project: "group/project", id: 42, version_id: 10 },
          fakeContext,
        ),
  );

  const typed = result as { diff: string };
  assertStringIncludes(typed.diff, "[Version 10 | head: deadbeef]");
  assertStringIncludes(typed.diff, "Modified: src/handler.ts");
});

test("getGitlabMergeRequestVersionDiff — filters lock files in incremental diff", async () => {
  const versionDetail = {
    id: 11,
    head_commit_sha: "aabbcc",
    base_commit_sha: "112233",
    start_commit_sha: "112233",
    created_at: "2026-05-22",
    merge_request_id: 42,
    state: "collected",
    real_size: "2",
    diffs: [
      {
        old_path: "pnpm-lock.yaml",
        new_path: "pnpm-lock.yaml",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "huge lock diff",
      },
      {
        old_path: "src/api.ts",
        new_path: "src/api.ts",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "@@ -1 +1 @@\n-x\n+y",
      },
    ],
  };

  const tool = getGitlabMrVersionDiffTool as unknown as GenericToolDefinition<
    ZodType
  >;
  const result = await withFetchStub(
    versionDetail,
    () =>
      (tool as unknown as {
        execute: (args: unknown, ctx: unknown) => Promise<unknown>;
      })
        .execute(
          { project: "group/project", id: 42, version_id: 11 },
          fakeContext,
        ),
  );

  const typed = result as { diff: string };
  assertStringIncludes(
    typed.diff,
    "[1 fichier(s) exclu(s)/tronqué(s) du diff:",
  );
  assertStringIncludes(typed.diff, "src/api.ts");
  assertEquals(typed.diff.includes("huge lock diff"), false);
});
