import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

// Schema for getting a single GitLab issue
const GetIssueSchema = z.object({
  id: z.number().describe(
    "The global ID of the issue (administrators only)",
  ),
});

export const getGitlabIssueTool = createGitlabTool({
  name: "getGitlabIssue",
  description:
    "Get a single issue by its global ID. Only available for administrators. Returns detailed issue information including title, description, state, assignees, labels, and metadata.",
  parameters: GetIssueSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return await service.getIssue(args.id);
  },
});
