import { z } from "zod";
import { createGenericTool, getAuthenticatedUser } from "../genericTool.ts";
import type { GenericToolDefinition, ToolResult } from "../genericTool.ts";
import { GithubService } from "../../services/githubService.ts";

export const GithubPrSchema = z.object({
  owner: z.string().describe("GitHub repository owner or organization"),
  repo: z.string().describe("GitHub repository name"),
  pull_number: z.number().int().min(1).describe("Pull request number"),
});

export function createGithubTool<
  T extends z.ZodTypeAny = typeof GithubPrSchema,
>(
  options: {
    name: string;
    description: string;
    parameters?: T;
    readOnlyHint?: boolean;
    execute: (
      service: GithubService,
      args: z.infer<T>,
    ) => ToolResult;
  },
): GenericToolDefinition<T> {
  return createGenericTool({
    name: options.name,
    description: options.description,
    parameters: (options.parameters ?? GithubPrSchema) as T,
    readOnlyHint: options.readOnlyHint,
    execute: async (args, context) => {
      const user = getAuthenticatedUser(context.authInfo);
      const token = user.github_token ?? process.env.GITHUB_TOKEN;
      if (!token?.trim()) {
        throw new Error(
          "GitHub token is required: provide X-GitHub-Token header or set GITHUB_TOKEN env var",
        );
      }

      const service = new GithubService(token);
      return await options.execute(service, args);
    },
  });
}
