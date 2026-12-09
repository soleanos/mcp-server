import { createMcpHonoApp } from "@modelcontextprotocol/hono";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { serve } from "@hono/node-server";
import { pathToFileURL } from "node:url";
import type { Context, Hono } from "hono";
import { ConfigManager, configManager } from "./config.ts";
import { FilePromptLoader, PromptRegistry } from "../prompts/loader.ts";
import { StaticToolLoader, ToolRegistry } from "../tools/loader.ts";
import { logger } from "../services/loggerService.ts";
import { registerJiraAttachmentUploadRoute } from "./jiraAttachmentUploadRoute.ts";
import {
  AuthenticationError,
  AuthService,
  registerOAuthRoutes,
} from "../auth/authService.ts";

export class MCPServer {
  private readonly promptRegistry = new PromptRegistry();
  private readonly toolRegistry = new ToolRegistry();
  private httpServer?: ReturnType<typeof serve>;

  private createServer(): McpServer {
    const config = configManager.getServerConfig();
    const server = new McpServer({
      name: config.name,
      version: config.version,
    });
    this.promptRegistry.registerAll(server);
    this.toolRegistry.registerAll(server);
    return server;
  }

  private async initialize(): Promise<void> {
    const promptPath = ConfigManager.getInstance().getPromptPath();
    this.promptRegistry.addLoader(new FilePromptLoader(promptPath));
    this.toolRegistry.addLoader(new StaticToolLoader());
    await Promise.all([
      this.promptRegistry.loadAll(),
      this.toolRegistry.loadAll(),
    ]);

    logger.info("MCP server version:", { version: "1.0.0" });
    logger.info("Number of prompts loaded:", {
      count: this.promptRegistry.getPromptCount(),
    });
    logger.info("Number of tools loaded:", {
      count: this.toolRegistry.getToolCount(),
    });
  }

  async start(): Promise<void> {
    try {
      const proxyConfig = configManager.getConfig().proxy;
      if (
        proxyConfig?.enabled && proxyConfig.port && proxyConfig.portalUrl &&
        proxyConfig.jiraUrl
      ) {
        const { ProxyServer } = await import("./proxy.ts");
        await new ProxyServer(proxyConfig).start();
      }

      await this.initialize();
      const serverConfig = configManager.getServerConfig();
      const handler = createMcpHandler(() => this.createServer());
      const app = this.createApp(handler, serverConfig.publicUrl);
      const httpServer = serve({ fetch: app.fetch, port: serverConfig.port });
      this.httpServer = httpServer;
      httpServer.on(
        "error",
        (error: Error) => logger.error("Server error:", { error }),
      );
      logger.info(`MCP Server started on port ${String(serverConfig.port)}`);
    } catch (error) {
      logger.error("Failed to start server:", { error });
      throw error;
    }
  }

  private createApp(
    handler: ReturnType<typeof createMcpHandler>,
    publicUrl: string,
  ): Hono {
    const app = createMcpHonoApp({
      host: "0.0.0.0",
      allowedHosts: [new URL(publicUrl).hostname],
    });

    if (configManager.isOAuthEnabled()) registerOAuthRoutes(app);

    app.all("/mcp", async (c: Context) => {
      try {
        const authInfo = await AuthService.authenticate(c.req.raw);
        return handler.fetch(c.req.raw, {
          authInfo,
          parsedBody: c.get("parsedBody"),
        });
      } catch (error) {
        const authError = error as AuthenticationError;
        logger.warn(
          `Authentication failed for ${c.req.method} ${c.req.path}: ${authError.message}`,
        );
        const headers = authError.wwwAuthenticate
          ? { "WWW-Authenticate": authError.wwwAuthenticate }
          : undefined;
        return c.json(
          {
            jsonrpc: "2.0",
            error: { code: -32601, message: authError.message },
            id: null,
          },
          401,
          headers,
        );
      }
    });

    registerJiraAttachmentUploadRoute(app);
    app.get("/health", (c) => c.json({ status: "ok" }));
    return app;
  }

  getStats() {
    return {
      prompts: this.promptRegistry.getPromptCount(),
      tools: this.toolRegistry.getToolCount(),
    };
  }

  shutdown(): Promise<void> {
    logger.info("Shutting down MCP Server...");
    if (!this.httpServer) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.httpServer?.close((error) => error ? reject(error) : resolve());
    });
  }
}

if (
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const mcpServer = new MCPServer();
  const stop = () => void mcpServer.shutdown().finally(() => process.exit());
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  void mcpServer.start().catch((error) => {
    logger.error("Server startup failed:", { error });
    process.exit(1);
  });
}
