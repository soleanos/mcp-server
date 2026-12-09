import { z } from "zod";
import { createGenericTool, getAuthenticatedUser } from "../genericTool.ts";
import type { GenericToolDefinition, ToolResult } from "../genericTool.ts";
import { SonarService } from "../../services/sonarService.ts";

// Reusable schema for identifying a Sonar project
export const sonarProjectSchema = z.object({
  projectKey: z.string().describe("SonarQube project key"),
});

// Schema for branch operations
export const sonarBranchSchema = z.object({
  projectKey: z.string().describe("SonarQube project key"),
  branch: z.string().describe("Branch name"),
});

// Schema for pull request operations
export const sonarPullRequestSchema = z.object({
  projectKey: z.string().describe("SonarQube project key"),
  pullRequest: z.string().describe("Pull request key"),
});

// Schema for issue search operations
export const sonarIssueSearchSchema = z.object({
  projectKey: z.string().describe("SonarQube project key"),
  branch: z.string().optional().describe("Branch name (optional)"),
  pullRequest: z.string().optional().describe("Pull request key (optional)"),
  pageSize: z.number().optional().default(50).describe(
    "Number of issues to return (default: 50, max: 500)",
  ),
  pageIndex: z.number().optional().default(1).describe(
    "Page number (default: 1)",
  ),
  severities: z.array(z.enum(["INFO", "MINOR", "MAJOR", "CRITICAL", "BLOCKER"]))
    .optional().describe("Filter by severities"),
  statuses: z.array(
    z.enum(["OPEN", "CONFIRMED", "REOPENED", "RESOLVED", "CLOSED"]),
  ).optional().describe("Filter by statuses"),
});

export function createSonarTool<
  T extends z.ZodType = typeof sonarProjectSchema,
>(
  options: {
    name: string;
    description: string;
    parameters?: T;
    readOnlyHint?: boolean;
    execute: (
      service: SonarService,
      args: z.infer<T>,
    ) => ToolResult;
  },
): GenericToolDefinition<T> {
  return createGenericTool({
    name: options.name,
    description: options.description,
    parameters: (options.parameters ?? sonarProjectSchema) as T,
    readOnlyHint: options.readOnlyHint ?? true, // Most Sonar operations are read-only
    execute: async (args, context) => {
      const token = getAuthenticatedUser(context.authInfo).sonar_token;

      if (!token) {
        throw new Error(
          "Sonar token is required but not provided in session",
        );
      }

      const service = new SonarService(token);

      return await options.execute(service, args);
    },
  });
}
