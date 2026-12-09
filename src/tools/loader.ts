import { isCallToolResult, McpServer } from "@modelcontextprotocol/server";
import { ZodType } from "zod";
import { logger } from "../services/loggerService.ts";
import type { GenericToolDefinition } from "./genericTool.ts";
// Static tool module imports (no dynamic import) for bundler friendliness
import { getGitlabPrTool } from "./gitlab/prGet.ts";
import { getGitlabPrDiffTool } from "./gitlab/prDiff.ts";
import { commentGitlabPrTool } from "./gitlab/prComment.ts";
import { createGitlabIssueTool } from "./gitlab/issueCreate.ts";
import { editGitlabIssueTool } from "./gitlab/issueEdit.ts";
import { listGitlabIssuesTool } from "./gitlab/issueList.ts";
import { getGitlabIssueTool } from "./gitlab/issueGet.ts";
import {
  getGitlabMrVersionDiffTool,
  getGitlabMrVersionsTool,
} from "./gitlab/mrVersions.ts";
import { createGitlabMrDiscussionTool } from "./gitlab/mrDiscussion.ts";
import { getGitlabOpenMrDiscussionsTool } from "./gitlab/mrOpenDiscussions.ts";
import { resolveGitlabMrDiscussionTool } from "./gitlab/mrResolveDiscussion.ts";
import { cleanGitlabProjectArtifactsTool } from "./gitlab/artifactCleanup.ts";
import { listGitlabMergeRequestsTool } from "./gitlab/mrList.ts";
import { getGitlabPipelineStatusTool } from "./gitlab/pipelineStatus.ts";
// Consolidated Sonar tool imports
import { sonarStatusTool } from "./sonar/status.ts";
import { sonarIssuesDetailsTool } from "./sonar/issues.ts";
import { sonarCoverageTool } from "./sonar/coverage.ts";
import { getProjectInfoTool } from "./sonar/projectInfo.ts";
// Jira tool imports
import { createJiraIssueTool } from "./jira/issueCreate.ts";
import { searchJiraIssuesTool } from "./jira/issueSearch.ts";
import { getJiraIssueTool } from "./jira/issueGet.ts";
import { updateJiraIssueTool } from "./jira/issueUpdate.ts";
import { addJiraCommentTool } from "./jira/issueAddComment.ts";
import { getJiraAttachmentTool } from "./jira/attachmentGet.ts";
import { addJiraAttachmentTool } from "./jira/attachmentAdd.ts";
// GitHub tool imports
import { listGithubPullRequestsTool } from "./github/prList.ts";
import { getGithubPullRequestTool } from "./github/prGet.ts";
import { getGithubPullRequestDiffTool } from "./github/prDiff.ts";
import { commentGithubPullRequestTool } from "./github/prComment.ts";
import { listGithubIssuesTool } from "./github/issueList.ts";
import { createGithubIssueTool } from "./github/issueCreate.ts";
import { getGithubWorkflowRunsTool } from "./github/workflowRuns.ts";

export interface ToolLoader {
  load(): Promise<GenericToolDefinition<ZodType>[]>;
}

/**
 * Static tool loader intended for production / compiled environments where
 * directory scanning and arbitrary dynamic imports are undesirable or
 * disallowed. Add new tool modules here explicitly so they are bundled.
 */
export class StaticToolLoader implements ToolLoader {
  load(): Promise<GenericToolDefinition<ZodType>[]> {
    const modules = [
      getGitlabPrTool,
      getGitlabPrDiffTool,
      commentGitlabPrTool,
      createGitlabIssueTool,
      editGitlabIssueTool,
      listGitlabIssuesTool,
      getGitlabIssueTool,
      getGitlabMrVersionsTool,
      getGitlabMrVersionDiffTool,
      createGitlabMrDiscussionTool,
      getGitlabOpenMrDiscussionsTool,
      resolveGitlabMrDiscussionTool,
      cleanGitlabProjectArtifactsTool,
      listGitlabMergeRequestsTool,
      getGitlabPipelineStatusTool,
      sonarStatusTool,
      sonarIssuesDetailsTool,
      sonarCoverageTool,
      getProjectInfoTool,
      createJiraIssueTool,
      searchJiraIssuesTool,
      getJiraIssueTool,
      updateJiraIssueTool,
      addJiraCommentTool,
      getJiraAttachmentTool,
      addJiraAttachmentTool,
      listGithubPullRequestsTool,
      getGithubPullRequestTool,
      getGithubPullRequestDiffTool,
      commentGithubPullRequestTool,
      listGithubIssuesTool,
      createGithubIssueTool,
      getGithubWorkflowRunsTool,
    ] as unknown as GenericToolDefinition<ZodType>[];
    logger.info("Loaded tools: ", { tools: modules.map((m) => m.name) });
    return Promise.resolve(modules);
  }
}

/**
 * Registry for managing tools with caching and categorization
 */
export class ToolRegistry {
  private readonly tools = new Map<string, GenericToolDefinition<ZodType>>();
  private readonly loaders: ToolLoader[] = [];

  addLoader(loader: ToolLoader): void {
    this.loaders.push(loader);
  }

  async loadAll(): Promise<void> {
    this.tools.clear();

    for (const loader of this.loaders) {
      try {
        const loadedTools = await loader.load();
        for (const tool of loadedTools) {
          this.tools.set(tool.name, tool);
        }
      } catch (error) {
        logger.error("Failed to load tools from loader:", { error });
      }
    }
  }

  /**
   * Registers all loaded tools with the MCP server
   * @param server The MCP server instance
   */
  registerAll(server: McpServer) {
    // Register tools with MCP server
    for (const tool of this.tools.values()) {
      server.registerTool(
        tool.name,
        {
          title: tool.name,
          description: tool.description,
          inputSchema: tool.parameters,
        },
        async (args: unknown, mcpContext) => {
          const authInfo = mcpContext.http?.authInfo;

          if (!args || typeof args !== "object" || Array.isArray(args)) {
            throw new Error("Tool arguments must be an object");
          }

          if (!authInfo) {
            const toolName = String(tool.name);
            logger.error(
              `No authentication information found for tool ${toolName}`,
            );
            throw new Error("No authentication information available");
          }

          logger.debug(
            `Tool execution: authentication found for subject ${authInfo.clientId}`,
          );

          const result = await tool.execute(args as Record<string, unknown>, {
            authInfo,
            mcpContext,
          });
          if (isCallToolResult(result)) return result;
          return {
            content: [{ type: "text" as const, text: JSON.stringify(result) }],
            structuredContent: result,
          };
        },
      );
    }
  }

  getToolCount(): number {
    return this.tools.size;
  }
}
