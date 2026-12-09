import { createGithubTool } from "./githubTool.ts";

export const getGithubPullRequestTool = createGithubTool({
  name: "getGithubPullRequest",
  description: "Get full details of a GitHub pull request by number.",
  readOnlyHint: true,
  execute: async (service, args) => {
    return await service.getPullRequest(args) as unknown as Record<
      string,
      unknown
    >;
  },
});
