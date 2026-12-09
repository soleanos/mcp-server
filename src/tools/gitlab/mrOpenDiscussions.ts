import { createGitlabTool, GitlabPrSchema } from "./gitlabTool.ts";

/**
 * Lists unresolved/open discussions on a merge request.
 */
export const getGitlabOpenMrDiscussionsTool = createGitlabTool({
  name: "getGitlabMergeRequestOpenDiscussions",
  description:
    "List unresolved discussions of a GitLab merge request. Returns only open discussion threads.",
  parameters: GitlabPrSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return { discussions: await service.getOpenMrDiscussions(args) };
  },
});
