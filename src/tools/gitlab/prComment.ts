import { z } from "zod";
import { createGitlabTool, GitlabPrSchema } from "./gitlabTool.ts";

export const commentGitlabPrTool = createGitlabTool({
  name: "commentGitlabPullRequest",
  description:
    "Create or update a comment on a GitLab merge request. If note_id is provided, the existing note is updated; otherwise a new note is created.",
  parameters: GitlabPrSchema.extend({
    comment: z.string().describe("Comment body"),
    note_id: z.number().int().positive().optional().describe(
      "ID of an existing note to update (omit to create a new comment)",
    ),
  }),
  readOnlyHint: false,
  execute: async (service, args) => {
    if (args.note_id !== undefined) {
      return await service.updateMrNote({
        project: args.project,
        id: args.id,
        note_id: args.note_id,
        body: args.comment,
      });
    }
    return await service.commentOnPullRequest(args);
  },
});
