import { z } from "zod";
import { createSonarTool } from "./sonarTool.ts";
import type { SonarService } from "../../services/sonarService.ts";

// Schema for coverage operations
const sonarCoverageSchema = z.object({
  projectKey: z.string().describe(
    "SonarQube project key or Gitlab path (e.g. 'my-org/my-app'). Slash variants are auto-resolved.",
  ),
  branch: z.string().optional().describe("branch"),
  pullRequest: z.string().optional().describe("pullRequest"),
  filePath: z.string().optional().describe("filePath"),
  pageSize: z.number().optional().default(100).describe("pageSize"),
  pageIndex: z.number().optional().default(1).describe("pageIndex"),
  qualifiers: z.array(z.enum(["FIL", "DIR"])).optional().describe("qualifiers"),
  includeNewCodeMetrics: z.boolean().optional().default(true).describe(
    "includeNewCodeMetrics",
  ),
  includeLineDetails: z.boolean().optional().default(true).describe(
    "includeLineDetails",
  ),
  maxCodeLength: z.number().optional().default(200).describe("maxCodeLength"),
});

interface CoverageParams {
  projectKey: string;
  branch?: string;
  pullRequest?: string;
  pageSize?: number;
  pageIndex?: number;
  qualifiers?: string[];
}

/**
 * Calculate coverage statistics from line-by-line data
 */
function calculateCoverageStats(
  sources: {
    lineHits?: number;
    conditions?: number;
    coveredConditions?: number;
    duplicated?: boolean;
    isNew?: boolean;
  }[],
) {
  return {
    totalLines: sources.length,
    executableLines: sources.filter((s) => s.lineHits !== undefined).length,
    coveredLines:
      sources.filter((s) => s.lineHits !== undefined && s.lineHits > 0).length,
    uncoveredLines:
      sources.filter((s) => s.lineHits !== undefined && s.lineHits === 0)
        .length,
    totalConditions: sources.reduce((sum, s) => sum + (s.conditions ?? 0), 0),
    coveredConditions: sources.reduce(
      (sum, s) => sum + (s.coveredConditions ?? 0),
      0,
    ),
    duplicatedLines: sources.filter((s) => s.duplicated).length,
    newLines: sources.filter((s) => s.isNew).length,
  };
}

/**
 * Calculate coverage percentage
 */
function calculatePercentage(covered: number, total: number): number | null {
  return total > 0 ? Math.round((covered / total) * 10000) / 100 : null;
}

/**
 * Format line details for coverage display
 */
function formatLineDetails(
  sources: {
    line: number;
    code: string;
    lineHits?: number;
    conditions?: number;
    coveredConditions?: number;
    scmAuthor?: string;
    scmDate?: string;
    scmRevision?: string;
    duplicated?: boolean;
    isNew?: boolean;
  }[],
  maxCodeLength: number,
) {
  return sources.map((source) => ({
    line: source.line,
    code: source.code.substring(0, maxCodeLength) +
      (source.code.length > maxCodeLength ? "..." : ""),
    coverage: {
      hits: source.lineHits,
      conditions: source.conditions,
      coveredConditions: source.coveredConditions,
      isCovered: source.lineHits === undefined ? null : source.lineHits > 0,
      hasConditions: (source.conditions ?? 0) > 0,
    },
    scm: {
      author: source.scmAuthor,
      date: source.scmDate,
      revision: source.scmRevision?.substring(0, 8),
    },
    flags: {
      duplicated: source.duplicated,
      isNew: source.isNew,
    },
  }));
}

/**
 * Get coverage for a specific file
 */
async function getFileCoverageResult(
  service: SonarService,
  params: CoverageParams,
  filePath: string,
  includeLineDetails: boolean,
  maxCodeLength: number,
): Promise<Record<string, unknown>> {
  if (!filePath.trim()) {
    throw new Error("File path cannot be empty");
  }

  const fileCoverage = await service.getFileCoverage({
    projectKey: params.projectKey,
    filePath,
    branch: params.branch,
    pullRequest: params.pullRequest,
  });

  const coverageStats = calculateCoverageStats(fileCoverage.sources);
  const lineCoverage = calculatePercentage(
    coverageStats.coveredLines,
    coverageStats.executableLines,
  );
  const branchCoverage = calculatePercentage(
    coverageStats.coveredConditions,
    coverageStats.totalConditions,
  );

  const result: Record<string, unknown> = {
    type: "file_coverage",
    project: params.projectKey,
    branch: params.branch,
    pullRequest: params.pullRequest,
    file: filePath,
    summary: {
      ...coverageStats,
      lineCoveragePercent: lineCoverage,
      branchCoveragePercent: branchCoverage,
    },
    fileMeasures: fileCoverage.fileMeasures,
  };

  if (includeLineDetails) {
    result.lineDetails = formatLineDetails(
      fileCoverage.sources,
      maxCodeLength,
    );
  }

  return result;
}

/**
 * Extract measure value from component measures
 */
function extractValue(
  measures: { metric: string; value?: string }[],
  metricKey: string,
): number | undefined {
  const measure = measures.find((m) => m.metric === metricKey);
  if (!measure?.value) return undefined;

  const value = Number.parseFloat(measure.value);
  if (Number.isNaN(value)) {
    console.warn(
      `Invalid numeric value for metric ${metricKey}: ${measure.value}`,
    );
    return undefined;
  }
  return value;
}

/**
 * Extract measure percentage
 */
function extractPercentage(
  measures: { metric: string; value?: string }[],
  metricKey: string,
): number | null {
  const measure = measures.find((m) => m.metric === metricKey);
  if (!measure?.value) return null;
  const value = Number.parseFloat(measure.value);
  return Number.isNaN(value) ? null : Math.round(value * 100) / 100;
}

/**
 * Extract new code metric value using new_* metric keys.
 * SonarQube returns new code values in measure.period.value field.
 */
function extractNewCodeValue(
  measures: { metric: string; value?: string; period?: { value: string } }[],
  baseMetricKey: string,
): number | undefined {
  const newMetricKey = baseMetricKey.startsWith("new_")
    ? baseMetricKey
    : `new_${baseMetricKey}`;
  const measure = measures.find((m) => m.metric === newMetricKey);
  // New code metrics use period.value, not value
  const rawValue = measure?.period?.value;
  if (!rawValue) return undefined;

  const value = Number.parseFloat(rawValue);
  if (Number.isNaN(value)) {
    console.warn(
      `Invalid numeric value for metric ${newMetricKey}: ${rawValue}`,
    );
    return undefined;
  }
  return value;
}

/**
 * Extract new code percentage using new_* metric keys
 */
function extractNewCodePercentage(
  measures: { metric: string; value?: string; period?: { value: string } }[],
  baseMetricKey: string,
): number | undefined {
  const newMetricKey = baseMetricKey.startsWith("new_")
    ? baseMetricKey
    : `new_${baseMetricKey}`;
  const measure = measures.find((m) => m.metric === newMetricKey);
  // New code metrics use period.value, not value
  const rawValue = measure?.period?.value;
  if (!rawValue) return undefined;

  const value = Number.parseFloat(rawValue);
  return Number.isNaN(value) ? undefined : Math.round(value * 100) / 100;
}

/**
 * Format component coverage data
 */
function formatComponentCoverage(
  component: {
    component: string;
    name: string;
    qualifier: string;
    path?: string;
    language?: string;
    measures?: { metric: string; value?: string; period?: { value: string } }[];
  },
  includeNewCodeMetrics: boolean,
) {
  const measures = component.measures ?? [];

  const result = {
    component: component.component,
    name: component.name,
    qualifier: component.qualifier,
    path: component.path,
    language: component.language,
    coverage: {
      overall: extractPercentage(measures, "coverage"),
      lineCoverage: extractPercentage(measures, "line_coverage"),
      branchCoverage: extractPercentage(measures, "branch_coverage"),
      linesToCover: extractValue(measures, "lines_to_cover"),
      uncoveredLines: extractValue(measures, "uncovered_lines"),
      conditionsToCover: extractValue(measures, "conditions_to_cover"),
      uncoveredConditions: extractValue(measures, "uncovered_conditions"),
      newCode: undefined as {
        coverage: number | undefined;
        lineCoverage: number | undefined;
        branchCoverage: number | undefined;
        linesToCover: number | undefined;
        uncoveredLines: number | undefined;
        conditionsToCover: number | undefined;
        uncoveredConditions: number | undefined;
      } | undefined,
    },
  };

  if (includeNewCodeMetrics) {
    // Note: new code metrics use explicit new_* metric keys (new_coverage, new_line_coverage, etc.)
    // These are only available when a new code period is configured
    result.coverage.newCode = {
      coverage: extractNewCodePercentage(measures, "coverage"),
      lineCoverage: extractNewCodePercentage(measures, "line_coverage"),
      branchCoverage: extractNewCodePercentage(measures, "branch_coverage"),
      linesToCover: extractNewCodeValue(measures, "lines_to_cover"),
      uncoveredLines: extractNewCodeValue(measures, "uncovered_lines"),
      conditionsToCover: extractNewCodeValue(measures, "conditions_to_cover"),
      uncoveredConditions: extractNewCodeValue(
        measures,
        "uncovered_conditions",
      ),
    };
  }

  return result;
}

/**
 * Get coverage for the entire project/branch/PR
 */
async function getProjectCoverageResult(
  service: SonarService,
  params: CoverageParams,
  includeNewCodeMetrics: boolean,
) {
  const coverageDetails = await service.getCoverageDetails({
    ...params,
    qualifiers: params.qualifiers ?? ["FIL"],
    includeNewCodeMetrics,
  });

  return {
    type: "project_coverage",
    project: params.projectKey,
    branch: params.branch,
    pullRequest: params.pullRequest,
    summary: {
      totalComponents: coverageDetails.paging.total,
      pageInfo: {
        pageIndex: coverageDetails.paging.pageIndex,
        pageSize: coverageDetails.paging.pageSize,
        total: coverageDetails.paging.total,
        hasMorePages: coverageDetails.paging.pageIndex *
            coverageDetails.paging.pageSize <
          coverageDetails.paging.total,
      },
    },
    components: coverageDetails.components.map((component) =>
      formatComponentCoverage(component, includeNewCodeMetrics)
    ),
  };
}

/**
 * Handle coverage retrieval errors
 */
function handleCoverageError(
  error: unknown,
  projectKey: string,
  filePath?: string,
  params?: CoverageParams,
): never {
  const errorMessage = error instanceof Error
    ? error.message
    : JSON.stringify(error);

  if (errorMessage.includes("404")) {
    throw new Error(
      `Project '${projectKey}' not found or insufficient permissions${
        filePath ? ` for file '${filePath}'` : ""
      }`,
    );
  } else if (errorMessage.includes("403")) {
    throw new Error(
      `Access denied. You may need 'Browse' permission on project '${projectKey}'`,
    );
  } else if (errorMessage.includes("Component not found")) {
    const branchInfo = params?.branch ? ` on branch '${params.branch}'` : "";
    const prInfo = params?.pullRequest
      ? ` in pull request '${params.pullRequest}'`
      : "";
    throw new Error(
      `File '${
        filePath ?? "unknown"
      }' not found in project '${projectKey}'${branchInfo}${prInfo}`,
    );
  }

  throw error;
}

export const sonarCoverageTool = createSonarTool({
  name: "sonarCoverage",
  description: "Return coverage details.",
  parameters: sonarCoverageSchema,
  execute: async (service, args) => {
    const {
      filePath,
      includeNewCodeMetrics,
      includeLineDetails,
      maxCodeLength,
      ...params
    } = args;

    try {
      if (filePath) {
        return await getFileCoverageResult(
          service,
          params,
          filePath,
          includeLineDetails,
          maxCodeLength,
        );
      } else {
        return await getProjectCoverageResult(
          service,
          params,
          includeNewCodeMetrics,
        );
      }
    } catch (error) {
      handleCoverageError(error, params.projectKey, filePath, params);
    }
  },
});
