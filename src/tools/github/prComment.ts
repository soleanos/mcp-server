import { z } from "zod";
import { createGithubTool } from "./githubTool.ts";

const CommentGithubPrSchema = z.object({
  owner: z.string().describe("GitHub repository owner or organization"),
  repo: z.string().describe("GitHub repository name"),
  pull_number: z.number().int().min(1).describe("Pull request number"),
  body: z.string().min(1).describe("Comment text (Markdown supported)"),
});

export const commentGithubPullRequestTool = createGithubTool({
  name: "commentGithubPullRequest",
  description: "Post a comment on a GitHub pull request.",
  parameters: CommentGithubPrSchema,
  readOnlyHint: false,
  execute: async (service, args) => {
    return await service.commentOnPullRequest(args) as unknown as Record<
      string,
      unknown
    >;
  },
});
