import { z } from "zod";
import { createGitlabTool, GitlabPrSchema } from "./gitlabTool.ts";

const ResolveMrDiscussionsSchema = GitlabPrSchema.extend({
  discussion_ids: z.array(z.string().trim().min(1)).min(1).describe(
    "Discussion IDs returned by getGitlabMergeRequestOpenDiscussions",
  ),
});

export const resolveGitlabMrDiscussionTool = createGitlabTool({
  name: "resolveGitlabMrDiscussion",
  description:
    "Resolve one or more open discussions on a GitLab merge request. Use discussion IDs returned by getGitlabMergeRequestOpenDiscussions.",
  parameters: ResolveMrDiscussionsSchema,
  readOnlyHint: false,
  execute: async (service, args) => {
    return await service.resolveMrDiscussions(args);
  },
});
