import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

// Schema for editing a GitLab issue
const EditIssueSchema = z.object({
  project: z.string().describe(
    "The project ID or URL-encoded path of the project",
  ),
  issue_iid: z.number().describe(
    "The internal ID of a project's issue",
  ),
  title: z.string().optional().describe("The title of an issue"),
  description: z.string().optional().describe(
    "The description of an issue. Limited to 1,048,576 characters.",
  ),
  assignee_ids: z.array(z.number()).optional().describe(
    "The ID of the users to assign the issue to. Set to 0 or provide an empty value to unassign all assignees.",
  ),
  confidential: z.boolean().optional().describe(
    "Updates an issue to be confidential",
  ),
  discussion_locked: z.boolean().optional().describe(
    "Flag indicating if the issue's discussion is locked. If the discussion is locked only project members can add or edit comments.",
  ),
  due_date: z.string().optional().describe(
    "The due date. Date time string in the format YYYY-MM-DD, for example 2016-03-11",
  ),
  epic_id: z.number().optional().describe(
    "ID of the epic to add the issue to. Valid values are greater than or equal to 0",
  ),
  issue_type: z.enum(["issue", "incident", "test_case", "task"]).optional()
    .describe(
      "Updates the type of issue. One of issue, incident, test_case or task",
    ),
  labels: z.string().optional().describe(
    "Comma-separated label names for an issue. Set to an empty string to unassign all labels. If a label does not already exist, this creates a new project label and assigns it to the issue.",
  ),
  add_labels: z.string().optional().describe(
    "Comma-separated label names to add to an issue. If a label does not already exist, this creates a new project label and assigns it to the issue.",
  ),
  remove_labels: z.string().optional().describe(
    "Comma-separated label names to remove from an issue",
  ),
  milestone_id: z.number().optional().describe(
    "The global ID of a milestone to assign the issue to. Set to 0 or provide an empty value to unassign a milestone.",
  ),
  state_event: z.enum(["close", "reopen"]).optional().describe(
    "The state event of an issue. To close the issue, use close, and to reopen it, use reopen",
  ),
  updated_at: z.string().optional().describe(
    "When the issue was updated. Date time string, ISO 8601 formatted, for example 2016-03-11T03:45:40Z (requires administrator or project owner rights). Empty string or null values are not accepted.",
  ),
  weight: z.number().optional().describe(
    "The weight of the issue. Valid values are greater than or equal to 0",
  ),
});

export const editGitlabIssueTool = createGitlabTool({
  name: "editGitlabIssue",
  description:
    "Edit an existing issue in a GitLab project. Updates an issue with the provided fields. At least one optional field must be provided. This can also be used to close or reopen an issue using state_event.",
  parameters: EditIssueSchema,
  execute: async (service, args) => {
    return await service.editIssue(args);
  },
});
