import { z } from "zod";
import { createJiraTool } from "./jiraTool.ts";

const SearchIssuesSchema = z.object({
  jql: z.string().describe(
    "JQL query string (e.g. 'project = MYPROJ AND status = \"In Progress\" ORDER BY updated DESC')",
  ),
  fields: z.array(z.string()).optional().describe(
    "List of field names to include in results. Defaults to summary, status, assignee, priority, issuetype, labels, created, updated.",
  ),
  maxResults: z.number().min(1).max(100).optional().describe(
    "Maximum number of issues to return (1-100, default 50)",
  ),
  startAt: z.number().min(0).optional().describe(
    "Index of the first result to return for pagination (default 0)",
  ),
});

export const searchJiraIssuesTool = createJiraTool({
  name: "searchJiraIssues",
  description:
    "Search Jira issues using a JQL (Jira Query Language) query. Returns a paginated list of matching issues with their key fields.",
  parameters: SearchIssuesSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    const result = await service.searchIssues(
      args.jql,
      args.fields,
      args.maxResults,
      args.startAt,
    );
    return result as unknown as Record<string, unknown>;
  },
});
