import { z } from "zod";
import { createJiraTool } from "./jiraTool.ts";

const GetIssueSchema = z.object({
  issueKey: z.string().describe(
    "Jira issue key (e.g. 'PROJ-123')",
  ),
  fields: z.array(z.string()).optional().describe(
    "Specific field names to return. Returns all fields when omitted.",
  ),
});

export const getJiraIssueTool = createJiraTool({
  name: "getJiraIssue",
  description:
    "Get full details of a Jira issue by its key (e.g. PROJ-123). Returns all fields including description, status, assignee, comments, and custom fields.",
  parameters: GetIssueSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    const issue = await service.getIssue(args.issueKey, args.fields);
    return issue as unknown as Record<string, unknown>;
  },
});
