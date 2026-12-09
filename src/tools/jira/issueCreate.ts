import { z } from "zod";
import { createJiraTool } from "./jiraTool.ts";

const CreateIssueSchema = z.object({
  projectKey: z.string().describe("Jira project key (e.g. 'PROJ')"),
  issueType: z.string().describe(
    "Issue type name (e.g. 'Bug', 'Story', 'Task', 'Sub-task')",
  ),
  summary: z.string().describe("Issue title / summary"),
  description: z.string().optional().describe("Issue description body"),
  assignee: z.string().optional().describe(
    "Username/accountId of the assignee",
  ),
  priority: z.string().optional().describe(
    "Priority name (e.g. 'High', 'Medium', 'Low', 'Critical')",
  ),
  labels: z.array(z.string()).optional().describe(
    "Labels to attach to the new issue",
  ),
  customFields: z.record(z.string(), z.unknown()).optional().describe(
    "Additional custom fields as a key-value map (field name or id to value)",
  ),
});

export const createJiraIssueTool = createJiraTool({
  name: "createJiraIssue",
  description:
    "Create a new Jira issue in a given project. Returns the created issue with its key, id, and self URL.",
  parameters: CreateIssueSchema,
  readOnlyHint: false,
  execute: async (service, args) => {
    const issue = await service.createIssue(
      args.projectKey,
      args.issueType,
      args.summary,
      args.description,
      args.assignee,
      args.priority,
      args.labels,
      args.customFields,
    );
    return issue as unknown as Record<string, unknown>;
  },
});
