import { z } from "zod";
import { createGenericTool, getAuthenticatedUser } from "../genericTool.ts";
import type { GenericToolDefinition, ToolResult } from "../genericTool.ts";
import { GitlabService } from "../../services/gitlabService.ts";

// Reusable schema for identifying a Gitlab pull request
export const GitlabPrSchema = z.object({
  project: z.string().describe("Project name"),
  id: z.number().describe("Pull request ID"),
});

export function createGitlabTool<
  T extends z.ZodTypeAny = typeof GitlabPrSchema,
>(
  options: {
    name: string;
    description: string;
    parameters?: T;
    readOnlyHint?: boolean;
    execute: (
      service: GitlabService,
      args: z.infer<T>,
    ) => ToolResult;
  },
): GenericToolDefinition<T> {
  return createGenericTool({
    name: options.name,
    description: options.description,
    parameters: (options.parameters ?? GitlabPrSchema) as T,
    readOnlyHint: options.readOnlyHint,
    execute: async (args, context) => {
      const user = getAuthenticatedUser(context.authInfo);

      const service = new GitlabService(user.token);

      return await options.execute(service, args);
    },
  });
}
