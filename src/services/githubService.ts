import { BaseService } from "./baseService.ts";
import { configManager } from "../core/config.ts";
import { logger } from "./loggerService.ts";

const GITHUB_API_TIMEOUT_MS = 10_000;
const MAX_DIFF_LINES = 5_000;

export interface GithubRepoRef {
  readonly owner: string;
  readonly repo: string;
}

export interface GithubUserSummary {
  readonly id: number;
  readonly login: string;
  readonly html_url?: string;
}

export interface GithubPullRequest {
  readonly id: number;
  readonly number: number;
  readonly title: string;
  readonly body: string | null;
  readonly state: string;
  readonly draft?: boolean;
  readonly html_url: string;
  readonly user: GithubUserSummary | null;
  readonly head: { readonly ref: string; readonly sha: string };
  readonly base: { readonly ref: string; readonly sha: string };
  readonly created_at: string;
  readonly updated_at: string;
  readonly merged_at: string | null;
}

export interface GithubIssue {
  readonly id: number;
  readonly number: number;
  readonly title: string;
  readonly body: string | null;
  readonly state: string;
  readonly html_url: string;
  readonly user: GithubUserSummary | null;
  readonly assignees?: GithubUserSummary[];
  readonly labels?: { readonly name: string; readonly color?: string }[];
  readonly created_at: string;
  readonly updated_at: string;
  readonly pull_request?: unknown;
}

export interface GithubCommentResult {
  readonly id: number;
  readonly body: string;
  readonly html_url: string;
  readonly user: GithubUserSummary | null;
  readonly created_at: string;
}

export interface GithubWorkflowRun {
  readonly id: number;
  readonly name: string | null;
  readonly head_branch: string | null;
  readonly head_sha: string;
  readonly status: string | null;
  readonly conclusion: string | null;
  readonly event: string;
  readonly html_url: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface GithubWorkflowJob {
  readonly id: number;
  readonly name: string;
  readonly status: string;
  readonly conclusion: string | null;
  readonly html_url: string;
}

export interface ListGithubPrsParams extends GithubRepoRef {
  readonly state?: "open" | "closed" | "all";
  readonly head?: string;
  readonly base?: string;
  readonly sort?: "created" | "updated" | "popularity" | "long-running";
  readonly direction?: "asc" | "desc";
  readonly per_page?: number;
  readonly page?: number;
}

export interface ListGithubIssuesParams extends GithubRepoRef {
  readonly state?: "open" | "closed" | "all";
  readonly labels?: string;
  readonly assignee?: string;
  readonly creator?: string;
  readonly sort?: "created" | "updated" | "comments";
  readonly direction?: "asc" | "desc";
  readonly per_page?: number;
  readonly page?: number;
}

export interface CreateGithubIssueParams extends GithubRepoRef {
  readonly title: string;
  readonly body?: string;
  readonly assignees?: string[];
  readonly labels?: string[];
  readonly milestone?: number;
}

export interface GetWorkflowRunsParams extends GithubRepoRef {
  readonly branch?: string;
  readonly status?:
    | "completed"
    | "action_required"
    | "cancelled"
    | "failure"
    | "neutral"
    | "skipped"
    | "stale"
    | "success"
    | "timed_out"
    | "in_progress"
    | "queued"
    | "requested"
    | "waiting"
    | "pending";
  readonly per_page?: number;
  readonly include_failed_jobs?: boolean;
}

export class GithubApiError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly url: string;

  constructor(status: number, statusText: string, url: string, detail?: string) {
    super(
      `GitHub API error: ${String(status)} ${statusText} (${url})${
        detail ? ` - ${detail}` : ""
      }`,
    );
    this.name = "GithubApiError";
    this.status = status;
    this.statusText = statusText;
    this.url = url;
  }
}

export class GithubValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GithubValidationError";
  }
}

export class GithubService extends BaseService {
  private readonly baseUrl: string;
  private readonly token: string;

  constructor(token: string) {
    super();
    const trimmed = token?.trim();
    if (!trimmed) {
      throw new GithubValidationError("GitHub token is required");
    }
    this.token = trimmed;
    this.baseUrl = configManager.getGithubApiUrl().replace(/\/+$/, "");
  }

  private encodeRepo(ref: GithubRepoRef): string {
    const owner = ref.owner?.trim();
    const repo = ref.repo?.trim();
    if (!owner || !repo) {
      throw new GithubValidationError(
        "Both GitHub repository owner and repo name are required",
      );
    }
    return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  }

  private validatePositiveInt(value: number, label: string): void {
    if (!Number.isInteger(value) || value < 1) {
      throw new GithubValidationError(`${label} must be a positive integer`);
    }
  }

  private async makeRequest<T>(
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
    accept = "application/vnd.github+json",
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.token}`,
      Accept: accept,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "mcp-server",
    };

    const options: RequestInit = { method, headers };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }

    logger.debug(`GitHub API request: ${method} ${url}`);
    const response = await this.fetchData(url, options, GITHUB_API_TIMEOUT_MS);

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      throw new GithubApiError(
        response.status,
        response.statusText,
        url,
        errorText.slice(0, 300),
      );
    }

    if (accept === "application/vnd.github.v3.diff") {
      return await response.text() as T;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      return await response.json() as T;
    }

    return await response.text() as T;
  }

  private buildQuery(
    params: Record<string, string | number | undefined>,
  ): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && String(value).trim() !== "") {
        search.append(key, String(value));
      }
    }
    const qs = search.toString();
    return qs ? `?${qs}` : "";
  }

  listPullRequests(
    params: ListGithubPrsParams,
  ): Promise<GithubPullRequest[]> {
    const repoPath = this.encodeRepo(params);
    const query = this.buildQuery({
      state: params.state,
      head: params.head,
      base: params.base,
      sort: params.sort,
      direction: params.direction,
      per_page: params.per_page,
      page: params.page,
    });
    return this.makeRequest<GithubPullRequest[]>(
      "GET",
      `${repoPath}/pulls${query}`,
    );
  }

  getPullRequest(
    params: GithubRepoRef & { readonly pull_number: number },
  ): Promise<GithubPullRequest> {
    const repoPath = this.encodeRepo(params);
    this.validatePositiveInt(params.pull_number, "Pull request number");
    return this.makeRequest<GithubPullRequest>(
      "GET",
      `${repoPath}/pulls/${params.pull_number}`,
    );
  }

  async getPullRequestDiff(
    params: GithubRepoRef & { readonly pull_number: number },
  ): Promise<string> {
    const repoPath = this.encodeRepo(params);
    this.validatePositiveInt(params.pull_number, "Pull request number");
    const rawDiff = await this.makeRequest<string>(
      "GET",
      `${repoPath}/pulls/${params.pull_number}`,
      undefined,
      "application/vnd.github.v3.diff",
    );

    const lines = rawDiff.split("\n");
    if (lines.length <= MAX_DIFF_LINES) {
      return rawDiff;
    }
    return `${lines.slice(0, MAX_DIFF_LINES).join("\n")}\n\n... [Diff truncated after ${
      String(MAX_DIFF_LINES)
    } lines]`;
  }

  commentOnPullRequest(
    params: GithubRepoRef & {
      readonly pull_number: number;
      readonly body: string;
    },
  ): Promise<GithubCommentResult> {
    const repoPath = this.encodeRepo(params);
    this.validatePositiveInt(params.pull_number, "Pull request number");
    if (!params.body?.trim()) {
      throw new GithubValidationError("Comment body cannot be empty");
    }
    return this.makeRequest<GithubCommentResult>(
      "POST",
      `${repoPath}/issues/${params.pull_number}/comments`,
      { body: params.body },
    );
  }

  listIssues(params: ListGithubIssuesParams): Promise<GithubIssue[]> {
    const repoPath = this.encodeRepo(params);
    const query = this.buildQuery({
      state: params.state,
      labels: params.labels,
      assignee: params.assignee,
      creator: params.creator,
      sort: params.sort,
      direction: params.direction,
      per_page: params.per_page,
      page: params.page,
    });
    return this.makeRequest<GithubIssue[]>("GET", `${repoPath}/issues${query}`);
  }

  createIssue(params: CreateGithubIssueParams): Promise<GithubIssue> {
    const repoPath = this.encodeRepo(params);
    if (!params.title?.trim()) {
      throw new GithubValidationError("Issue title is required");
    }
    const payload: Record<string, unknown> = { title: params.title.trim() };
    if (params.body !== undefined) payload.body = params.body;
    if (params.assignees !== undefined) payload.assignees = params.assignees;
    if (params.labels !== undefined) payload.labels = params.labels;
    if (params.milestone !== undefined) payload.milestone = params.milestone;

    return this.makeRequest<GithubIssue>("POST", `${repoPath}/issues`, payload);
  }

  async getWorkflowRuns(params: GetWorkflowRunsParams): Promise<{
    workflow_runs: GithubWorkflowRun[];
    failedJobs?: GithubWorkflowJob[];
  }> {
    const repoPath = this.encodeRepo(params);
    const query = this.buildQuery({
      branch: params.branch,
      status: params.status,
      per_page: params.per_page ?? 5,
    });
    const res = await this.makeRequest<{ workflow_runs: GithubWorkflowRun[] }>(
      "GET",
      `${repoPath}/actions/runs${query}`,
    );
    const workflowRuns = res.workflow_runs ?? [];
    const includeFailedJobs = params.include_failed_jobs ?? true;
    const latestRun = workflowRuns[0];

    if (!includeFailedJobs || latestRun?.conclusion !== "failure") {
      return { workflow_runs: workflowRuns };
    }

    const jobsRes = await this.makeRequest<{ jobs: GithubWorkflowJob[] }>(
      "GET",
      `${repoPath}/actions/runs/${latestRun.id}/jobs`,
    );
    const failedJobs = (jobsRes.jobs ?? [])
      .filter((job) => job.conclusion === "failure")
      .map((job) => ({
        id: job.id,
        name: job.name,
        status: job.status,
        conclusion: job.conclusion,
        html_url: job.html_url,
      }));

    return { workflow_runs: workflowRuns, failedJobs };
  }
}
