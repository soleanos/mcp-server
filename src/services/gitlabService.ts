// ============================================================================
// Types and Interfaces
// ============================================================================

import { ConfigManager } from "../core/config.ts";
import { BaseService } from "./baseService.ts";

const SSO_AUTHENTICATION_TIMEOUT_MS = 10 * 60 * 1000 + 10_000;

/**
 * Repository information for Gitlab API operations
 */
export interface GitlabRepo {
  readonly project: string;
  readonly id: number;
}

/**
 * Gitlab user information
 */
export interface GitlabUser {
  readonly id: number;
  readonly username: string;
  readonly email: string;
  readonly is_admin: boolean;
}

export interface PullRequest extends Record<string, unknown> {
  readonly id: number;
  readonly number: number;
  readonly state: string;
  readonly title: string;
  readonly body: string;
  readonly draft: boolean;
  readonly mergeable: boolean;
  readonly changed_files: number;
  readonly created_at: string;
  readonly updated_at: string;
  readonly url: string;
}

/**
 * Gitlab issue creation parameters
 */
export interface GitlabIssueCreate {
  readonly project: string;
  readonly title: string;
  readonly description?: string;
  readonly assignee_ids?: number[];
  readonly assignee_id?: number;
  readonly milestone_id?: number;
  readonly labels?: string;
  readonly due_date?: string;
  readonly confidential?: boolean;
  readonly issue_type?: "issue" | "incident" | "test_case" | "task";
  readonly weight?: number;
  readonly epic_id?: number;
  readonly iid?: number;
  readonly created_at?: string;
  readonly merge_request_to_resolve_discussions_of?: number;
  readonly discussion_to_resolve?: string;
}

/**
 * Gitlab issue edit parameters
 */
export interface GitlabIssueEdit {
  readonly project: string;
  readonly issue_iid: number;
  readonly title?: string;
  readonly description?: string;
  readonly assignee_ids?: number[];
  readonly confidential?: boolean;
  readonly discussion_locked?: boolean;
  readonly due_date?: string;
  readonly epic_id?: number;
  readonly issue_type?: "issue" | "incident" | "test_case" | "task";
  readonly labels?: string;
  readonly add_labels?: string;
  readonly remove_labels?: string;
  readonly milestone_id?: number;
  readonly state_event?: "close" | "reopen";
  readonly updated_at?: string;
  readonly weight?: number;
}

/**
 * Gitlab issue list parameters
 */
export interface GitlabIssueListParams {
  readonly assignee_id?: number;
  readonly assignee_username?: string[];
  readonly author_id?: number;
  readonly author_username?: string;
  readonly confidential?: boolean;
  readonly created_after?: string;
  readonly created_before?: string;
  readonly due_date?: string;
  readonly epic_id?: number;
  readonly health_status?: string;
  readonly iids?: number[];
  readonly in?: string;
  readonly issue_type?: "issue" | "incident" | "test_case" | "task";
  readonly iteration_id?: number;
  readonly iteration_title?: string;
  readonly labels?: string;
  readonly milestone?: string;
  readonly milestone_id?: string;
  readonly my_reaction_emoji?: string;
  readonly non_archived?: boolean;
  readonly order_by?: string;
  readonly scope?: "created_by_me" | "assigned_to_me" | "all";
  readonly search?: string;
  readonly sort?: "asc" | "desc";
  readonly state?: "opened" | "closed" | "all";
  readonly updated_after?: string;
  readonly updated_before?: string;
  readonly weight?: number;
  readonly with_labels_details?: boolean;
  readonly per_page?: number;
  readonly page?: number;
}

/**
 * Gitlab issue response
 */
export interface GitlabIssue extends Record<string, unknown> {
  readonly id: number;
  readonly iid: number;
  readonly project_id: number;
  readonly title: string;
  readonly description: string | null;
  readonly state: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly closed_at: string | null;
  readonly closed_by: GitlabUser | null;
  readonly labels: string[];
  readonly milestone: unknown;
  readonly assignees: GitlabUser[];
  readonly assignee: GitlabUser | null;
  readonly type: string;
  readonly author: GitlabUser;
  readonly user_notes_count: number;
  readonly merge_requests_count: number;
  readonly upvotes: number;
  readonly downvotes: number;
  readonly due_date: string | null;
  readonly confidential: boolean;
  readonly discussion_locked: boolean;
  readonly issue_type: string;
  readonly web_url: string;
  readonly time_stats: {
    time_estimate: number;
    total_time_spent: number;
    human_time_estimate: string | null;
    human_total_time_spent: string | null;
  };
  readonly task_completion_status: {
    count: number;
    completed_count: number;
  };
  readonly references: {
    short: string;
    relative: string;
    full: string;
  };
}

/**
 * Comment data with repository information
 */
export interface GitlabPullRequestComment extends GitlabRepo {
  readonly comment: string;
}

/**
 * Gitlab file change in a merge request
 */
export interface GitlabFileChange {
  readonly old_path: string;
  readonly new_path: string;
  readonly new_file: boolean;
  readonly deleted_file: boolean;
  readonly renamed_file: boolean;
  readonly diff: string;
}

/**
 * Gitlab merge request with changes
 */
export interface GitlabMergeRequestWithChanges {
  readonly changes: GitlabFileChange[];
}

/**
 * A single diff version of a merge request (one per push)
 */
export interface GitlabMrDiffVersion {
  readonly id: number;
  readonly head_commit_sha: string;
  readonly base_commit_sha: string;
  readonly start_commit_sha: string;
  readonly created_at: string;
  readonly merge_request_id: number;
  readonly state: string;
  readonly real_size: string;
}

/**
 * A diff version with its per-file diffs
 */
export interface GitlabMrDiffVersionDetail extends GitlabMrDiffVersion {
  readonly diffs: GitlabFileChange[];
}

/**
 * GitLab merge request discussion note
 */
export interface GitlabMrDiscussionNote {
  readonly id: number;
  readonly body: string;
  readonly resolvable?: boolean;
  readonly resolved?: boolean;
}

/**
 * GitLab merge request discussion
 */
export interface GitlabMrDiscussion {
  readonly id: string;
  readonly individual_note: boolean;
  readonly resolved?: boolean;
  readonly notes: GitlabMrDiscussionNote[];
}

/**
 * HTTP method types for API requests
 */
type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

/**
 * Configuration interface for GitlabService
 */
interface GitlabConfig {
  readonly baseUrl: string;
  readonly token: string;
}

export interface GitlabArtifactCleanupResult extends Record<string, unknown> {
  readonly project: string;
  readonly status: "scheduled";
  readonly message: string;
}

export interface ListMergeRequestsParams {
  readonly project: string;
  readonly state?: "opened" | "closed" | "merged" | "all";
  readonly author_username?: string;
  readonly assignee_username?: string;
  readonly labels?: string;
  readonly search?: string;
  readonly source_branch?: string;
  readonly target_branch?: string;
  readonly order_by?: "created_at" | "updated_at" | "title";
  readonly sort?: "asc" | "desc";
  readonly per_page?: number;
  readonly page?: number;
}

export interface GitlabPipelineSummary {
  readonly id: number;
  readonly iid?: number;
  readonly status: string;
  readonly source?: string;
  readonly ref: string;
  readonly sha: string;
  readonly web_url: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface GitlabPipelineJob {
  readonly id: number;
  readonly name: string;
  readonly stage: string;
  readonly status: string;
  readonly web_url: string;
  readonly failure_reason?: string;
  readonly duration?: number | null;
}

export interface GetPipelinesParams {
  readonly project: string;
  readonly ref?: string;
  readonly status?:
    | "created"
    | "waiting_for_resource"
    | "preparing"
    | "pending"
    | "running"
    | "success"
    | "failed"
    | "canceled"
    | "skipped"
    | "manual"
    | "scheduled";
  readonly merge_request_iid?: number;
  readonly pipeline_id?: number;
  readonly per_page?: number;
  readonly include_failed_jobs?: boolean;
}

// ============================================================================
// Errors
// ============================================================================

/**
 * Gitlab API error with additional context
 */
export class GitlabApiError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly url: string;

  constructor(
    status: number,
    statusText: string,
    url: string,
  ) {
    super(`Gitlab API error: ${status} ${statusText} (${url})`);
    this.name = "GitlabApiError";
    this.status = status;
    this.statusText = statusText;
    this.url = url;
  }
}

/**
 * Validation error for invalid parameters
 */
export class GitlabValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GitlabValidationError";
  }
}

// ============================================================================
// Service Class
// ============================================================================

/**
 * Service class for interacting with Gitlab API
 */
export class GitlabService extends BaseService {
  private readonly config: GitlabConfig;
  private readonly apiVersion = "v4";

  constructor(token: string) {
    super();
    this.config = this.validateAndCreateConfig(token);
  }

  /**
   * Validates configuration and creates config object
   */
  private validateAndCreateConfig(token: string): GitlabConfig {
    // Validate URL
    if (!ConfigManager.getInstance().getConfig().gitlabUrl.trim()) {
      throw new GitlabValidationError("Gitlab URL is not configured");
    }

    // Validate token
    if (!token?.trim()) {
      throw new GitlabValidationError("Authentication token is required");
    }

    return {
      baseUrl: ConfigManager.getInstance().getConfig().gitlabUrl,
      token: token,
    };
  }

  /**
   * Validates repository parameters
   */
  private validateRepo(repo: GitlabRepo): void {
    if (!repo.project?.trim()) {
      throw new GitlabValidationError(
        "Project name must be a non-empty string",
      );
    }
    if (!Number.isInteger(repo.id) || repo.id < 1) {
      throw new GitlabValidationError(
        "Pull request index must be a positive integer",
      );
    }
  }

  /**
   * Validates a project identifier used by project-level API endpoints.
   */
  private validateProject(project: string): void {
    if (!project?.trim()) {
      throw new GitlabValidationError(
        "Project name must be a non-empty string",
      );
    }
  }

  /**
   * Validates comment data
   */
  private validateComment(comment: GitlabPullRequestComment): void {
    this.validateRepo(comment);
    if (!comment.comment?.trim()) {
      throw new GitlabValidationError("Comment cannot be empty");
    }
  }

  /**
   * Creates HTTP headers for API requests
   */
  private getHeaders(): Record<string, string> {
    return {
      "Authorization": `Bearer ${this.config.token}`,
      "Content-Type": "application/json",
    };
  }

  /**
   * Builds complete API URL
   */
  private buildApiUrl(path: string): string {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    return `${this.config.baseUrl}/api/${this.apiVersion}${normalizedPath}`;
  }

  /**
   * Makes HTTP request to Gitlab API with error handling
   */
  private async makeRequest<T = string>(
    method: HttpMethod,
    path: string,
    body?: unknown,
    timeoutMs?: number,
  ): Promise<T> {
    const url = this.buildApiUrl(path);
    const options: RequestInit = {
      method,
      headers: this.getHeaders(),
    };

    if (body && (method === "POST" || method === "PUT" || method === "PATCH")) {
      options.body = JSON.stringify(body);
    }

    try {
      const response = await this.fetchData(url, options, timeoutMs);

      if (!response.ok) {
        throw new GitlabApiError(response.status, response.statusText, url);
      }

      const contentType = response.headers.get("content-type");

      if (contentType?.includes("application/json")) {
        return await response.json();
      } else {
        return await response.text() as T;
      }
    } catch (error) {
      if (error instanceof GitlabApiError) {
        throw error;
      }

      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Network error when calling Gitlab API (${method} ${path}): ${message}`,
        {
          cause: error,
        },
      );
    }
  }

  // ========================================================================
  // Diff formatting helpers
  // ========================================================================

  /**
   * Glob-style patterns for files that should be excluded from diffs.
   * Lock files and generated artifacts add noise without review value.
   */
  private static readonly EXCLUDED_DIFF_PATTERNS: RegExp[] = [
    // Dependency lock files
    /(?:^|\/)package-lock\.json$/,
    /(?:^|\/)pnpm-lock\.yaml$/,
    /(?:^|\/)yarn\.lock$/,
    /(?:^|\/)bun\.lockb$/,
    /(?:^|\/)composer\.lock$/,
    /(?:^|\/)Gemfile\.lock$/,
    /(?:^|\/)poetry\.lock$/,
    /(?:^|\/)Pipfile\.lock$/,
    /(?:^|\/)go\.sum$/,
    /(?:^|\/)Cargo\.lock$/,
    /(?:^|\/)packages\.lock\.json$/,
    // Minified / compiled assets
    /\.min\.[jt]s$/,
    /\.min\.css$/,
    // Common generated output directories
    /(?:^|\/)(dist|build|out|__pycache__|coverage|vendor)\//,
    // Source maps
    /\.map$/,
  ];

  /** Maximum number of diff lines kept per file before truncation. */
  private static readonly MAX_DIFF_LINES = 150;

  /** Maximum total number of diff lines across all files to avoid model timeouts. */
  private static readonly MAX_TOTAL_DIFF_LINES = 1000;

  /**
   * Returns true when the file path should be excluded from the review diff.
   */
  private isExcludedFromDiff(filePath: string): boolean {
    return GitlabService.EXCLUDED_DIFF_PATTERNS.some((re) => re.test(filePath));
  }

  /**
   * Formats an array of file changes into a readable diff string.
   * Excludes lock files / generated assets and truncates large per-file diffs.
   */
  private formatChanges(changes: GitlabFileChange[]): string {
    const skipped: string[] = [];
    const parts: string[] = [];
    let totalLinesCount = 0;
    let overallTruncated = false;

    for (const change of changes) {
      const { old_path, new_path, new_file, deleted_file, renamed_file, diff } =
        change;
      const relevantPath = new_file || renamed_file ? new_path : old_path;

      if (this.isExcludedFromDiff(relevantPath)) {
        skipped.push(relevantPath);
        continue;
      }

      if (totalLinesCount >= GitlabService.MAX_TOTAL_DIFF_LINES) {
        overallTruncated = true;
        skipped.push(
          `${relevantPath} (non lu par l'agent - limite globale de taille de diff dépassée)`,
        );
        continue;
      }

      let header = "";
      if (new_file) {
        header = `New file: ${new_path}\n`;
      } else if (deleted_file) {
        header = `Deleted file: ${old_path}\n`;
      } else if (renamed_file) {
        header = `Renamed: ${old_path} → ${new_path}\n`;
      } else {
        header = `Modified: ${new_path}\n`;
      }

      let body = diff || "Binary file or no diff available";
      const lines = body.split("\n");
      const maxLinesForThisFile = Math.min(
        GitlabService.MAX_DIFF_LINES,
        GitlabService.MAX_TOTAL_DIFF_LINES - totalLinesCount,
      );

      if (lines.length > maxLinesForThisFile) {
        const omittedCount = lines.length - maxLinesForThisFile;
        body = lines.slice(0, maxLinesForThisFile).join("\n") +
          `\n... [diff truncated: ${omittedCount} lines omitted]`;
        if (
          omittedCount > 0 &&
          maxLinesForThisFile ===
            (GitlabService.MAX_TOTAL_DIFF_LINES - totalLinesCount)
        ) {
          overallTruncated = true;
        }
      }

      const formattedFileDiff = `${header}${"=".repeat(80)}\n${body}`;
      parts.push(formattedFileDiff);

      totalLinesCount += formattedFileDiff.split("\n").length;
    }

    let skippedNote = skipped.length > 0
      ? `[${skipped.length} fichier(s) exclu(s)/tronqué(s) du diff: ${
        skipped.join(", ")
      }]\n\n`
      : "";

    if (overallTruncated) {
      skippedNote +=
        `⚠️ ATTENTION : La taille totale du diff dépasse les limites de l'agent. Le diff a été tronqué pour éviter un timeout de l'API de modèle de langage.\n\n`;
    }

    return skippedNote + parts.join("\n\n");
  }

  // ========================================================================
  // Public API Methods
  // ========================================================================

  /**
   * Encodes project path for API use
   * Double encodes to handle nginx proxy that decodes once
   */
  private encodeProjectPath(project: string): string {
    // Check if behind proxy (based on config or env var)
    const behindProxy = process.env.BEHIND_NGINX_PROXY === "true";

    if (behindProxy) {
      // Double encode for nginx proxy scenarios
      return encodeURIComponent(encodeURIComponent(project));
    }

    return encodeURIComponent(project);
  }

  /**
   * Retrieves a pull request from Gitlab
   */
  getPullRequest(repo: GitlabRepo): Promise<PullRequest> {
    this.validateRepo(repo);
    const path = `/projects/${
      this.encodeProjectPath(repo.project)
    }/merge_requests/${repo.id}`;
    return this.makeRequest<PullRequest>("GET", path);
  }

  /**
   * Retrieves a pull request diff from Gitlab
   */
  async getPullRequestDiff(repo: GitlabRepo): Promise<string> {
    this.validateRepo(repo);
    const path = `/projects/${
      this.encodeProjectPath(repo.project)
    }/merge_requests/${repo.id}/changes?access_raw_diffs=true`;
    const response = await this.makeRequest<GitlabMergeRequestWithChanges>(
      "GET",
      path,
    );

    // Extract and format the diff from changes
    if (!response.changes || !Array.isArray(response.changes)) {
      return "No changes found in this merge request";
    }

    return this.formatChanges(response.changes);
  }

  /**
   * Adds a comment to a pull request and returns the created note id
   */
  async commentOnPullRequest(
    comment: GitlabPullRequestComment,
  ): Promise<Record<string, unknown>> {
    this.validateComment(comment);
    const path = `/projects/${
      this.encodeProjectPath(comment.project)
    }/merge_requests/${comment.id}/notes`;

    const note = await this.makeRequest<Record<string, unknown>>("POST", path, {
      body: comment.comment,
    });
    return { status: "Comment added successfully", note_id: note["id"] };
  }

  /**
   * Updates an existing note on a merge request
   */
  async updateMrNote(params: {
    project: string;
    id: number;
    note_id: number;
    body: string;
  }): Promise<Record<string, unknown>> {
    if (!params.body?.trim()) {
      throw new GitlabValidationError("Note body cannot be empty");
    }
    const path = `/projects/${
      this.encodeProjectPath(params.project)
    }/merge_requests/${params.id}/notes/${params.note_id}`;

    await this.makeRequest("PUT", path, { body: params.body });
    return { status: "Note updated successfully" };
  }

  /**
   * Creates an inline discussion thread on a specific diff line.
   * position.base_sha / start_sha / head_sha come from getGitlabMergeRequestVersions.
   */
  async createMrDiscussion(params: {
    project: string;
    id: number;
    body: string;
    position?: {
      base_sha: string;
      start_sha: string;
      head_sha: string;
      new_path: string;
      old_path?: string;
      new_line?: number;
      old_line?: number;
    };
  }): Promise<Record<string, unknown>> {
    const path = `/projects/${
      this.encodeProjectPath(params.project)
    }/merge_requests/${params.id}/discussions`;

    const body: Record<string, unknown> = { body: params.body };

    if (params.position) {
      body["position"] = {
        position_type: "text",
        base_sha: params.position.base_sha,
        start_sha: params.position.start_sha,
        head_sha: params.position.head_sha,
        new_path: params.position.new_path,
        old_path: params.position.old_path ?? params.position.new_path,
        ...(params.position.new_line !== undefined && {
          new_line: params.position.new_line,
        }),
        ...(params.position.old_line !== undefined && {
          old_line: params.position.old_line,
        }),
      };
    }

    await this.makeRequest("POST", path, body);
    return { status: "Discussion created successfully" };
  }

  /**
   * Lists unresolved discussions on a merge request.
   */
  async getOpenMrDiscussions(repo: GitlabRepo): Promise<GitlabMrDiscussion[]> {
    this.validateRepo(repo);
    const discussions = await this.getMrDiscussions(repo);

    return discussions.filter((discussion) =>
      this.isDiscussionOpen(discussion)
    );
  }

  /**
   * Resolves one or more open discussions on a merge request.
   */
  async resolveMrDiscussions(params: {
    project: string;
    id: number;
    discussion_ids: readonly string[];
  }): Promise<Record<string, unknown>> {
    this.validateRepo(params);
    if (
      !Array.isArray(params.discussion_ids) ||
      params.discussion_ids.length === 0
    ) {
      throw new GitlabValidationError(
        "At least one discussion ID is required",
      );
    }
    if (params.discussion_ids.some((discussionId) => !discussionId?.trim())) {
      throw new GitlabValidationError(
        "Discussion IDs must be non-empty strings",
      );
    }

    const discussions = await this.getMrDiscussions(params);
    const discussionsById = new Map(
      discussions.map((discussion) => [discussion.id, discussion]),
    );
    const projectPath = this.encodeProjectPath(params.project);
    const noteUpdates: Promise<unknown>[] = [];

    for (const discussionId of params.discussion_ids) {
      const discussion = discussionsById.get(discussionId);
      if (!discussion) {
        throw new GitlabValidationError(
          `Discussion not found on merge request: ${discussionId}`,
        );
      }

      const unresolvedNoteIds = discussion.notes
        .filter((note) => note.resolvable === true && note.resolved !== true)
        .map((note) => note.id);
      if (unresolvedNoteIds.length === 0) {
        throw new GitlabValidationError(
          `Discussion has no unresolved resolvable note: ${discussionId}`,
        );
      }

      for (const noteId of unresolvedNoteIds) {
        const path =
          `/projects/${projectPath}/merge_requests/${params.id}/discussions/${
            encodeURIComponent(discussionId)
          }/notes/${noteId}`;
        noteUpdates.push(this.makeRequest("PUT", path, { resolved: true }));
      }
    }

    await Promise.all(noteUpdates);

    return {
      status: "Discussions resolved successfully",
      discussion_ids: [...params.discussion_ids],
    };
  }

  private getMrDiscussions(repo: GitlabRepo): Promise<GitlabMrDiscussion[]> {
    const path = `/projects/${
      this.encodeProjectPath(repo.project)
    }/merge_requests/${repo.id}/discussions?per_page=100`;

    return this.makeRequest<GitlabMrDiscussion[]>("GET", path);
  }

  /**
   * A discussion is considered open if it is unresolved or has unresolved resolvable notes.
   */
  private isDiscussionOpen(discussion: GitlabMrDiscussion): boolean {
    if (discussion.resolved === false) {
      return true;
    }

    return discussion.notes.some((note) =>
      note.resolvable === true && note.resolved !== true
    );
  }

  createIssue(
    issueData: GitlabIssueCreate,
  ): Promise<GitlabIssue> {
    // Validate required fields
    if (!issueData.project?.trim()) {
      throw new GitlabValidationError(
        "Project name must be a non-empty string",
      );
    }
    if (!issueData.title?.trim()) {
      throw new GitlabValidationError("Issue title is required");
    }

    const path = `/projects/${
      this.encodeProjectPath(issueData.project)
    }/issues`;

    // Build request body with only provided fields
    const body = this.buildIssueBody(issueData);

    return this.makeRequest<GitlabIssue>("POST", path, body);
  }

  /**
   * Builds the request body for issue creation
   */
  private buildIssueBody(
    issueData: GitlabIssueCreate,
  ): Record<string, unknown> {
    const body: Record<string, unknown> = {
      title: issueData.title,
    };

    // Add optional fields if provided
    const optionalFields: (keyof GitlabIssueCreate)[] = [
      "description",
      "assignee_ids",
      "assignee_id",
      "milestone_id",
      "labels",
      "due_date",
      "confidential",
      "issue_type",
      "weight",
      "epic_id",
      "iid",
      "created_at",
      "merge_request_to_resolve_discussions_of",
      "discussion_to_resolve",
    ];

    for (const field of optionalFields) {
      if (issueData[field] !== undefined) {
        body[field] = issueData[field];
      }
    }

    return body;
  }

  /**
   * Builds query parameters for issue listing
   */
  private buildIssueListParams(params: GitlabIssueListParams): URLSearchParams {
    const searchParams = new URLSearchParams();

    // Handle array parameters
    if (params.assignee_username) {
      for (const username of params.assignee_username) {
        searchParams.append("assignee_username[]", username);
      }
    }
    if (params.iids) {
      for (const iid of params.iids) {
        searchParams.append("iids[]", String(iid));
      }
    }

    // Handle simple parameters
    const simpleParams: (keyof GitlabIssueListParams)[] = [
      "assignee_id",
      "author_id",
      "author_username",
      "confidential",
      "created_after",
      "created_before",
      "due_date",
      "epic_id",
      "health_status",
      "in",
      "issue_type",
      "iteration_id",
      "iteration_title",
      "labels",
      "milestone",
      "milestone_id",
      "my_reaction_emoji",
      "non_archived",
      "order_by",
      "scope",
      "search",
      "sort",
      "state",
      "updated_after",
      "updated_before",
      "weight",
      "with_labels_details",
      "per_page",
      "page",
    ];

    for (const param of simpleParams) {
      const value = params[param];
      if (value !== undefined) {
        searchParams.append(param, String(value));
      }
    }

    return searchParams;
  }

  /**
   * Lists issues the authenticated user has access to
   */
  listIssues(
    params: GitlabIssueListParams = {},
  ): Promise<GitlabIssue[]> {
    const searchParams = this.buildIssueListParams(params);
    const queryString = searchParams.toString();
    const path = queryString ? `/issues?${queryString}` : "/issues";

    return this.makeRequest<GitlabIssue[]>("GET", path);
  }

  /**
   * Gets a single issue by its global ID (administrators only)
   */
  getIssue(id: number): Promise<GitlabIssue> {
    if (!Number.isInteger(id) || id < 1) {
      throw new GitlabValidationError(
        "Issue ID must be a positive integer",
      );
    }

    return this.makeRequest<GitlabIssue>("GET", `/issues/${id}`);
  }

  /**
   * Edits an existing issue in a GitLab project
   */
  editIssue(
    issueData: GitlabIssueEdit,
  ): Promise<GitlabIssue> {
    // Validate required fields
    if (!issueData.project?.trim()) {
      throw new GitlabValidationError(
        "Project name must be a non-empty string",
      );
    }
    if (!Number.isInteger(issueData.issue_iid) || issueData.issue_iid < 1) {
      throw new GitlabValidationError(
        "Issue IID must be a positive integer",
      );
    }

    // Verify at least one field to update is provided
    const { project: _project, issue_iid: _issue_iid, ...updateFields } =
      issueData;
    if (Object.keys(updateFields).length === 0) {
      throw new GitlabValidationError(
        "At least one field to update must be provided",
      );
    }

    const path = `/projects/${
      this.encodeProjectPath(issueData.project)
    }/issues/${issueData.issue_iid}`;

    // Build request body with only provided fields
    const body = this.buildIssueEditBody(issueData);

    return this.makeRequest<GitlabIssue>("PUT", path, body);
  }

  /**
   * Builds the request body for issue editing
   */
  private buildIssueEditBody(
    issueData: GitlabIssueEdit,
  ): Record<string, unknown> {
    const body: Record<string, unknown> = {};

    // Add optional fields if provided
    const optionalFields:
      (keyof Omit<GitlabIssueEdit, "project" | "issue_iid">)[] = [
        "title",
        "description",
        "assignee_ids",
        "confidential",
        "discussion_locked",
        "due_date",
        "epic_id",
        "issue_type",
        "labels",
        "add_labels",
        "remove_labels",
        "milestone_id",
        "state_event",
        "updated_at",
        "weight",
      ];

    for (const field of optionalFields) {
      if (issueData[field] !== undefined) {
        body[field] = issueData[field];
      }
    }

    return body;
  }

  /**
   * Lists all diff versions of a merge request (one per push)
   */
  getMergeRequestVersions(repo: GitlabRepo): Promise<GitlabMrDiffVersion[]> {
    this.validateRepo(repo);
    const path = `/projects/${
      this.encodeProjectPath(repo.project)
    }/merge_requests/${repo.id}/versions`;
    return this.makeRequest<GitlabMrDiffVersion[]>("GET", path);
  }

  /**
   * Retrieves the diff for a specific MR diff version (incremental diff for one push)
   */
  async getMergeRequestVersionDiff(
    repo: GitlabRepo,
    versionId: number,
  ): Promise<string> {
    this.validateRepo(repo);
    if (!Number.isInteger(versionId) || versionId < 1) {
      throw new GitlabValidationError(
        "Version ID must be a positive integer",
      );
    }
    const path = `/projects/${
      this.encodeProjectPath(repo.project)
    }/merge_requests/${repo.id}/versions/${versionId}`;
    const response = await this.makeRequest<GitlabMrDiffVersionDetail>(
      "GET",
      path,
    );

    if (!response.diffs || !Array.isArray(response.diffs)) {
      return "No diffs found for this version";
    }

    return `[Version ${versionId} | head: ${response.head_commit_sha}]\n\n${
      this.formatChanges(response.diffs)
    }`;
  }

  /**
   * Retrieves current user information
   */
  getCurrentUser(): Promise<GitlabUser> {
    return this.makeRequest<GitlabUser>(
      "GET",
      "/user",
      undefined,
      SSO_AUTHENTICATION_TIMEOUT_MS,
    );
  }

  /**
   * Schedules deletion of all artifacts eligible for deletion in a project.
   * GitLab keeps artifacts from the latest successful pipeline of each ref by
   * default and performs the deletion asynchronously.
   */
  async deleteAllProjectArtifacts(
    project: string,
  ): Promise<GitlabArtifactCleanupResult> {
    this.validateProject(project);
    const normalizedProject = project.trim();
    const path = `/projects/${
      this.encodeProjectPath(normalizedProject)
    }/artifacts`;

    await this.makeRequest("DELETE", path);

    return {
      project: normalizedProject,
      status: "scheduled",
      message:
        "Deletion of eligible project artifacts has been scheduled by GitLab. " +
        "Artifacts from the latest successful pipeline of each ref may be retained, " +
        "and job logs are not deleted.",
    };
  }

  /**
   * Lists merge requests for a GitLab project with optional filters
   */
  listMergeRequests(params: ListMergeRequestsParams): Promise<PullRequest[]> {
    this.validateProject(params.project);
    const encodedProject = this.encodeProjectPath(params.project.trim());
    const searchParams = new URLSearchParams();

    const queryKeys: (keyof Omit<ListMergeRequestsParams, "project">)[] = [
      "state",
      "author_username",
      "assignee_username",
      "labels",
      "search",
      "source_branch",
      "target_branch",
      "order_by",
      "sort",
      "per_page",
      "page",
    ];
    for (const key of queryKeys) {
      const value = params[key];
      if (value !== undefined) {
        searchParams.append(key, String(value));
      }
    }

    const queryString = searchParams.toString();
    const path = `/projects/${encodedProject}/merge_requests${
      queryString ? `?${queryString}` : ""
    }`;
    return this.makeRequest<PullRequest[]>("GET", path);
  }

  /**
   * Retrieves CI/CD pipeline statuses for a project or merge request, and
   * optionally includes failed jobs from the target/latest failed pipeline.
   */
  async getPipelineStatus(params: GetPipelinesParams): Promise<{
    pipelines: GitlabPipelineSummary[];
    failedJobs?: GitlabPipelineJob[];
  }> {
    this.validateProject(params.project);
    const encodedProject = this.encodeProjectPath(params.project.trim());
    const includeFailedJobs = params.include_failed_jobs ?? true;

    let pipelines: GitlabPipelineSummary[];
    if (params.pipeline_id !== undefined) {
      if (!Number.isInteger(params.pipeline_id) || params.pipeline_id < 1) {
        throw new GitlabValidationError(
          "Pipeline ID must be a positive integer",
        );
      }
      const single = await this.makeRequest<GitlabPipelineSummary>(
        "GET",
        `/projects/${encodedProject}/pipelines/${params.pipeline_id}`,
      );
      pipelines = [single];
    } else if (params.merge_request_iid !== undefined) {
      if (
        !Number.isInteger(params.merge_request_iid) ||
        params.merge_request_iid < 1
      ) {
        throw new GitlabValidationError(
          "Merge request IID must be a positive integer",
        );
      }
      pipelines = await this.makeRequest<GitlabPipelineSummary[]>(
        "GET",
        `/projects/${encodedProject}/merge_requests/${params.merge_request_iid}/pipelines`,
      );
    } else {
      const searchParams = new URLSearchParams();
      if (params.ref) searchParams.append("ref", params.ref);
      if (params.status) searchParams.append("status", params.status);
      searchParams.append("per_page", String(params.per_page ?? 5));
      pipelines = await this.makeRequest<GitlabPipelineSummary[]>(
        "GET",
        `/projects/${encodedProject}/pipelines?${searchParams.toString()}`,
      );
    }

    const targetPipeline = params.pipeline_id !== undefined
      ? pipelines[0]
      : pipelines.find((p) => p.status === "failed") &&
          pipelines[0]?.status === "failed"
      ? pipelines[0]
      : undefined;

    if (!includeFailedJobs || !targetPipeline) {
      return { pipelines };
    }

    const rawJobs = await this.makeRequest<GitlabPipelineJob[]>(
      "GET",
      `/projects/${encodedProject}/pipelines/${targetPipeline.id}/jobs?scope[]=failed`,
    );
    const failedJobs: GitlabPipelineJob[] = rawJobs.map((job) => ({
      id: job.id,
      name: job.name,
      stage: job.stage,
      status: job.status,
      web_url: job.web_url,
      failure_reason: job.failure_reason,
      duration: job.duration,
    }));

    return { pipelines, failedJobs };
  }
}
