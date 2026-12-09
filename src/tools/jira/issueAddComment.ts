import { z } from "zod";
import { createJiraTool } from "./jiraTool.ts";

const AddCommentSchema = z.object({
  issueKey: z.string().describe("Jira issue key (e.g. 'PROJ-123')"),
  body: z.string().describe("Comment text to add to the issue"),
});

export const addJiraCommentTool = createJiraTool({
  name: "addJiraComment",
  description:
    "Add a comment to an existing Jira issue. Returns the created comment with its ID, body, author, and timestamps.",
  parameters: AddCommentSchema,
  readOnlyHint: false,
  execute: async (service, args) => {
    const comment = await service.addComment(args.issueKey, args.body);
    return comment as unknown as Record<string, unknown>;
  },
});
