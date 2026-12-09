import { expect, test } from "vitest";
import {
  GithubApiError,
  GithubService,
  GithubValidationError,
} from "./githubService.ts";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("GithubService rejects empty tokens", () => {
  expect(() => new GithubService("  ")).toThrow(GithubValidationError);
});

test("listPullRequests calls GitHub pulls endpoint with query filters", async () => {
  let requestedUrl = "";
  let headers: Headers | undefined;
  const service = new GithubService("ghp_fake_token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  }).fetchData = (url, opts) => {
    requestedUrl = url;
    headers = new Headers(opts.headers);
    return Promise.resolve(jsonResponse([{ number: 42, title: "Fix CI" }]));
  };

  const prs = await service.listPullRequests({
    owner: "soleanos",
    repo: "mcp-server",
    state: "open",
    base: "main",
    per_page: 10,
  });

  expect(prs).toHaveLength(1);
  expect(prs[0].number).toBe(42);
  expect(requestedUrl).toBe(
    "https://api.github.com/repos/soleanos/mcp-server/pulls?state=open&base=main&per_page=10",
  );
  expect(headers?.get("Authorization")).toBe("Bearer ghp_fake_token");
  expect(headers?.get("X-GitHub-Api-Version")).toBe("2022-11-28");
});

test("getPullRequestDiff requests diff media type and returns raw diff", async () => {
  let acceptHeader = "";
  const service = new GithubService("ghp_fake_token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  }).fetchData = (_url, opts) => {
    acceptHeader = new Headers(opts.headers).get("Accept") ?? "";
    return Promise.resolve(
      new Response("diff --git a/a.ts b/a.ts\n+const x = 1;", { status: 200 }),
    );
  };

  const diff = await service.getPullRequestDiff({
    owner: "soleanos",
    repo: "mcp-server",
    pull_number: 5,
  });

  expect(acceptHeader).toBe("application/vnd.github.v3.diff");
  expect(diff).toContain("diff --git a/a.ts b/a.ts");
});

test("commentOnPullRequest posts comment to GitHub issues comments endpoint", async () => {
  let method = "";
  let url = "";
  let body = "";
  const service = new GithubService("ghp_fake_token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  }).fetchData = (reqUrl, opts) => {
    url = reqUrl;
    method = opts.method ?? "";
    body = String(opts.body ?? "");
    return Promise.resolve(jsonResponse({ id: 99, body: "LGTM" }));
  };

  const result = await service.commentOnPullRequest({
    owner: "soleanos",
    repo: "mcp-server",
    pull_number: 12,
    body: "LGTM",
  });

  expect(method).toBe("POST");
  expect(url).toBe(
    "https://api.github.com/repos/soleanos/mcp-server/issues/12/comments",
  );
  expect(JSON.parse(body)).toEqual({ body: "LGTM" });
  expect(result.id).toBe(99);
});

test("createIssue creates a GitHub issue with labels and assignees", async () => {
  let payload: Record<string, unknown> | undefined;
  const service = new GithubService("ghp_fake_token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  }).fetchData = (_url, opts) => {
    payload = JSON.parse(String(opts.body));
    return Promise.resolve(jsonResponse({ number: 7, title: "Bug report" }));
  };

  const issue = await service.createIssue({
    owner: "soleanos",
    repo: "mcp-server",
    title: "Bug report",
    body: "Steps to reproduce",
    labels: ["bug"],
    assignees: ["soleanos"],
  });

  expect(issue.number).toBe(7);
  expect(payload).toEqual({
    title: "Bug report",
    body: "Steps to reproduce",
    labels: ["bug"],
    assignees: ["soleanos"],
  });
});

test("getWorkflowRuns fetches failed jobs when latest run failed", async () => {
  const requestedUrls: string[] = [];
  const service = new GithubService("ghp_fake_token");
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  }).fetchData = (url) => {
    requestedUrls.push(url);
    if (url.endsWith("/jobs")) {
      return Promise.resolve(jsonResponse({
        jobs: [
          {
            id: 1,
            name: "lint",
            status: "completed",
            conclusion: "success",
            html_url: "https://github.com/soleanos/mcp-server/actions/runs/100/jobs/1",
          },
          {
            id: 2,
            name: "test",
            status: "completed",
            conclusion: "failure",
            html_url: "https://github.com/soleanos/mcp-server/actions/runs/100/jobs/2",
          },
        ],
      }));
    }
    return Promise.resolve(jsonResponse({
      workflow_runs: [
        {
          id: 100,
          name: "CI",
          head_branch: "main",
          head_sha: "abc123",
          status: "completed",
          conclusion: "failure",
          event: "push",
          html_url: "https://github.com/soleanos/mcp-server/actions/runs/100",
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:02:00Z",
        },
      ],
    }));
  };

  const result = await service.getWorkflowRuns({
    owner: "soleanos",
    repo: "mcp-server",
    branch: "main",
  });

  expect(requestedUrls).toEqual([
    "https://api.github.com/repos/soleanos/mcp-server/actions/runs?branch=main&per_page=5",
    "https://api.github.com/repos/soleanos/mcp-server/actions/runs/100/jobs",
  ]);
  expect(result.workflow_runs).toHaveLength(1);
  expect(result.failedJobs).toEqual([
    {
      id: 2,
      name: "test",
      status: "completed",
      conclusion: "failure",
      html_url: "https://github.com/soleanos/mcp-server/actions/runs/100/jobs/2",
    },
  ]);
});

test("getWorkflowRuns skips jobs fetch when latest run succeeded and throws GithubApiError on 404", async () => {
  const service = new GithubService("ghp_fake_token");
  let callCount = 0;
  (service as unknown as {
    fetchData: (url: string, opts: RequestInit) => Promise<Response>;
  }).fetchData = () => {
    callCount++;
    if (callCount === 1) {
      return Promise.resolve(jsonResponse({
        workflow_runs: [{ id: 101, conclusion: "success" }],
      }));
    }
    return Promise.resolve(
      new Response("Not Found", { status: 404, statusText: "Not Found" }),
    );
  };

  const ok = await service.getWorkflowRuns({
    owner: "soleanos",
    repo: "mcp-server",
  });
  expect(callCount).toBe(1);
  expect(ok.failedJobs).toBeUndefined();

  await expect(service.getPullRequest({
    owner: "soleanos",
    repo: "mcp-server",
    pull_number: 999,
  })).rejects.toThrow(GithubApiError);
});
