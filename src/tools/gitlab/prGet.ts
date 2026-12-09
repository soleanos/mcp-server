import { createGitlabTool } from "./gitlabTool.ts";

export const getGitlabPrTool = createGitlabTool({
  name: "getGitlabPullRequest",
  description: "Get a pull request from a Gitlab repository.",
  execute: async (service, args) => {
    return await service.getPullRequest(args);
  },
});
