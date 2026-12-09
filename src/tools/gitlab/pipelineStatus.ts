import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

const PipelineStatusSchema = z.object({
  project: z.string().describe(
    "Project path with namespace (e.g. 'my-org/my-app') or numeric project ID",
  ),
  ref: z.string().optional().describe(
    "Filter pipelines by branch or tag name (ignored when pipeline_id or merge_request_iid is provided)",
  ),
  status: z.enum([
    "created",
    "waiting_for_resource",
    "preparing",
    "pending",
    "running",
    "success",
    "failed",
    "canceled",
    "skipped",
    "manual",
    "scheduled",
  ]).optional().describe("Filter pipelines by status"),
  merge_request_iid: z.number().int().min(1).optional().describe(
    "Fetch pipelines associated with this merge request IID",
  ),
  pipeline_id: z.number().int().min(1).optional().describe(
    "Fetch a specific pipeline by ID",
  ),
  per_page: z.number().int().min(1).max(100).optional().default(5).describe(
    "Maximum number of recent pipelines to return (default 5)",
  ),
  include_failed_jobs: z.boolean().optional().default(true).describe(
    "Include failed jobs when the target or latest pipeline has failed (default true)",
  ),
});

export const getGitlabPipelineStatusTool = createGitlabTool({
  name: "getGitlabPipelineStatus",
  description:
    "Get CI/CD pipeline status for a GitLab project, branch, merge request, or specific pipeline ID, including failed job summaries when applicable.",
  parameters: PipelineStatusSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return await service.getPipelineStatus(args);
  },
});
