import { z } from "zod";
import { createGithubTool } from "./githubTool.ts";

const ListGithubIssuesSchema = z.object({
  owner: z.string().describe("GitHub repository owner or organization"),
  repo: z.string().describe("GitHub repository name"),
  state: z.enum(["open", "closed", "all"]).optional().default("open").describe(
    "Filter issues by state (default: open)",
  ),
  labels: z.string().optional().describe("Comma-separated list of label names"),
  assignee: z.string().optional().describe(
    "Filter by assignee username ('none' or '*')",
  ),
  creator: z.string().optional().describe("Filter by issue creator username"),
  sort: z.enum(["created", "updated", "comments"]).optional().describe(
    "Sort field",
  ),
  direction: z.enum(["asc", "desc"]).optional().describe("Sort direction"),
  per_page: z.number().int().min(1).max(100).optional().describe(
    "Number of results per page (1-100)",
  ),
  page: z.number().int().min(1).optional().describe("Page number"),
});

export const listGithubIssuesTool = createGithubTool({
  name: "listGithubIssues",
  description:
    "List issues in a GitHub repository with optional filters by state, labels, assignee, creator, and sorting.",
  parameters: ListGithubIssuesSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return { issues: await service.listIssues(args) };
  },
});
