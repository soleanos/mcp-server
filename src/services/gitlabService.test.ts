import { test } from "vitest";
import {
  assertEquals,
  assertMatch,
  assertStringIncludes,
} from "../test/assertions.ts";
import { GitlabService } from "./gitlabService.ts";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Builds a minimal ok JSON Response. */
function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

/** Creates a GitlabService and replaces fetchData with a one-shot stub. */
function makeService(responseData: unknown): GitlabService {
  const service = new GitlabService("fake-token");
  (service as unknown as { fetchData: (url: string) => Promise<Response> })
    .fetchData = () => Promise.resolve(jsonResponse(responseData));
  return service;
}

const REPO = { project: "group/project", id: 1 };

// ---------------------------------------------------------------------------
// getPullRequestDiff — filtering
// ---------------------------------------------------------------------------

test("getPullRequestDiff — excludes pnpm-lock.yaml and notes it", async () => {
  const service = makeService({
    changes: [
      {
        old_path: "pnpm-lock.yaml",
        new_path: "pnpm-lock.yaml",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "@@ -1 +1 @@\n-old\n+new",
      },
      {
        old_path: "src/index.ts",
        new_path: "src/index.ts",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "@@ -1 +1 @@\n-foo\n+bar",
      },
    ],
  });

  const result = await service.getPullRequestDiff(REPO);

  assertStringIncludes(result, "[1 fichier(s) exclu(s)/tronqué(s) du diff:");
  assertStringIncludes(result, "pnpm-lock.yaml");
  assertStringIncludes(result, "src/index.ts");
  assertEquals(result.includes("@@ -1 +1 @@\n-old"), false);
});

test("getPullRequestDiff — excludes all common lock files", async () => {
  const lockFiles = [
    "package-lock.json",
    "yarn.lock",
    "bun.lockb",
    "composer.lock",
    "Gemfile.lock",
    "poetry.lock",
    "Pipfile.lock",
    "go.sum",
    "Cargo.lock",
    "packages.lock.json",
  ];

  const service = makeService({
    changes: lockFiles.map((f) => ({
      old_path: f,
      new_path: f,
      new_file: false,
      deleted_file: false,
      renamed_file: false,
      diff: "@@ -1 +1 @@\n-old\n+new",
    })),
  });

  const result = await service.getPullRequestDiff(REPO);

  assertStringIncludes(
    result,
    `[${lockFiles.length} fichier(s) exclu(s)/tronqué(s) du diff:`,
  );
  assertEquals(result.includes("Modified:"), false);
});

test("getPullRequestDiff — excludes minified and dist files", async () => {
  const service = makeService({
    changes: [
      {
        old_path: "dist/bundle.js",
        new_path: "dist/bundle.js",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "big",
      },
      {
        old_path: "app.min.js",
        new_path: "app.min.js",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "big",
      },
      {
        old_path: "style.min.css",
        new_path: "style.min.css",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "big",
      },
      {
        old_path: "app.bundle.js.map",
        new_path: "app.bundle.js.map",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "big",
      },
    ],
  });

  const result = await service.getPullRequestDiff(REPO);

  assertStringIncludes(result, "[4 fichier(s) exclu(s)/tronqué(s) du diff:");
  assertEquals(result.includes("Modified:"), false);
});

test("getPullRequestDiff — keeps normal source files unchanged", async () => {
  const service = makeService({
    changes: [
      {
        old_path: "src/app.ts",
        new_path: "src/app.ts",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "@@ -1 +1 @@\n-old\n+new",
      },
    ],
  });

  const result = await service.getPullRequestDiff(REPO);

  assertStringIncludes(result, "Modified: src/app.ts");
  assertStringIncludes(result, "@@ -1 +1 @@");
  assertEquals(result.includes("excluded"), false);
});

// ---------------------------------------------------------------------------
// getPullRequestDiff — diff truncation
// ---------------------------------------------------------------------------

test("getPullRequestDiff — truncates diffs exceeding 300 lines", async () => {
  const longDiff = Array.from({ length: 350 }, (_, i) => `+line ${i}`).join(
    "\n",
  );

  const service = makeService({
    changes: [
      {
        old_path: "big.ts",
        new_path: "big.ts",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: longDiff,
      },
    ],
  });

  const result = await service.getPullRequestDiff(REPO);

  assertStringIncludes(result, "Modified: big.ts");
  assertMatch(result, /diff truncated: \d+ lines omitted/);
  assertEquals(result.includes("+line 349"), false);
});

test("getPullRequestDiff — does not truncate diffs within 300 lines", async () => {
  const shortDiff = Array.from({ length: 50 }, (_, i) => `+line ${i}`).join(
    "\n",
  );

  const service = makeService({
    changes: [
      {
        old_path: "small.ts",
        new_path: "small.ts",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: shortDiff,
      },
    ],
  });

  const result = await service.getPullRequestDiff(REPO);

  assertEquals(result.includes("truncated"), false);
  assertStringIncludes(result, "+line 49");
});

// ---------------------------------------------------------------------------
// getMergeRequestVersions
// ---------------------------------------------------------------------------

test("getMergeRequestVersions — returns version list from API", async () => {
  const versions = [
    {
      id: 5,
      head_commit_sha: "abc",
      base_commit_sha: "def",
      start_commit_sha: "def",
      created_at: "2026-01-01",
      merge_request_id: 1,
      state: "collected",
      real_size: "2",
    },
    {
      id: 4,
      head_commit_sha: "xyz",
      base_commit_sha: "uvw",
      start_commit_sha: "uvw",
      created_at: "2025-12-01",
      merge_request_id: 1,
      state: "collected",
      real_size: "1",
    },
  ];

  const service = makeService(versions);
  const result = await service.getMergeRequestVersions(REPO);

  assertEquals(result.length, 2);
  assertEquals(result[0].id, 5);
  assertEquals(result[1].id, 4);
});

// ---------------------------------------------------------------------------
// getMergeRequestVersionDiff
// ---------------------------------------------------------------------------

test("getMergeRequestVersionDiff — formats incremental diff with version header", async () => {
  const service = makeService({
    id: 7,
    head_commit_sha: "deadbeef",
    base_commit_sha: "cafebabe",
    start_commit_sha: "cafebabe",
    created_at: "2026-05-22",
    merge_request_id: 1,
    state: "collected",
    real_size: "1",
    diffs: [
      {
        old_path: "src/foo.ts",
        new_path: "src/foo.ts",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "@@ -1 +1 @@\n-old\n+new",
      },
    ],
  });

  const result = await service.getMergeRequestVersionDiff(REPO, 7);

  assertStringIncludes(result, "[Version 7 | head: deadbeef]");
  assertStringIncludes(result, "Modified: src/foo.ts");
  assertStringIncludes(result, "@@ -1 +1 @@");
});

test("getMergeRequestVersionDiff — excludes lock files in incremental diff", async () => {
  const service = makeService({
    id: 8,
    head_commit_sha: "aabbcc",
    base_commit_sha: "001122",
    start_commit_sha: "001122",
    created_at: "2026-05-22",
    merge_request_id: 1,
    state: "collected",
    real_size: "2",
    diffs: [
      {
        old_path: "package-lock.json",
        new_path: "package-lock.json",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "huge",
      },
      {
        old_path: "src/service.ts",
        new_path: "src/service.ts",
        new_file: false,
        deleted_file: false,
        renamed_file: false,
        diff: "@@ -1 +1 @@\n-a\n+b",
      },
    ],
  });

  const result = await service.getMergeRequestVersionDiff(REPO, 8);

  assertStringIncludes(result, "[1 fichier(s) exclu(s)/tronqué(s) du diff:");
  assertStringIncludes(result, "src/service.ts");
  assertEquals(result.includes("package-lock.json\n"), false);
});

test("getMergeRequestVersionDiff — rejects invalid version id", async () => {
  const service = makeService({});

  let threw = false;
  try {
    await service.getMergeRequestVersionDiff(REPO, 0);
  } catch {
    threw = true;
  }
  assertEquals(threw, true);
});

// ---------------------------------------------------------------------------
// commentOnPullRequest
// ---------------------------------------------------------------------------

test("commentOnPullRequest — posts a general note and returns success", async () => {
  let capturedBody: Record<string, unknown> | undefined;
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (_url, opts) => {
      capturedBody = JSON.parse(opts.body as string);
      return Promise.resolve(jsonResponse({ id: 123 }));
    };

  const result = await service.commentOnPullRequest({
    project: "group/project",
    id: 1,
    comment: "LGTM",
  });

  assertEquals(result, {
    status: "Comment added successfully",
    note_id: 123,
  });
  assertEquals(capturedBody?.body, "LGTM");
});

// ---------------------------------------------------------------------------
// createMrDiscussion
// ---------------------------------------------------------------------------

test("createMrDiscussion — posts general discussion without position", async () => {
  let capturedBody: Record<string, unknown> | undefined;
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (_url, opts) => {
      capturedBody = JSON.parse(opts.body as string);
      return Promise.resolve(jsonResponse({}));
    };

  const result = await service.createMrDiscussion({
    project: "group/project",
    id: 42,
    body: "Overall looks good.",
  });

  assertEquals(result, { status: "Discussion created successfully" });
  assertEquals(capturedBody?.body, "Overall looks good.");
  assertEquals(capturedBody?.position, undefined);
});

test("createMrDiscussion — posts inline discussion with full position", async () => {
  let capturedBody: Record<string, unknown> | undefined;
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (_url, opts) => {
      capturedBody = JSON.parse(opts.body as string);
      return Promise.resolve(jsonResponse({}));
    };

  const result = await service.createMrDiscussion({
    project: "my-org/my-app",
    id: 7,
    body: "Missing null check here.",
    position: {
      base_sha: "def456",
      start_sha: "def456",
      head_sha: "abc123",
      new_path: "src/service.ts",
      new_line: 42,
    },
  });

  assertEquals(result, { status: "Discussion created successfully" });
  const pos = capturedBody?.position as Record<string, unknown>;
  assertEquals(pos?.position_type, "text");
  assertEquals(pos?.base_sha, "def456");
  assertEquals(pos?.head_sha, "abc123");
  assertEquals(pos?.new_path, "src/service.ts");
  assertEquals(pos?.old_path, "src/service.ts"); // defaults to new_path
  assertEquals(pos?.new_line, 42);
  assertEquals(pos?.old_line, undefined);
});

test("createMrDiscussion — old_path defaults to new_path when not provided", async () => {
  let capturedBody: Record<string, unknown> | undefined;
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (_url, opts) => {
      capturedBody = JSON.parse(opts.body as string);
      return Promise.resolve(jsonResponse({}));
    };

  await service.createMrDiscussion({
    project: "group/project",
    id: 1,
    body: "test",
    position: {
      base_sha: "aaa",
      start_sha: "aaa",
      head_sha: "bbb",
      new_path: "src/foo.ts",
    },
  });

  const pos = capturedBody?.position as Record<string, unknown>;
  assertEquals(pos?.old_path, "src/foo.ts");
});

test("createMrDiscussion — old_line used for removed lines, new_line absent", async () => {
  let capturedBody: Record<string, unknown> | undefined;
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (_url, opts) => {
      capturedBody = JSON.parse(opts.body as string);
      return Promise.resolve(jsonResponse({}));
    };

  await service.createMrDiscussion({
    project: "group/project",
    id: 1,
    body: "This line was removed.",
    position: {
      base_sha: "aaa",
      start_sha: "aaa",
      head_sha: "bbb",
      new_path: "src/foo.ts",
      old_line: 10,
    },
  });

  const pos = capturedBody?.position as Record<string, unknown>;
  assertEquals(pos?.old_line, 10);
  assertEquals(pos?.new_line, undefined);
});

// ---------------------------------------------------------------------------
// getOpenMrDiscussions
// ---------------------------------------------------------------------------

test("getOpenMrDiscussions — returns unresolved discussions", async () => {
  const service = makeService([
    {
      id: "a",
      individual_note: false,
      resolved: false,
      notes: [
        { id: 1, body: "open", resolvable: true, resolved: false },
      ],
    },
    {
      id: "b",
      individual_note: false,
      resolved: true,
      notes: [
        { id: 2, body: "closed", resolvable: true, resolved: true },
      ],
    },
  ]);

  const result = await service.getOpenMrDiscussions(REPO);

  assertEquals(result.length, 1);
  assertEquals(result[0].id, "a");
});

test("getOpenMrDiscussions — keeps discussion when a resolvable note is still open", async () => {
  const service = makeService([
    {
      id: "c",
      individual_note: false,
      resolved: true,
      notes: [
        { id: 3, body: "still open", resolvable: true, resolved: false },
      ],
    },
  ]);

  const result = await service.getOpenMrDiscussions(REPO);

  assertEquals(result.length, 1);
  assertEquals(result[0].id, "c");
});

// ---------------------------------------------------------------------------
// resolveMrDiscussion
// ---------------------------------------------------------------------------

test("resolveMrDiscussions — resolves the requested discussions", async () => {
  const requests: {
    url: string;
    method: string;
    body: Record<string, unknown> | undefined;
  }[] = [];
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (url, opts) => {
      requests.push({
        url,
        method: opts.method ?? "",
        body: opts.body ? JSON.parse(opts.body as string) : undefined,
      });
      if (opts.method === "GET") {
        return Promise.resolve(jsonResponse([
          {
            id: "discussion/abc",
            notes: [{ id: 101, resolvable: true, resolved: false }],
          },
          {
            id: "discussion-def",
            notes: [{ id: 202, resolvable: true, resolved: false }],
          },
        ]));
      }
      return Promise.resolve(jsonResponse({}));
    };

  const result = await service.resolveMrDiscussions({
    project: "group/project",
    id: 42,
    discussion_ids: ["discussion/abc", "discussion-def"],
  });

  assertEquals(result, {
    status: "Discussions resolved successfully",
    discussion_ids: ["discussion/abc", "discussion-def"],
  });
  assertEquals(requests.length, 3);
  assertEquals(requests[0].method, "GET");
  assertStringIncludes(
    requests[0].url,
    "/api/v4/projects/group%2Fproject/merge_requests/42/discussions?per_page=100",
  );
  assertEquals(requests[1].method, "PUT");
  assertStringIncludes(
    requests[1].url,
    "/api/v4/projects/group%2Fproject/merge_requests/42/discussions/discussion%2Fabc/notes/101",
  );
  assertEquals(requests[1].body, { resolved: true });
  assertEquals(requests[2].method, "PUT");
  assertStringIncludes(
    requests[2].url,
    "/api/v4/projects/group%2Fproject/merge_requests/42/discussions/discussion-def/notes/202",
  );
  assertEquals(requests[2].body, { resolved: true });
});

// ---------------------------------------------------------------------------
// listMergeRequests
// ---------------------------------------------------------------------------

test("listMergeRequests — encodes project path and appends query filters", async () => {
  let requestedUrl = "";
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (url) => {
      requestedUrl = url;
      return Promise.resolve(jsonResponse([{ iid: 12, title: "Add feature" }]));
    };

  const result = await service.listMergeRequests({
    project: "my-org/my-app",
    state: "opened",
    author_username: "alice",
    target_branch: "main",
    per_page: 10,
  });

  assertEquals(result.length, 1);
  assertStringIncludes(
    requestedUrl,
    "/api/v4/projects/my-org%2Fmy-app/merge_requests?",
  );
  assertStringIncludes(requestedUrl, "state=opened");
  assertStringIncludes(requestedUrl, "author_username=alice");
  assertStringIncludes(requestedUrl, "target_branch=main");
  assertStringIncludes(requestedUrl, "per_page=10");
});

// ---------------------------------------------------------------------------
// getPipelineStatus
// ---------------------------------------------------------------------------

test("getPipelineStatus — fetches MR pipelines and failed jobs when latest failed", async () => {
  const requestedUrls: string[] = [];
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (url) => {
      requestedUrls.push(url);
      if (url.includes("/jobs?scope[]=failed")) {
        return Promise.resolve(jsonResponse([
          {
            id: 9001,
            name: "unit-tests",
            stage: "test",
            status: "failed",
            web_url: "https://gitlab.example.com/my-org/my-app/-/jobs/9001",
            failure_reason: "script_failure",
            duration: 42.5,
          },
        ]));
      }
      return Promise.resolve(jsonResponse([
        {
          id: 501,
          status: "failed",
          ref: "feat/new-tool",
          sha: "abc123",
          web_url: "https://gitlab.example.com/my-org/my-app/-/pipelines/501",
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:01:00Z",
        },
      ]));
    };

  const result = await service.getPipelineStatus({
    project: "my-org/my-app",
    merge_request_iid: 7,
  });

  assertEquals(result.pipelines.length, 1);
  assertEquals(result.pipelines[0].id, 501);
  assertEquals(result.failedJobs?.length, 1);
  assertEquals(result.failedJobs?.[0].name, "unit-tests");
  assertStringIncludes(
    requestedUrls[0],
    "/api/v4/projects/my-org%2Fmy-app/merge_requests/7/pipelines",
  );
  assertStringIncludes(
    requestedUrls[1],
    "/api/v4/projects/my-org%2Fmy-app/pipelines/501/jobs?scope[]=failed",
  );
});

test("getPipelineStatus — skips failed jobs fetch when latest pipeline succeeded", async () => {
  const requestedUrls: string[] = [];
  const service = new GitlabService("fake-token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  })
    .fetchData = (url) => {
      requestedUrls.push(url);
      return Promise.resolve(jsonResponse([
        {
          id: 502,
          status: "success",
          ref: "main",
          sha: "def456",
          web_url: "https://gitlab.example.com/my-org/my-app/-/pipelines/502",
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:01:00Z",
        },
      ]));
    };

  const result = await service.getPipelineStatus({
    project: "my-org/my-app",
    ref: "main",
  });

  assertEquals(requestedUrls.length, 1);
  assertStringIncludes(
    requestedUrls[0],
    "/api/v4/projects/my-org%2Fmy-app/pipelines?ref=main&per_page=5",
  );
  assertEquals(result.pipelines[0].status, "success");
  assertEquals(result.failedJobs, undefined);
});
