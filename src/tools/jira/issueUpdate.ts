import { z } from "zod";
import { createJiraTool } from "./jiraTool.ts";

const UpdateIssueSchema = z.object({
  issueKey: z.string().describe("Jira issue key (e.g. 'PROJ-123')"),
  summary: z.string().optional().describe("New summary/title for the issue"),
  description: z.string().optional().describe("New description for the issue"),
  assignee: z.string().nullable().optional().describe(
    "Username/accountId of the new assignee, or null to unassign",
  ),
  priority: z.string().optional().describe(
    "Priority name (e.g. 'High', 'Medium', 'Low', 'Critical')",
  ),
  labels: z.array(z.string()).optional().describe(
    "Full list of labels to set on the issue (replaces existing labels)",
  ),
  status: z.string().optional().describe(
    "Transition the issue to this status name (e.g. 'In Progress', 'Done', 'To Do'). Uses the first available transition matching this name.",
  ),
  customFields: z.record(z.string(), z.unknown()).optional().describe(
    "Additional custom field updates as a key-value map (field name or id to value)",
  ),
});

export const updateJiraIssueTool = createJiraTool({
  name: "updateJiraIssue",
  description:
    "Update fields of an existing Jira issue (summary, description, assignee, priority, labels, or custom fields). To change status/workflow state, use the 'status' parameter.",
  parameters: UpdateIssueSchema,
  readOnlyHint: false,
  execute: async (service, args) => {
    const { issueKey, status, customFields, ...rest } = args;

    // Build fields payload from standard fields
    const fields: Record<string, unknown> = {};

    if (rest.summary !== undefined) fields["summary"] = rest.summary;
    if (rest.description !== undefined) {
      fields["description"] = rest.description;
    }
    if (rest.priority !== undefined) {
      fields["priority"] = { name: rest.priority };
    }
    if (rest.labels !== undefined) fields["labels"] = rest.labels;
    if (rest.assignee !== undefined) {
      fields["assignee"] = rest.assignee === null
        ? null
        : { name: rest.assignee };
    }

    // Merge any custom fields
    if (customFields) {
      Object.assign(fields, customFields);
    }

    if (Object.keys(fields).length > 0) {
      await service.updateIssue(issueKey, fields);
    }

    // Handle status transition separately via dedicated service method
    if (status) {
      await service.transitionIssue(issueKey, status);
    }

    return { success: true, issueKey };
  },
});
