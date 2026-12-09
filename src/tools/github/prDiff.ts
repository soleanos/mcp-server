import { createGithubTool } from "./githubTool.ts";

export const getGithubPullRequestDiffTool = createGithubTool({
  name: "getGithubPullRequestDiff",
  description: "Get the unified diff of a GitHub pull request.",
  readOnlyHint: true,
  execute: async (service, args) => {
    return { diff: await service.getPullRequestDiff(args) };
  },
});
