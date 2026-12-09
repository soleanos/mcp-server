import { z } from "zod";
import { createGithubTool } from "./githubTool.ts";

const CreateGithubIssueSchema = z.object({
  owner: z.string().describe("GitHub repository owner or organization"),
  repo: z.string().describe("GitHub repository name"),
  title: z.string().min(1).describe("Issue title"),
  body: z.string().optional().describe("Issue body (Markdown supported)"),
  assignees: z.array(z.string()).optional().describe(
    "List of GitHub usernames to assign",
  ),
  labels: z.array(z.string()).optional().describe(
    "List of label names to attach",
  ),
  milestone: z.number().int().min(1).optional().describe(
    "Milestone number to associate",
  ),
});

export const createGithubIssueTool = createGithubTool({
  name: "createGithubIssue",
  description: "Create a new issue in a GitHub repository.",
  parameters: CreateGithubIssueSchema,
  readOnlyHint: false,
  execute: async (service, args) => {
    return await service.createIssue(args) as unknown as Record<
      string,
      unknown
    >;
  },
});
