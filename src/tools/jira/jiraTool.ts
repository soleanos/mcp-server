import { z } from "zod";
import { createGenericTool } from "../genericTool.ts";
import type { GenericToolDefinition, ToolResult } from "../genericTool.ts";
import { JiraService } from "../../services/jiraService.ts";

export function createJiraTool<T extends z.ZodTypeAny>(
  options: {
    name: string;
    description: string;
    parameters: T;
    readOnlyHint?: boolean;
    logArgs?: (args: z.infer<T>) => unknown;
    execute: (
      service: JiraService,
      args: z.infer<T>,
    ) => ToolResult;
  },
): GenericToolDefinition<T> {
  return createGenericTool({
    name: options.name,
    description: options.description,
    parameters: options.parameters,
    readOnlyHint: options.readOnlyHint,
    logArgs: options.logArgs,
    execute: async (args, _context) => {
      // Proxy injects Jira SSO cookies automatically — no session cookie needed.
      const service = new JiraService();
      return await options.execute(service, args);
    },
  });
}
