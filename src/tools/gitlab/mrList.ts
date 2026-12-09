import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

const ListMergeRequestsSchema = z.object({
  project: z.string().describe(
    "Project path with namespace (e.g. 'my-org/my-app') or numeric project ID",
  ),
  state: z.enum(["opened", "closed", "merged", "all"]).optional().default(
    "opened",
  ).describe("Filter merge requests by state (default: opened)"),
  author_username: z.string().optional().describe(
    "Filter by author username",
  ),
  assignee_username: z.string().optional().describe(
    "Filter by assignee username",
  ),
  labels: z.string().optional().describe(
    "Comma-separated list of label names",
  ),
  search: z.string().optional().describe(
    "Search merge requests against title and description",
  ),
  source_branch: z.string().optional().describe("Filter by source branch"),
  target_branch: z.string().optional().describe("Filter by target branch"),
  order_by: z.enum(["created_at", "updated_at", "title"]).optional().describe(
    "Order results by field",
  ),
  sort: z.enum(["asc", "desc"]).optional().describe(
    "Sort direction (asc or desc)",
  ),
  per_page: z.number().int().min(1).max(100).optional().describe(
    "Number of results per page (1-100, default 20)",
  ),
  page: z.number().int().min(1).optional().describe(
    "Page number for pagination (default 1)",
  ),
});

export const listGitlabMergeRequestsTool = createGitlabTool({
  name: "listGitlabMergeRequests",
  description:
    "List merge requests for a GitLab project with optional filtering by state, author, assignee, labels, branch, or search query.",
  parameters: ListMergeRequestsSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return { mergeRequests: await service.listMergeRequests(args) };
  },
});
