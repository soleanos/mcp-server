import { z } from "zod";
import { createGithubTool } from "./githubTool.ts";

const WorkflowRunsSchema = z.object({
  owner: z.string().describe("GitHub repository owner or organization"),
  repo: z.string().describe("GitHub repository name"),
  branch: z.string().optional().describe("Filter runs by branch name"),
  status: z.enum([
    "completed",
    "action_required",
    "cancelled",
    "failure",
    "neutral",
    "skipped",
    "stale",
    "success",
    "timed_out",
    "in_progress",
    "queued",
    "requested",
    "waiting",
    "pending",
  ]).optional().describe("Filter workflow runs by status/conclusion"),
  per_page: z.number().int().min(1).max(100).optional().default(5).describe(
    "Maximum number of workflow runs to return (default: 5)",
  ),
  include_failed_jobs: z.boolean().optional().default(true).describe(
    "Include failed jobs when the latest workflow run failed (default: true)",
  ),
});

export const getGithubWorkflowRunsTool = createGithubTool({
  name: "getGithubWorkflowRuns",
  description:
    "Get recent GitHub Actions workflow runs for a repository (and failed job summaries if the latest run failed).",
  parameters: WorkflowRunsSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return await service.getWorkflowRuns(args);
  },
});
