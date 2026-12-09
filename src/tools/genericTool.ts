import { z, ZodError } from "zod";
import type { CallToolResult } from "@modelcontextprotocol/server";
import type { AuthInfo, ServerContext } from "@modelcontextprotocol/server";
import { logger } from "../services/loggerService.ts";

export interface ToolContext {
  authInfo: AuthInfo;
  mcpContext: ServerContext;
}

export interface AuthenticatedUser {
  id: number;
  login: string;
  email?: string;
  is_admin: boolean;
  token: string;
  sonar_token?: string;
  github_token?: string;
}

export function getAuthenticatedUser(authInfo: AuthInfo): AuthenticatedUser {
  const user = authInfo.extra?.user as AuthenticatedUser | undefined;
  if (!user?.token) {
    throw new Error("Authenticated user token is required");
  }
  return user;
}

export type ToolResult = Promise<Record<string, unknown> | CallToolResult>;

export interface GenericToolDefinition<T extends z.ZodType> {
  name: string;
  description: string;
  parameters: T;
  readOnlyHint?: boolean;
  logArgs?: (args: z.infer<T>) => unknown;
  execute: (
    args: z.infer<T>,
    context: ToolContext,
  ) => ToolResult;
}

export function createGenericTool<T extends z.ZodType>(
  options: GenericToolDefinition<T>,
): GenericToolDefinition<T> {
  return {
    name: options.name,
    description: options.description,
    parameters: options.parameters,
    readOnlyHint: options.readOnlyHint ?? true,
    logArgs: options.logArgs,
    execute: async (args: z.infer<T>, context: ToolContext) => {
      try {
        const loggedArgs = options.logArgs ? options.logArgs(args) : args;
        logger.info(
          `Executing tool: ${options.name} with args: ${
            JSON.stringify(loggedArgs)
          }`,
        );
        return await options.execute(args, context);
      } catch (err) {
        if (err instanceof ZodError) {
          logger.error(`Parameter validation failed: ${err.message}`);
          throw new Error(`Parameter validation failed: ${err.message}`);
        }

        logger.error(`Tool execution failed for ${options.name}:`, {
          error: err instanceof Error ? err.message : String(err),
          stack: err instanceof Error ? err.stack : undefined,
        });

        throw err;
      }
    },
  };
}
