import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

// Schema for creating a GitLab issue
const CreateIssueSchema = z.object({
  project: z.string().describe(
    "The project ID or URL-encoded path of the project",
  ),
  title: z.string().describe("The title of the issue"),
  description: z.string().optional().describe(
    "The description of the issue. Limited to 1,048,576 characters.",
  ),
  assignee_ids: z.array(z.number()).optional().describe(
    "The IDs of the users to assign the issue to",
  ),
  assignee_id: z.number().optional().describe(
    "The ID of the user to assign the issue to (single assignee)",
  ),
  milestone_id: z.number().optional().describe(
    "The global ID of a milestone to assign to the issue",
  ),
  labels: z.string().optional().describe(
    "Comma-separated label names to assign to the issue",
  ),
  due_date: z.string().optional().describe(
    "The due date in YYYY-MM-DD format (e.g., 2016-03-11)",
  ),
  confidential: z.boolean().optional().describe(
    "Set the issue to be confidential. Default is false",
  ),
  issue_type: z.enum(["issue", "incident", "test_case", "task"]).optional()
    .describe(
      "The type of issue. One of: issue, incident, test_case, or task. Default is issue",
    ),
  weight: z.number().optional().describe(
    "The weight of the issue. Valid values are greater than or equal to 0",
  ),
  epic_id: z.number().optional().describe(
    "ID of the epic to add the issue to. Valid values are greater than or equal to 0",
  ),
  iid: z.number().optional().describe(
    "The internal ID of the project's issue (requires administrator or project owner rights)",
  ),
  created_at: z.string().optional().describe(
    "When the issue was created. ISO 8601 formatted (e.g., 2016-03-11T03:45:40Z). Requires administrator or project/group owner rights",
  ),
  merge_request_to_resolve_discussions_of: z.number().optional().describe(
    "The IID of a merge request in which to resolve all issues",
  ),
  discussion_to_resolve: z.string().optional().describe(
    "The ID of a discussion to resolve. Use in combination with merge_request_to_resolve_discussions_of",
  ),
});

export const createGitlabIssueTool = createGitlabTool({
  name: "createGitlabIssue",
  description:
    "Create a new issue in a GitLab project. Returns the created issue details including ID, IID, web URL, and other metadata.",
  parameters: CreateIssueSchema,
  execute: async (service, args) => {
    return await service.createIssue(args);
  },
});
