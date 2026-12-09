import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

// Schema for listing GitLab issues
const ListIssuesSchema = z.object({
  assignee_id: z.number().optional().describe(
    "Return issues assigned to the given user id. None returns unassigned issues. Any returns issues with an assignee",
  ),
  assignee_username: z.array(z.string()).optional().describe(
    "Return issues assigned to the given username(s). Mutually exclusive with assignee_id",
  ),
  author_id: z.number().optional().describe(
    "Return issues created by the given user id. Mutually exclusive with author_username",
  ),
  author_username: z.string().optional().describe(
    "Return issues created by the given username. Mutually exclusive with author_id",
  ),
  confidential: z.boolean().optional().describe(
    "Filter confidential or public issues",
  ),
  created_after: z.string().optional().describe(
    "Return issues created on or after the given time. Expected in ISO 8601 format (2019-03-15T08:00:00Z)",
  ),
  created_before: z.string().optional().describe(
    "Return issues created on or before the given time. Expected in ISO 8601 format (2019-03-15T08:00:00Z)",
  ),
  due_date: z.enum([
    "0",
    "any",
    "today",
    "tomorrow",
    "overdue",
    "week",
    "month",
    "next_month_and_previous_two_weeks",
  ]).optional().describe(
    "Return issues by due date: 0 (no due date), any, today, tomorrow, overdue, week, month, next_month_and_previous_two_weeks",
  ),
  epic_id: z.number().optional().describe(
    "Return issues associated with the given epic ID. None returns issues not associated with an epic",
  ),
  health_status: z.string().optional().describe(
    "Return issues with the specified health_status. None returns issues with no health status, Any returns issues with health status",
  ),
  iids: z.array(z.number()).optional().describe(
    "Return only the issues having the given iid(s)",
  ),
  in: z.string().optional().describe(
    "Modify the scope of the search attribute: title, description, or comma-separated. Default is title,description",
  ),
  issue_type: z.enum(["issue", "incident", "test_case", "task"]).optional()
    .describe(
      "Filter to a given type of issue: issue, incident, test_case or task",
    ),
  iteration_id: z.number().optional().describe(
    "Return issues assigned to the given iteration ID. Mutually exclusive with iteration_title",
  ),
  iteration_title: z.string().optional().describe(
    "Return issues assigned to the iteration with the given title. Mutually exclusive with iteration_id",
  ),
  labels: z.string().optional().describe(
    "Comma-separated list of label names. None lists all issues with no labels. Any lists all issues with at least one label",
  ),
  milestone: z.string().optional().describe(
    "The milestone title. None lists all issues with no milestone. Any lists all issues with an assigned milestone",
  ),
  milestone_id: z.string().optional().describe(
    "Returns issues assigned to milestones: None, Any, Upcoming, or Started. Mutually exclusive with milestone",
  ),
  my_reaction_emoji: z.string().optional().describe(
    "Return issues reacted by the authenticated user by the given emoji. None returns issues not given a reaction",
  ),
  non_archived: z.boolean().optional().describe(
    "Return issues only from non-archived projects. Default is true",
  ),
  order_by: z.enum([
    "created_at",
    "due_date",
    "label_priority",
    "milestone_due",
    "popularity",
    "priority",
    "relative_position",
    "title",
    "updated_at",
    "weight",
  ]).optional().describe(
    "Return issues ordered by specified field. Default is created_at",
  ),
  scope: z.enum(["created_by_me", "assigned_to_me", "all"]).optional()
    .describe(
      "Return issues for the given scope. Defaults to created_by_me",
    ),
  search: z.string().optional().describe(
    "Search issues against their title and description",
  ),
  sort: z.enum(["asc", "desc"]).optional().describe(
    "Return issues sorted in asc or desc order. Default is desc",
  ),
  state: z.enum(["opened", "closed", "all"]).optional().describe(
    "Return issues by state: opened, closed, or all",
  ),
  updated_after: z.string().optional().describe(
    "Return issues updated on or after the given time. Expected in ISO 8601 format (2019-03-15T08:00:00Z)",
  ),
  updated_before: z.string().optional().describe(
    "Return issues updated on or before the given time. Expected in ISO 8601 format (2019-03-15T08:00:00Z)",
  ),
  weight: z.number().optional().describe(
    "Return issues with the specified weight. None returns issues with no weight assigned",
  ),
  with_labels_details: z.boolean().optional().describe(
    "If true, returns more details for each label. Default is false",
  ),
  per_page: z.number().optional().describe(
    "Number of issues to return per page. Default is 20, max is 100",
  ),
  page: z.number().optional().describe(
    "Page number for pagination. Default is 1",
  ),
});

export const listGitlabIssuesTool = createGitlabTool({
  name: "listGitlabIssues",
  description:
    "List all issues the authenticated user has access to. By default returns only issues created by the current user. Use scope=all to get all issues. Supports extensive filtering by assignee, author, labels, milestones, dates, and more.",
  parameters: ListIssuesSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return { issues: await service.listIssues(args) };
  },
});
