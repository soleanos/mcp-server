import { z } from "zod";
import { createGithubTool } from "./githubTool.ts";

const ListGithubPrsSchema = z.object({
  owner: z.string().describe("GitHub repository owner or organization"),
  repo: z.string().describe("GitHub repository name"),
  state: z.enum(["open", "closed", "all"]).optional().default("open").describe(
    "Filter pull requests by state (default: open)",
  ),
  head: z.string().optional().describe(
    "Filter by head user/org and branch (e.g. 'user:branch')",
  ),
  base: z.string().optional().describe("Filter by base branch name"),
  sort: z.enum(["created", "updated", "popularity", "long-running"]).optional()
    .describe("Sort field"),
  direction: z.enum(["asc", "desc"]).optional().describe("Sort direction"),
  per_page: z.number().int().min(1).max(100).optional().describe(
    "Number of results per page (1-100)",
  ),
  page: z.number().int().min(1).optional().describe("Page number"),
});

export const listGithubPullRequestsTool = createGithubTool({
  name: "listGithubPullRequests",
  description:
    "List pull requests for a GitHub repository with optional filters for state, head/base branches, sorting, and pagination.",
  parameters: ListGithubPrsSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return { pullRequests: await service.listPullRequests(args) };
  },
});
