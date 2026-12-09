import { ConfigManager } from "../core/config.ts";
import { BaseService } from "./baseService.ts";
import { logger } from "./loggerService.ts";
import { ValidationUtils } from "../utils/validation.ts";

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Sonar project information
 */
export interface SonarProject extends Record<string, unknown> {
  readonly key: string;
  readonly name: string;
  readonly qualifier: string;
  readonly visibility: string;
}

type QualityGate = "OK" | "WARN" | "ERROR" | "NONE";
type Severity = "INFO" | "MINOR" | "MAJOR" | "CRITICAL" | "BLOCKER";
type Status = "OPEN" | "CONFIRMED" | "REOPENED" | "RESOLVED" | "CLOSED";
type IssueType = "BUG" | "VULNERABILITY" | "CODE_SMELL" | "SECURITY_HOTSPOT";
type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

/**
 * Common status metrics shared between branches and pull requests
 */
interface StatusMetrics {
  readonly qualityGateStatus: QualityGate;
  readonly bugs?: number;
  readonly vulnerabilities?: number;
  readonly codeSmells?: number;
  readonly reliabilityIssues?: number;
  readonly securityIssues?: number;
  readonly maintainabilityIssues?: number;
  readonly coverage?: number;
  readonly duplicatedLinesDensity?: number;
  readonly reliabilityRating?: string;
  readonly securityRating?: string;
  readonly maintainabilityRating?: string;
  readonly softwareQualityReliabilityRating?: string;
  readonly softwareQualitySecurityRating?: string;
  readonly softwareQualityMaintainabilityRating?: string;
}

/**
 * Sonar branch information
 */
export interface SonarBranch extends Record<string, unknown> {
  readonly name: string;
  readonly isMain: boolean;
  readonly type: "BRANCH" | "PULL_REQUEST";
  readonly status: StatusMetrics;
  readonly analysisDate?: string;
}

/**
 * Sonar pull request information
 */
export interface SonarPullRequest extends Record<string, unknown> {
  readonly key: string;
  readonly title: string;
  readonly branch: string;
  readonly base: string;
  readonly status: StatusMetrics;
  readonly analysisDate?: string;
  readonly url?: string;
}

/**
 * Sonar quality gate status
 */
export interface SonarQualityGate {
  readonly status: QualityGate;
  readonly conditions: SonarQualityGateCondition[];
}

/**
 * Sonar quality gate condition
 */
export interface SonarQualityGateCondition {
  readonly status: "OK" | "WARN" | "ERROR" | "NO_VALUE";
  readonly metricKey: string;
  readonly comparator: "GT" | "LT" | "EQ" | "NE";
  readonly errorThreshold?: string;
  readonly warningThreshold?: string;
  readonly actualValue?: string;
}

/**
 * Sonar measures response
 */
export interface SonarMeasures {
  readonly component: {
    readonly key: string;
    readonly name: string;
    readonly measures: SonarMeasure[];
  };
}

/**
 * Individual Sonar measure
 */
export interface SonarMeasure {
  readonly metric: string;
  readonly value?: string;
  readonly period?: {
    readonly index: number;
    readonly value: string;
    readonly bestValue?: boolean;
  };
}

/**
 * Sonar API branch response
 */
export interface SonarBranchResponse {
  readonly name: string;
  readonly isMain?: boolean;
  readonly analysisDate?: string;
  readonly status?: {
    readonly qualityGateStatus?: string;
  };
}

/**
 * Sonar API pull request response
 */
export interface SonarPullRequestResponse {
  readonly key: string;
  readonly title?: string;
  readonly branch?: string;
  readonly base?: string;
  readonly analysisDate?: string;
  readonly url?: string;
  readonly status?: {
    readonly qualityGateStatus?: string;
  };
}

/**
 * Sonar issue (bug, vulnerability, code smell) details
 */
export interface SonarIssue {
  readonly key: string;
  readonly rule: string;
  readonly severity: Severity;
  readonly component: string;
  readonly project: string;
  readonly line?: number;
  readonly hash?: string;
  readonly textRange?: {
    readonly startLine: number;
    readonly endLine: number;
    readonly startOffset: number;
    readonly endOffset: number;
  };
  readonly flows?: SonarIssueFlow[];
  readonly status: Status;
  readonly message: string;
  readonly effort?: string;
  readonly debt?: string;
  readonly author?: string;
  readonly tags?: string[];
  readonly creationDate: string;
  readonly updateDate: string;
  readonly type: IssueType;
}

/**
 * Sonar issue flow for complex issues
 */
export interface SonarIssueFlow {
  readonly locations: {
    readonly component: string;
    readonly textRange?: {
      readonly startLine: number;
      readonly endLine: number;
      readonly startOffset: number;
      readonly endOffset: number;
    };
    readonly msg: string;
  }[];
}

/**
 * Sonar issues search response
 */
export interface SonarIssuesResponse extends Record<string, unknown> {
  readonly total: number;
  readonly p: number;
  readonly ps: number;
  readonly paging: {
    readonly pageIndex: number;
    readonly pageSize: number;
    readonly total: number;
  };
  readonly effortTotal?: number;
  readonly debtTotal?: number;
  readonly issues: SonarIssue[];
  readonly components: {
    readonly key: string;
    readonly enabled?: boolean;
    readonly qualifier: string;
    readonly name: string;
    readonly longName: string;
    readonly path?: string;
  }[];
  readonly rules: {
    readonly key: string;
    readonly name: string;
    readonly lang?: string;
    readonly status?: string;
    readonly langName?: string;
  }[];
}

/**
 * Sonar security hotspot details
 */
export interface SonarHotspot {
  readonly key: string;
  readonly component: string;
  readonly project: string;
  readonly securityCategory: string;
  readonly vulnerabilityProbability: string;
  readonly status: string;
  readonly resolution?: string;
  readonly line?: number;
  readonly message: string;
  readonly author: string;
  readonly creationDate: string;
  readonly updateDate: string;
  readonly textRange?: {
    readonly startLine: number;
    readonly endLine: number;
    readonly startOffset: number;
    readonly endOffset: number;
  };
}

/**
 * Sonar hotspots search response
 */
export interface SonarHotspotsResponse {
  readonly total: number;
  readonly p: number;
  readonly ps: number;
  readonly paging: {
    readonly pageIndex: number;
    readonly pageSize: number;
    readonly total: number;
  };
  readonly hotspots: SonarHotspot[];
  readonly components: {
    readonly key: string;
    readonly enabled?: boolean;
    readonly qualifier: string;
    readonly name: string;
    readonly longName: string;
    readonly path?: string;
  }[];
}

/**
 * Sonar coverage information for a component
 */
export interface SonarCoverageInfo {
  readonly component: string;
  readonly name: string;
  readonly qualifier: string;
  readonly path?: string;
  readonly language?: string;
  readonly measures?: {
    readonly metric: string;
    readonly value?: string;
    readonly period?: {
      readonly value: string;
    };
  }[];
}

/**
 * Sonar coverage response for components
 */
export interface SonarCoverageResponse {
  readonly paging: {
    readonly pageIndex: number;
    readonly pageSize: number;
    readonly total: number;
  };
  readonly components: SonarCoverageInfo[];
}

/**
 * Detailed line coverage information from /sources/lines endpoint
 */
export interface SonarLineDetails {
  readonly line: number;
  readonly code: string;
  readonly scmRevision?: string;
  readonly scmAuthor?: string;
  readonly scmDate?: string;
  readonly duplicated: boolean;
  readonly isNew: boolean;
  readonly lineHits?: number;
  readonly utLineHits?: number;
  readonly conditions?: number;
  readonly utConditions?: number;
  readonly coveredConditions?: number;
  readonly utCoveredConditions?: number;
}

/**
 * Response from /sources/lines endpoint
 */
export interface SonarSourceLinesResponse {
  readonly sources: SonarLineDetails[];
}

/**
 * Sonar file coverage details with line-by-line information
 */
export interface SonarFileCoverage {
  readonly sources: [number, string][];
}

/**
 * Enhanced file coverage with both source and coverage data
 */
export interface SonarFileCoverageWithData {
  readonly component: string;
  readonly sources: {
    readonly line: number;
    readonly code: string;
    readonly scmRevision?: string;
    readonly scmAuthor?: string;
    readonly scmDate?: string;
    readonly duplicated?: boolean;
    readonly isNew?: boolean;
    readonly lineHits?: number;
    readonly conditions?: number;
    readonly coveredConditions?: number;
  }[];
  readonly fileMeasures?: {
    readonly metric: string;
    readonly value?: string;
    readonly period?: {
      readonly value: string;
    };
  }[];
}

/**
 * Parameters for coverage search
 */
export interface SonarCoverageSearchParams {
  readonly projectKey: string;
  readonly branch?: string;
  readonly pullRequest?: string;
  readonly qualifiers?: string[];
  readonly pageIndex?: number;
  readonly pageSize?: number;
  readonly query?: string;
}

/**
 * Parameters for searching issues
 */
export interface SonarIssueSearchParams {
  readonly projectKey: string;
  readonly branch?: string;
  readonly pullRequest?: string;
  readonly types?: IssueType[];
  readonly severities?: Severity[];
  readonly statuses?: Status[];
  readonly rules?: string[];
  readonly assignees?: string[];
  readonly authors?: string[];
  readonly tags?: string[];
  readonly componentKeys?: string[];
  readonly directories?: string[];
  readonly files?: string[];
  readonly languages?: string[];
  readonly pageIndex?: number;
  readonly pageSize?: number;
  readonly sort?: string;
  readonly asc?: boolean;
  readonly facets?: string[];
  readonly additionalFields?: string[];
  readonly timeZone?: string;
}

/**
 * Repository information for Sonar operations
 */
export interface SonarRepo {
  readonly projectKey: string;
  readonly branch?: string;
  readonly pullRequest?: string;
}

/**
 * Configuration interface for SonarService
 */
interface SonarConfig {
  readonly baseUrl: string;
  readonly token: string;
}

// ============================================================================
// Constants
// ============================================================================

const METRICS = {
  CORE_COVERAGE: [
    "coverage",
    "line_coverage",
    "branch_coverage",
    "lines_to_cover",
    "uncovered_lines",
    "conditions_to_cover",
    "uncovered_conditions",
  ] as const,
  NEW_CODE_COVERAGE: [
    "new_coverage",
    "new_line_coverage",
    "new_branch_coverage",
    "new_lines_to_cover",
    "new_uncovered_lines",
    "new_conditions_to_cover",
    "new_uncovered_conditions",
  ] as const,
  STATUS: [
    // Modern software quality metrics
    "software_quality_reliability_issues",
    "software_quality_security_issues",
    "software_quality_maintainability_issues",
    // Legacy metrics
    "bugs",
    "vulnerabilities",
    "code_smells",
    // Coverage and other metrics
    "coverage",
    "duplicated_lines_density",
    "reliability_rating",
    "security_rating",
    "sqale_rating",
    "software_quality_reliability_rating",
    "software_quality_security_rating",
    "software_quality_maintainability_rating",
  ] as const,
} as const;

const DEFAULTS = {
  PAGE_SIZE: 100,
  PAGE_INDEX: 1,
  QUALIFIER: "FIL",
} as const;

const HTML_ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&amp;": "&",
  "&quot;": '"',
  "&#x27;": "'",
} as const;

const SEVERITY_MAP: Record<string, Severity> = {
  HIGH: "CRITICAL",
  MEDIUM: "MAJOR",
  LOW: "MINOR",
} as const;

const STATUS_MAP: Record<string, Status> = {
  TO_REVIEW: "OPEN",
  REVIEWED: "RESOLVED",
  ACKNOWLEDGED: "CONFIRMED",
} as const;

const HOTSPOT_STATUS_MAP: Record<Status, string> = {
  OPEN: "TO_REVIEW",
  CONFIRMED: "TO_REVIEW",
  REOPENED: "TO_REVIEW",
  RESOLVED: "REVIEWED",
  CLOSED: "REVIEWED",
} as const;

// ============================================================================
// Errors
// ============================================================================

/**
 * Sonar API error with additional context
 */
export class SonarApiError extends Error {
  public readonly status: number;
  public readonly statusText: string;
  public readonly url: string;

  constructor(
    status: number,
    statusText: string,
    url: string,
  ) {
    super(`Sonar API error: ${String(status)} ${statusText} (${url})`);
    this.name = "SonarApiError";
    this.status = status;
    this.statusText = statusText;
    this.url = url;
  }
}

/**
 * Validation error for invalid parameters
 */
export class SonarValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SonarValidationError";
  }
}

// ============================================================================
// Service Class
// ============================================================================

/**
 * Service class for interacting with SonarQube API
 */
export class SonarService extends BaseService {
  private readonly config: SonarConfig;
  // Static cache shared across all SonarService instances within the process.
  // Avoids re-probing /components/show variants on every tool call for the same key.
  private static readonly resolvedKeyCache = new Map<string, string>();

  constructor(token?: string) {
    super();
    this.config = this.initializeConfig(token);
  }

  // ========================================================================
  // Configuration & Validation
  // ========================================================================

  /**
   * Initializes and validates configuration
   */
  private initializeConfig(authToken?: string): SonarConfig {
    const baseUrl = ValidationUtils.validateUrl(
      ConfigManager.getInstance().getSonarUrl(),
      "Sonar",
    );

    ValidationUtils.validateToken(authToken, "Sonar");

    return {
      baseUrl: baseUrl.replace(/\/$/, ""),
      token: authToken ?? "",
    };
  }

  /**
   * Validates repository parameters
   */
  private validateRepo(repo: SonarRepo): void {
    ValidationUtils.validateNonEmpty(repo.projectKey, "Project key");
  }

  /**
   * Validates project key
   */
  private validateProjectKey(projectKey: string): void {
    ValidationUtils.validateNonEmpty(projectKey, "Project key");
  }

  // ========================================================================
  // HTTP Request Handling
  // ========================================================================

  /**
   * Creates HTTP headers for API requests
   */
  private getHeaders(): Record<string, string> {
    if (!this.config.token) {
      throw new SonarValidationError("Cannot create headers: token is empty");
    }
    const credentials = btoa(`${this.config.token}:`);
    return {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/json",
    };
  }

  /**
   * Builds complete API URL with query parameters
   */
  private buildApiUrl(path: string, params?: Record<string, string>): string {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    let url = `${this.config.baseUrl}/api${normalizedPath}`;

    if (params && Object.keys(params).length > 0) {
      const searchParams = new URLSearchParams(params);
      url += `?${searchParams.toString()}`;
    }

    return url;
  }

  /**
   * Makes HTTP request to Sonar API with error handling
   */
  private async makeRequest<T = unknown>(
    method: HttpMethod,
    path: string,
    params?: Record<string, string>,
    body?: unknown,
  ): Promise<T> {
    const url = this.buildApiUrl(path, params);
    const options: RequestInit = {
      method,
      headers: this.getHeaders(),
    };

    if (body && ["POST", "PUT", "PATCH"].includes(method)) {
      options.body = JSON.stringify(body);
    }

    try {
      logger.debug(`Sonar API request: ${method} ${url}`);
      const response = await this.fetchData(url, options);

      if (!response.ok) {
        throw new SonarApiError(response.status, response.statusText, url);
      }

      return await this.parseResponse<T>(response);
    } catch (error) {
      return this.handleRequestError(error, method, path);
    }
  }

  /**
   * Parses HTTP response based on content type
   */
  private async parseResponse<T>(response: Response): Promise<T> {
    const contentType = response.headers.get("content-type");

    if (contentType?.includes("application/json")) {
      return await response.json();
    }

    const body = await response.text();
    const trimmedBody = body.trim();

    if (trimmedBody.startsWith("{") || trimmedBody.startsWith("[")) {
      return JSON.parse(trimmedBody) as T;
    }

    throw new Error(
      `Unexpected Sonar response content-type '${contentType ?? "unknown"}'`,
      {
        cause: body.slice(0, 500),
      },
    );
  }

  /**
   * Handles request errors with proper logging
   */
  private handleRequestError(
    error: unknown,
    method: string,
    path: string,
  ): never {
    if (error instanceof SonarApiError) {
      logger.error("Sonar API error:", {
        status: error.status,
        statusText: error.statusText,
        url: error.url,
      });
      throw error;
    }

    const message = error instanceof Error ? error.message : String(error);
    logger.error("Network error calling Sonar API:", {
      method,
      path,
      message,
      error,
    });

    throw new Error(
      `Network error when calling Sonar API (${method} ${path}): ${message}`,
      { cause: error },
    );
  }

  /**
   * Returns a safe array for partially populated Sonar responses.
   */
  private toArray<T>(value?: readonly T[] | T[] | null): T[] {
    return Array.isArray(value) ? [...value] : [];
  }

  /**
   * Normalizes quality gate payloads when Sonar omits optional fields.
   */
  private normalizeQualityGate(
    projectStatus?: Partial<SonarQualityGate>,
  ): SonarQualityGate {
    return {
      status: projectStatus?.status ?? "NONE",
      conditions: this.toArray(projectStatus?.conditions),
    };
  }

  /**
   * Normalizes measures payloads when Sonar omits the measures collection.
   */
  private normalizeMeasures(
    measures: Partial<SonarMeasures> | undefined,
    fallbackComponentKey: string,
  ): SonarMeasures {
    return {
      component: {
        key: measures?.component?.key ?? fallbackComponentKey,
        name: measures?.component?.name ?? fallbackComponentKey,
        measures: this.toArray(measures?.component?.measures),
      },
    };
  }

  // ========================================================================
  // Public API Methods - Projects
  // ========================================================================

  /**
   * Resolves a project key by trying common variants when the provided key
   * contains a slash (e.g. a Gitlab path like 'my-org/my-app').
   * Tries: as-is, hyphen, colon, underscore, bare name.
   */
  private async resolveProjectKey(projectKey: string): Promise<string> {
    const cached = SonarService.resolvedKeyCache.get(projectKey);
    if (cached) return cached;

    if (!projectKey.includes("/")) {
      SonarService.resolvedKeyCache.set(projectKey, projectKey);
      return projectKey;
    }

    const candidates = [
      projectKey,
      projectKey.replace("/", "-"),
      projectKey.replace("/", ":"),
      projectKey.replace("/", "_"),
      projectKey.split("/").pop()!,
    ];

    let lastError: unknown;
    for (const candidate of candidates) {
      try {
        await this.makeRequest<{ component: SonarProject }>(
          "GET",
          "/components/show",
          { component: candidate },
        );
        SonarService.resolvedKeyCache.set(projectKey, candidate);
        return candidate;
      } catch (err) {
        if (err instanceof SonarApiError && err.status === 404) {
          lastError = err;
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  }

  /**
   * Retrieves project information.
   */
  async getProject(projectKey: string): Promise<SonarProject> {
    this.validateProjectKey(projectKey);
    const resolvedKey = await this.resolveProjectKey(projectKey);

    const response = await this.makeRequest<{ component: SonarProject }>(
      "GET",
      "/components/show",
      { component: resolvedKey },
    );

    return response.component;
  }

  /**
   * Retrieves all projects with pagination
   */
  async getProjectList(): Promise<SonarProject[]> {
    return await this.fetchAllPages(
      "/components/search",
      { qualifiers: "TRK" },
      (response: { components: SonarProject[] }) => response.components,
    );
  }

  /**
   * Searches projects by name or key substring
   */
  async searchProjects(query: string): Promise<SonarProject[]> {
    ValidationUtils.validateNonEmpty(query, "Search query");
    return await this.fetchAllPages(
      "/components/search",
      { qualifiers: "TRK", q: query },
      (response: { components: SonarProject[] }) => response.components,
    );
  }

  // ========================================================================
  // Public API Methods - Branches & Pull Requests
  // ========================================================================

  /**
   * Retrieves branch status information
   */
  async getBranchStatus(repo: SonarRepo): Promise<SonarBranch> {
    this.validateRepo(repo);
    const projectKey = await this.resolveProjectKey(repo.projectKey);

    const branches = await this.fetchBranches(projectKey);
    const branch = this.findBranch(branches, repo.branch);

    const [qualityGate, measures] = await Promise.all([
      this.getQualityGateStatus(projectKey, repo.branch),
      this.getMeasures(projectKey, repo.branch),
    ]);

    return this.buildBranchStatus(branch, qualityGate, measures);
  }

  /**
   * Retrieves pull request status information
   */
  async getPullRequestStatus(repo: SonarRepo): Promise<SonarPullRequest> {
    this.validateRepo(repo);

    if (!repo.pullRequest?.trim()) {
      throw new SonarValidationError("Pull request key is required");
    }

    const projectKey = await this.resolveProjectKey(repo.projectKey);

    const pullRequests = await this.fetchPullRequests(projectKey);
    const pullRequest = this.findPullRequest(pullRequests, repo.pullRequest);

    const [qualityGate, measures] = await Promise.all([
      this.getQualityGateStatus(projectKey, undefined, repo.pullRequest),
      this.getMeasures(projectKey, undefined, repo.pullRequest),
    ]);

    return this.buildPullRequestStatus(pullRequest, qualityGate, measures);
  }

  /**
   * Lists all branches for a project
   */
  async listBranches(projectKey: string): Promise<SonarBranch[]> {
    this.validateProjectKey(projectKey);
    const resolvedKey = await this.resolveProjectKey(projectKey);

    const branches = await this.fetchBranches(resolvedKey);
    return await this.enrichBranches(resolvedKey, branches);
  }

  /**
   * Lists all pull requests for a project
   */
  async listPullRequests(projectKey: string): Promise<SonarPullRequest[]> {
    this.validateProjectKey(projectKey);
    const resolvedKey = await this.resolveProjectKey(projectKey);

    const pullRequests = await this.fetchPullRequests(resolvedKey);
    return await this.enrichPullRequests(resolvedKey, pullRequests);
  }

  /**
   * Lists both branches and pull requests for a project
   */
  async listAll(projectKey: string): Promise<{
    branches: SonarBranch[];
    pullRequests: SonarPullRequest[];
  }> {
    this.validateProjectKey(projectKey);

    const [branches, pullRequests] = await Promise.all([
      this.listBranches(projectKey),
      this.listPullRequests(projectKey),
    ]);

    return { branches, pullRequests };
  }

  // ========================================================================
  // Public API Methods - Quality Gates & Measures
  // ========================================================================

  /**
   * Retrieves quality gate status
   */
  async getQualityGateStatus(
    projectKey: string,
    branch?: string,
    pullRequest?: string,
  ): Promise<SonarQualityGate> {
    const params = this.buildBranchOrPrParams(
      { projectKey },
      branch,
      pullRequest,
    );

    const response = await this.makeRequest<
      { projectStatus?: Partial<SonarQualityGate> }
    >(
      "GET",
      "/qualitygates/project_status",
      params,
    );

    return this.normalizeQualityGate(response.projectStatus);
  }

  /**
   * Retrieves project measures/metrics
   */
  async getMeasures(
    projectKey: string,
    branch?: string,
    pullRequest?: string,
  ): Promise<SonarMeasures> {
    const params: Record<string, string> = {
      component: projectKey,
      metricKeys: METRICS.STATUS.join(","),
    };

    Object.assign(params, this.buildBranchOrPrParams({}, branch, pullRequest));

    const response = await this.makeRequest<Partial<SonarMeasures>>(
      "GET",
      "/measures/component",
      params,
    );

    return this.normalizeMeasures(response, projectKey);
  }

  // ========================================================================
  // Public API Methods - Issues
  // ========================================================================

  /**
   * Search for issues (bugs, vulnerabilities, code smells) in a project
   */
  async searchIssues(
    params: SonarIssueSearchParams,
  ): Promise<SonarIssuesResponse> {
    this.validateRepo({ projectKey: params.projectKey });
    params = {
      ...params,
      projectKey: await this.resolveProjectKey(params.projectKey),
    };

    const searchParams = this.buildIssueSearchParams(params);

    return await this.makeRequest<SonarIssuesResponse>(
      "GET",
      "/issues/search",
      searchParams,
    );
  }

  /**
   * Get bugs for a project/branch/PR
   */
  async getBugs(params: {
    projectKey: string;
    branch?: string;
    pullRequest?: string;
    pageSize?: number;
    pageIndex?: number;
    severities?: Severity[];
    statuses?: Status[];
  }): Promise<SonarIssuesResponse> {
    return await this.searchIssues({ ...params, types: ["BUG"] });
  }

  /**
   * Get vulnerabilities for a project/branch/PR
   */
  async getVulnerabilities(params: {
    projectKey: string;
    branch?: string;
    pullRequest?: string;
    pageSize?: number;
    pageIndex?: number;
    severities?: Severity[];
    statuses?: Status[];
  }): Promise<SonarIssuesResponse> {
    return await this.searchIssues({ ...params, types: ["VULNERABILITY"] });
  }

  /**
   * Get code smells for a project/branch/PR
   */
  async getCodeSmells(params: {
    projectKey: string;
    branch?: string;
    pullRequest?: string;
    pageSize?: number;
    pageIndex?: number;
    severities?: Severity[];
    statuses?: Status[];
  }): Promise<SonarIssuesResponse> {
    return await this.searchIssues({ ...params, types: ["CODE_SMELL"] });
  }

  /**
   * Get security hotspots for a project/branch/PR
   */
  async getSecurityHotspots(params: {
    projectKey: string;
    branch?: string;
    pullRequest?: string;
    pageSize?: number;
    pageIndex?: number;
    severities?: Severity[];
    statuses?: Status[];
  }): Promise<SonarIssuesResponse> {
    this.validateRepo({ projectKey: params.projectKey });
    params = {
      ...params,
      projectKey: await this.resolveProjectKey(params.projectKey),
    };

    try {
      const hotspotsResponse = await this.fetchSecurityHotspots(params);
      return this.transformHotspotsToIssues(hotspotsResponse);
    } catch (error) {
      logger.warn(
        "Security hotspots endpoint failed, returning empty results",
        {
          projectKey: params.projectKey,
          error: error instanceof Error ? error.message : String(error),
        },
      );

      return this.createEmptyIssuesResponse(params);
    }
  }

  // ========================================================================
  // Public API Methods - Coverage
  // ========================================================================

  /**
   * Get coverage details for a project/branch/PR with pagination support
   */
  async getCoverageDetails(params: {
    projectKey: string;
    branch?: string;
    pullRequest?: string;
    qualifiers?: string[];
    pageIndex?: number;
    pageSize?: number;
    includeNewCodeMetrics?: boolean;
  }): Promise<SonarCoverageResponse> {
    params = {
      ...params,
      projectKey: await this.resolveProjectKey(params.projectKey),
    };
    const includeNewCodeMetrics = params.includeNewCodeMetrics ?? false;

    // If pagination params specified, fetch single page
    if (params.pageIndex !== undefined) {
      return await this.fetchCoveragePage(params, includeNewCodeMetrics);
    }

    // Otherwise, fetch all pages
    return await this.fetchAllCoveragePages(params, includeNewCodeMetrics);
  }

  /**
   * Get coverage details for a specific file
   */
  async getFileCoverage(params: {
    projectKey: string;
    filePath: string;
    branch?: string;
    pullRequest?: string;
    from?: number;
    to?: number;
  }): Promise<SonarFileCoverageWithData> {
    const resolvedKey = await this.resolveProjectKey(params.projectKey);
    const fileKey = `${resolvedKey}:${params.filePath}`;

    const sourceResult = await this.fetchFileSource(fileKey, params);
    const fileMeasures = await this.fetchFileMeasures(fileKey, params);

    return {
      component: fileKey,
      sources: this.transformSourceLines(sourceResult.sources),
      fileMeasures,
    };
  }

  // ========================================================================
  // Private Helper Methods - Branch & PR
  // ========================================================================

  /**
   * Fetches branches for a project
   */
  private async fetchBranches(
    projectKey: string,
  ): Promise<SonarBranchResponse[]> {
    const response = await this.makeRequest<
      { branches?: SonarBranchResponse[] }
    >(
      "GET",
      "/project_branches/list",
      { project: projectKey },
    );
    return this.toArray(response.branches);
  }

  /**
   * Fetches pull requests for a project
   */
  private async fetchPullRequests(
    projectKey: string,
  ): Promise<SonarPullRequestResponse[]> {
    const response = await this.makeRequest<{
      pullRequests?: SonarPullRequestResponse[];
    }>("GET", "/project_pull_requests/list", { project: projectKey });
    return this.toArray(response.pullRequests);
  }

  /**
   * Finds a specific branch by name
   */
  private findBranch(
    branches: SonarBranchResponse[],
    branchName?: string,
  ): SonarBranchResponse {
    const branch = branchName
      ? branches.find((b) => b.name === branchName)
      : branches.find((b) => b.isMain);

    if (!branch) {
      throw new Error(`Branch not found: ${branchName ?? "main"}`);
    }

    return branch;
  }

  /**
   * Finds a specific pull request by key
   */
  private findPullRequest(
    pullRequests: SonarPullRequestResponse[],
    prKey: string,
  ): SonarPullRequestResponse {
    const pr = pullRequests.find((p) => p.key === prKey);

    if (!pr) {
      throw new Error(`Pull request not found: ${prKey}`);
    }

    return pr;
  }

  /**
   * Enriches branches with status information
   */
  private async enrichBranches(
    projectKey: string,
    branches: SonarBranchResponse[],
  ): Promise<SonarBranch[]> {
    return await Promise.all(
      branches.map(async (branch) => {
        try {
          return await this.getBranchStatus({
            projectKey,
            branch: branch.name,
          });
        } catch (error) {
          logger.warn(`Failed to get status for branch ${branch.name}`, {
            error,
          });
          throw error;
        }
      }),
    );
  }

  /**
   * Enriches pull requests with status information
   */
  private async enrichPullRequests(
    projectKey: string,
    pullRequests: SonarPullRequestResponse[],
  ): Promise<SonarPullRequest[]> {
    return await Promise.all(
      pullRequests.map(async (pr) => {
        try {
          return await this.getPullRequestStatus({
            projectKey,
            pullRequest: pr.key,
          });
        } catch (error) {
          logger.warn(`Failed to get status for pull request ${pr.key}`, {
            error,
          });
          throw error;
        }
      }),
    );
  }

  // ========================================================================
  // Private Helper Methods - Status Building
  // ========================================================================

  /**
   * Builds a SonarBranch object from API responses
   */
  private buildBranchStatus(
    branch: SonarBranchResponse,
    qualityGate: SonarQualityGate,
    measures: SonarMeasures,
  ): SonarBranch {
    return {
      name: branch.name,
      isMain: branch.isMain ?? false,
      type: "BRANCH",
      status: this.buildStatusMetrics(qualityGate, measures),
      analysisDate: branch.analysisDate,
    };
  }

  /**
   * Builds a SonarPullRequest object from API responses
   */
  private buildPullRequestStatus(
    pullRequest: SonarPullRequestResponse,
    qualityGate: SonarQualityGate,
    measures: SonarMeasures,
  ): SonarPullRequest {
    return {
      key: pullRequest.key,
      title: pullRequest.title ?? "",
      branch: pullRequest.branch ?? "",
      base: pullRequest.base ?? "",
      status: this.buildStatusMetrics(qualityGate, measures),
      analysisDate: pullRequest.analysisDate,
      url: pullRequest.url,
    };
  }

  /**
   * Builds status metrics from quality gate and measures
   */
  private buildStatusMetrics(
    qualityGate: SonarQualityGate,
    measures: SonarMeasures,
  ): StatusMetrics {
    return {
      qualityGateStatus: qualityGate.status,
      // Legacy metrics
      bugs: this.extractNumericMeasure(measures, "bugs"),
      vulnerabilities: this.extractNumericMeasure(measures, "vulnerabilities"),
      codeSmells: this.extractNumericMeasure(measures, "code_smells"),
      // Modern software quality metrics
      reliabilityIssues: this.extractNumericMeasure(
        measures,
        "software_quality_reliability_issues",
      ),
      securityIssues: this.extractNumericMeasure(
        measures,
        "software_quality_security_issues",
      ),
      maintainabilityIssues: this.extractNumericMeasure(
        measures,
        "software_quality_maintainability_issues",
      ),
      // Coverage and other metrics
      coverage: this.extractNumericMeasure(measures, "coverage"),
      duplicatedLinesDensity: this.extractNumericMeasure(
        measures,
        "duplicated_lines_density",
      ),
      // Ratings
      reliabilityRating: this.extractStringMeasure(
        measures,
        "reliability_rating",
      ),
      securityRating: this.extractStringMeasure(measures, "security_rating"),
      maintainabilityRating: this.extractStringMeasure(
        measures,
        "sqale_rating",
      ),
      softwareQualityReliabilityRating: this.extractStringMeasure(
        measures,
        "software_quality_reliability_rating",
      ),
      softwareQualitySecurityRating: this.extractStringMeasure(
        measures,
        "software_quality_security_rating",
      ),
      softwareQualityMaintainabilityRating: this.extractStringMeasure(
        measures,
        "software_quality_maintainability_rating",
      ),
    };
  }

  // ========================================================================
  // Private Helper Methods - Measures
  // ========================================================================

  /**
   * Extracts numeric value from measures response
   */
  private extractNumericMeasure(
    measures: SonarMeasures,
    metricKey: string,
  ): number | undefined {
    const measure = this.toArray(measures.component?.measures).find((m) =>
      m.metric === metricKey
    );
    if (!measure?.value) return undefined;

    const value = Number.parseFloat(measure.value);
    if (Number.isNaN(value)) {
      logger.warn(
        `Invalid numeric value for metric ${metricKey}: ${measure.value}`,
      );
      return undefined;
    }
    return value;
  }

  /**
   * Extracts string value from measures response
   */
  private extractStringMeasure(
    measures: SonarMeasures,
    metricKey: string,
  ): string | undefined {
    const measure = this.toArray(measures.component?.measures).find((m) =>
      m.metric === metricKey
    );
    return measure?.value;
  }

  // ========================================================================
  // Private Helper Methods - Issues
  // ========================================================================

  /**
   * Builds issue search parameters
   */
  private buildIssueSearchParams(
    params: SonarIssueSearchParams,
  ): Record<string, string> {
    const searchParams: Record<string, string> = {
      components: params.projectKey,
      ps: (params.pageSize ?? DEFAULTS.PAGE_SIZE).toString(),
      p: (params.pageIndex ?? DEFAULTS.PAGE_INDEX).toString(),
    };

    // Add branch or pull request
    Object.assign(
      searchParams,
      this.buildBranchOrPrParams({}, params.branch, params.pullRequest),
    );

    // Add array parameters
    this.addArrayParam(searchParams, "types", params.types);
    this.addArrayParam(searchParams, "severities", params.severities);
    this.addArrayParam(searchParams, "statuses", params.statuses);
    this.addArrayParam(searchParams, "rules", params.rules);
    this.addArrayParam(searchParams, "assignees", params.assignees);
    this.addArrayParam(searchParams, "authors", params.authors);
    this.addArrayParam(searchParams, "tags", params.tags);
    this.addArrayParam(searchParams, "components", params.componentKeys);
    this.addArrayParam(searchParams, "directories", params.directories);
    this.addArrayParam(searchParams, "files", params.files);
    this.addArrayParam(searchParams, "languages", params.languages);
    this.addArrayParam(searchParams, "facets", params.facets);
    this.addArrayParam(
      searchParams,
      "additionalFields",
      params.additionalFields,
    );

    // Add string parameters
    this.addStringParam(searchParams, "timeZone", params.timeZone);

    // Handle sort parameters
    if (params.sort) {
      searchParams.s = params.sort;
      if (params.asc !== undefined) {
        searchParams.asc = params.asc.toString();
      }
    }

    return searchParams;
  }

  /**
   * Fetches security hotspots
   */
  private async fetchSecurityHotspots(params: {
    projectKey: string;
    branch?: string;
    pullRequest?: string;
    pageSize?: number;
    pageIndex?: number;
    statuses?: Status[];
  }): Promise<SonarHotspotsResponse> {
    const searchParams: Record<string, string> = {
      project: params.projectKey,
      ps: (params.pageSize ?? DEFAULTS.PAGE_SIZE).toString(),
      p: (params.pageIndex ?? DEFAULTS.PAGE_INDEX).toString(),
    };

    Object.assign(
      searchParams,
      this.buildBranchOrPrParams({}, params.branch, params.pullRequest),
    );

    if (params.statuses?.length) {
      const hotspotStatuses = params.statuses
        .map((status) => HOTSPOT_STATUS_MAP[status])
        .filter((v, i, a) => a.indexOf(v) === i); // unique values
      searchParams.status = hotspotStatuses.join(",");
    }

    return await this.makeRequest<SonarHotspotsResponse>(
      "GET",
      "/hotspots/search",
      searchParams,
    );
  }

  /**
   * Transforms hotspots response to issues format
   */
  private transformHotspotsToIssues(
    response: SonarHotspotsResponse,
  ): SonarIssuesResponse {
    return {
      total: response.total,
      p: response.p,
      ps: response.ps,
      paging: response.paging,
      issues: response.hotspots.map((hotspot) => ({
        key: hotspot.key,
        rule: hotspot.securityCategory,
        severity: this.mapVulnerabilityToSeverity(
          hotspot.vulnerabilityProbability,
        ),
        component: hotspot.component,
        project: hotspot.project,
        line: hotspot.line,
        textRange: hotspot.textRange,
        status: this.mapHotspotToIssueStatus(hotspot.status),
        message: hotspot.message,
        author: hotspot.author,
        creationDate: hotspot.creationDate,
        updateDate: hotspot.updateDate,
        type: "SECURITY_HOTSPOT",
      })),
      components: response.components,
      rules: [],
    };
  }

  /**
   * Creates an empty issues response
   */
  private createEmptyIssuesResponse(params: {
    pageSize?: number;
    pageIndex?: number;
  }): SonarIssuesResponse {
    const pageSize = params.pageSize ?? DEFAULTS.PAGE_SIZE;
    const pageIndex = params.pageIndex ?? DEFAULTS.PAGE_INDEX;

    return {
      total: 0,
      p: pageIndex,
      ps: pageSize,
      paging: { pageIndex, pageSize, total: 0 },
      issues: [],
      components: [],
      rules: [],
    };
  }

  // ========================================================================
  // Private Helper Methods - Coverage
  // ========================================================================

  /**
   * Fetches all coverage pages
   */
  private async fetchAllCoveragePages(
    params: {
      projectKey: string;
      branch?: string;
      pullRequest?: string;
      qualifiers?: string[];
      pageSize?: number;
    },
    includeNewCodeMetrics: boolean,
  ): Promise<SonarCoverageResponse> {
    const allComponents: SonarCoverageInfo[] = [];
    let pageIndex = 1;
    let totalPages = 1;

    while (pageIndex <= totalPages) {
      const pageResult = await this.fetchCoveragePage(
        {
          ...params,
          pageIndex,
          pageSize: params.pageSize ?? DEFAULTS.PAGE_SIZE,
        },
        includeNewCodeMetrics,
      );

      allComponents.push(...pageResult.components);

      if (pageIndex === 1) {
        totalPages = Math.ceil(
          pageResult.paging.total / pageResult.paging.pageSize,
        );

        logger.debug("Fetching coverage with pagination", {
          projectKey: params.projectKey,
          totalComponents: pageResult.paging.total,
          totalPages,
          pageSize: pageResult.paging.pageSize,
        });
      }

      pageIndex++;
    }

    return {
      paging: {
        pageIndex: 1,
        pageSize: allComponents.length,
        total: allComponents.length,
      },
      components: allComponents,
    };
  }

  /**
   * Fetches a single page of coverage details
   */
  private async fetchCoveragePage(
    params: {
      projectKey: string;
      branch?: string;
      pullRequest?: string;
      qualifiers?: string[];
      pageIndex?: number;
      pageSize?: number;
    },
    includeNewCodeMetrics: boolean,
  ): Promise<SonarCoverageResponse> {
    const apiParams = this.buildCoverageApiParams(
      params,
      includeNewCodeMetrics,
    );

    logger.debug("Fetching coverage page", {
      projectKey: params.projectKey,
      pageIndex: params.pageIndex,
    });

    try {
      const response = await this.makeRequest<{
        paging: { pageIndex: number; pageSize: number; total: number };
        components: {
          key: string;
          name: string;
          qualifier: string;
          path?: string;
          language?: string;
          measures?: { metric: string; value?: string }[];
        }[];
      }>("GET", "/measures/component_tree", apiParams);

      return this.transformCoverageResponse(response);
    } catch (error) {
      if (error instanceof SonarApiError && error.status === 400) {
        return await this.retryWithBasicCoverage(params);
      }
      throw error;
    }
  }

  /**
   * Retries coverage request with basic metrics only
   */
  private async retryWithBasicCoverage(params: {
    projectKey: string;
    branch?: string;
    pullRequest?: string;
    qualifiers?: string[];
    pageIndex?: number;
    pageSize?: number;
  }): Promise<SonarCoverageResponse> {
    logger.warn("Retrying with core metrics only", {
      projectKey: params.projectKey,
    });

    const fallbackParams = this.buildCoverageApiParams(params, false, false);
    const response = await this.makeRequest<{
      paging: { pageIndex: number; pageSize: number; total: number };
      components: {
        key: string;
        name: string;
        qualifier: string;
        path?: string;
        language?: string;
        measures?: { metric: string; value?: string }[];
      }[];
    }>("GET", "/measures/component_tree", fallbackParams);

    return this.transformCoverageResponse(response, [...METRICS.CORE_COVERAGE]);
  }

  /**
   * Builds coverage API parameters
   */
  private buildCoverageApiParams(
    params: {
      projectKey: string;
      branch?: string;
      pullRequest?: string;
      qualifiers?: string[];
      pageIndex?: number;
      pageSize?: number;
    },
    includeNewCodeMetrics: boolean,
    includeSort = true,
  ): Record<string, string> {
    const metricKeys = includeNewCodeMetrics
      ? [...METRICS.CORE_COVERAGE, ...METRICS.NEW_CODE_COVERAGE]
      : [...METRICS.CORE_COVERAGE];

    const apiParams: Record<string, string> = {
      component: params.projectKey,
      metricKeys: metricKeys.join(","),
      additionalFields: "metrics",
      qualifiers: params.qualifiers?.join(",") ?? DEFAULTS.QUALIFIER,
    };

    Object.assign(
      apiParams,
      this.buildBranchOrPrParams({}, params.branch, params.pullRequest),
    );

    this.addPaginationParams(apiParams, params.pageIndex, params.pageSize);

    if (includeSort) {
      apiParams.metricSort = "coverage";
      apiParams.s = "metric";
      apiParams.asc = "false";
    }

    return apiParams;
  }

  /**
   * Transforms coverage API response
   */
  private transformCoverageResponse(
    response: {
      paging?: { pageIndex?: number; pageSize?: number; total?: number };
      components?: {
        key: string;
        name: string;
        qualifier: string;
        path?: string;
        language?: string;
        measures?: {
          metric: string;
          value?: string;
          period?: { value: string };
        }[];
      }[];
    },
    coreMetrics?: readonly string[],
  ): SonarCoverageResponse {
    let components = this.toArray(response.components);

    if (coreMetrics) {
      components = components.filter((component) =>
        component.measures?.some(
          (m) =>
            coreMetrics.includes(m.metric) &&
            (m.value !== undefined || m.period?.value !== undefined),
        )
      );
    }

    return {
      paging: {
        pageIndex: response.paging?.pageIndex ?? 1,
        pageSize: response.paging?.pageSize ?? components.length,
        total: response.paging?.total ?? components.length,
      },
      components: components.map((c) => ({
        component: c.key,
        name: c.name,
        qualifier: c.qualifier,
        path: c.path,
        language: c.language,
        measures: c.measures,
      })),
    };
  }

  /**
   * Fetches file source code
   */
  private async fetchFileSource(
    fileKey: string,
    params: {
      branch?: string;
      pullRequest?: string;
      from?: number;
      to?: number;
    },
  ): Promise<SonarSourceLinesResponse> {
    const sourceParams = this.buildFileSourceParams(fileKey, params);

    logger.debug("Fetching file source", { fileKey, sourceParams });

    try {
      return await this.makeRequest<SonarSourceLinesResponse>(
        "GET",
        "/sources/lines",
        sourceParams,
      );
    } catch (error) {
      if (error instanceof SonarApiError && error.status === 404) {
        throw new SonarValidationError(
          `File '${fileKey.split(":")[1]}' not found in project '${
            fileKey.split(":")[0]
          }'`,
        );
      }

      return await this.fetchBasicFileSource(sourceParams);
    }
  }

  /**
   * Fetches basic file source as fallback
   */
  private async fetchBasicFileSource(
    params: Record<string, string>,
  ): Promise<SonarSourceLinesResponse> {
    logger.warn("Falling back to basic source");

    const basicResult = await this.makeRequest<SonarFileCoverage>(
      "GET",
      "/sources/show",
      params,
    );

    return {
      sources: this.toArray(basicResult.sources).map(([lineNumber, code]) => ({
        line: lineNumber,
        code,
        duplicated: false,
        isNew: false,
      })),
    };
  }

  /**
   * Builds file source parameters
   */
  private buildFileSourceParams(
    fileKey: string,
    params: {
      branch?: string;
      pullRequest?: string;
      from?: number;
      to?: number;
    },
  ): Record<string, string> {
    const sourceParams: Record<string, string> = { key: fileKey };

    Object.assign(
      sourceParams,
      this.buildBranchOrPrParams({}, params.branch, params.pullRequest),
    );

    if (params.from !== undefined) {
      sourceParams.from = params.from.toString();
    }
    if (params.to !== undefined) {
      sourceParams.to = params.to.toString();
    }

    return sourceParams;
  }

  /**
   * Fetches file coverage measures
   */
  private async fetchFileMeasures(
    fileKey: string,
    params: { branch?: string; pullRequest?: string },
  ): Promise<
    { metric: string; value?: string; period?: { value: string } }[] | undefined
  > {
    const coverageParams: Record<string, string> = {
      component: fileKey,
      metricKeys: METRICS.CORE_COVERAGE.join(","),
      additionalFields: "metrics",
    };

    Object.assign(
      coverageParams,
      this.buildBranchOrPrParams({}, params.branch, params.pullRequest),
    );

    logger.debug("Fetching file coverage metrics", { fileKey });

    try {
      const result = await this.makeRequest<{ component: SonarCoverageInfo }>(
        "GET",
        "/measures/component",
        coverageParams,
      );
      return result.component.measures;
    } catch (error) {
      logger.warn("Could not fetch coverage metrics", {
        fileKey,
        error: error instanceof Error ? error.message : String(error),
      });
      return undefined;
    }
  }

  /**
   * Transforms source lines to coverage format
   */
  private transformSourceLines(
    sources: SonarLineDetails[],
  ): {
    line: number;
    code: string;
    scmRevision?: string;
    scmAuthor?: string;
    scmDate?: string;
    duplicated?: boolean;
    isNew?: boolean;
    lineHits?: number;
    conditions?: number;
    coveredConditions?: number;
  }[] {
    return sources.map((source) => ({
      line: source.line,
      code: this.stripHtmlTags(source.code),
      scmRevision: source.scmRevision,
      scmAuthor: source.scmAuthor,
      scmDate: source.scmDate,
      duplicated: source.duplicated,
      isNew: source.isNew,
      lineHits: source.lineHits ?? source.utLineHits,
      conditions: source.conditions ?? source.utConditions,
      coveredConditions: source.coveredConditions ?? source.utCoveredConditions,
    }));
  }

  // ========================================================================
  // Private Helper Methods - Utilities
  // ========================================================================

  /**
   * Builds branch or pull request parameters
   */
  private buildBranchOrPrParams(
    base: Record<string, string>,
    branch?: string,
    pullRequest?: string,
  ): Record<string, string> {
    const params = { ...base };

    if (pullRequest) {
      params.pullRequest = pullRequest;
    } else if (branch) {
      params.branch = branch;
    }

    return params;
  }

  /**
   * Adds array parameter to search params if not empty
   */
  private addArrayParam(
    params: Record<string, string>,
    key: string,
    value?: unknown[],
  ): void {
    if (value?.length) {
      params[key] = value.join(",");
    }
  }

  /**
   * Adds string parameter to search params if not empty
   */
  private addStringParam(
    params: Record<string, string>,
    key: string,
    value?: string,
  ): void {
    if (value) {
      params[key] = value;
    }
  }

  /**
   * Adds pagination parameters
   */
  private addPaginationParams(
    params: Record<string, string>,
    pageIndex?: number,
    pageSize?: number,
  ): void {
    if (pageIndex !== undefined) {
      params.p = pageIndex.toString();
    }
    if (pageSize !== undefined) {
      params.ps = pageSize.toString();
    }
  }

  /**
   * Fetches all pages of data
   */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  private async fetchAllPages<T, R>(
    path: string,
    baseParams: Record<string, string>,
    extractor: (response: T) => R[],
  ): Promise<R[]> {
    const items: R[] = [];
    let pageIndex = 1;
    let total = 0;

    do {
      const response = await this.makeRequest<
        T & { paging: { total: number; pageIndex: number; pageSize: number } }
      >("GET", path, {
        ...baseParams,
        p: pageIndex.toString(),
        ps: DEFAULTS.PAGE_SIZE.toString(),
      });

      items.push(...extractor(response));
      total = response.paging.total;
      pageIndex++;
    } while (items.length < total);

    return items;
  }

  /**
   * Strips HTML tags from syntax-highlighted code
   */
  private stripHtmlTags(html: string): string {
    let result = html.replaceAll(/<[^>]*>/g, "");

    for (const [entity, char] of Object.entries(HTML_ENTITIES)) {
      result = result.replaceAll(entity, char);
    }

    return result;
  }

  /**
   * Maps vulnerability probability to severity
   */
  private mapVulnerabilityToSeverity(probability: string): Severity {
    return SEVERITY_MAP[probability.toUpperCase()] ?? "MINOR";
  }

  /**
   * Maps hotspot status to issue status
   */
  private mapHotspotToIssueStatus(status: string): Status {
    return STATUS_MAP[status.toUpperCase()] ?? "OPEN";
  }
}
