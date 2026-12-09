import { GitlabService } from "../services/gitlabService.ts";
import { configManager } from "../core/config.ts";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { logger } from "../services/loggerService.ts";
import type { Context, Hono } from "hono";
import type { GitlabUser } from "../services/gitlabService.ts";

export class AuthenticationError extends Error {
  wwwAuthenticate?: string;
}

/**
 * Authentication service for handling user authentication and authorization
 */
export const AuthService = {
  /**
   * Authenticates a request and returns session data
   */
  async authenticate(request: Request): Promise<AuthInfo> {
    const authHeader = request.headers.get("authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      const error = new AuthenticationError(
        "Missing or invalid authorization header",
      );
      error.wwwAuthenticate = getWWWAuthenticateHeader(
        error.message,
      );
      throw error;
    }

    const token = authHeader.slice(7).trim();

    if (!token || token.length < 10) {
      const error = new AuthenticationError("Invalid token format");
      error.wwwAuthenticate = getWWWAuthenticateHeader("Invalid token format");
      throw error;
    }

    const gitlabService = new GitlabService(token);
    const user = await validateToken(gitlabService);

    if (!user) {
      const error = new AuthenticationError("Invalid token");
      error.wwwAuthenticate = getWWWAuthenticateHeader(
        error.message,
      );
      throw error;
    }

    logger.info(
      `Authentication successful - User: ${user.username} (ID: ${
        String(user.id)
      }) | Admin: ${String(user.is_admin)} | Email: ${user.email}`,
    );

    return {
      token,
      clientId: user.username,
      scopes: [],
      extra: {
        user: {
          login: user.username,
          id: user.id,
          is_admin: user.is_admin,
          email: user.email,
          token,
          sonar_token: request.headers.get("x-sonar-token") ?? undefined,
          github_token: request.headers.get("x-github-token") ?? undefined,
        },
      },
    };
  },
};

/**
 * Generates WWW-Authenticate header value
 */
function getWWWAuthenticateHeader(errorMessage: string): string {
  const serverConfig = configManager.getServerConfig();
  return `Bearer error="invalid_request",error_description="${errorMessage}",resource_metadata="${serverConfig.publicUrl}/.well-known/oauth-protected-resource"`;
}

/**
 * Validates a token with the Gitlab service
 */
async function validateToken(
  gitlabService: GitlabService,
): Promise<GitlabUser | undefined> {
  try {
    return await gitlabService.getCurrentUser();
  } catch (error) {
    logger.warn("Token validation failed:", { error });
    return undefined;
  }
}

/**
 * Registers OAuth routes on the provided Express app instance
 */
export function registerOAuthRoutes(app: Hono): void {
  const serverConfig = configManager.getServerConfig();
  const gitlabUrl = configManager.getGitlabUrl();

  // OAuth discovery endpoint
  app.get("/.well-known/oauth-authorization-server", (c) => {
    return c.json({
      issuer: serverConfig.publicUrl,
      authorization_endpoint: `${gitlabUrl}/oauth/authorize`,
      token_endpoint: `${gitlabUrl}/oauth/token`,
      jwks_uri: `${gitlabUrl}/oauth/discovery/keys`,
      registration_endpoint: `${serverConfig.publicUrl}/oauth/register`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      scopes_supported: [],
    });
  });

  // OAuth protected resource metadata
  app.get("/.well-known/oauth-protected-resource", (c) => {
    logger.info(
      `OAuth metadata requested - User-Agent: ${
        String(c.req.header("user-agent"))
      }`,
    );
    const metadata = {
      resource: `${serverConfig.publicUrl}/mcp`,
      authorization_servers: [serverConfig.publicUrl],
    };
    logger.debug(`Returning OAuth metadata: ${JSON.stringify(metadata)}`);
    return c.json(metadata);
  });

  // Registration endpoint
  app.post("/oauth/register", async (c: Context) => {
    const requestBody: unknown = await c.req.json();
    const redirect_uris =
      (requestBody as { redirect_uris?: unknown }).redirect_uris;
    if (
      !Array.isArray(redirect_uris) ||
      redirect_uris.length === 0 ||
      !redirect_uris.every((uri) => {
        try {
          new URL(uri);
          return true;
        } catch {
          return false;
        }
      })
    ) {
      return c.json({
        error:
          "redirect_uris must be a non-empty array of valid absolute URIs.",
      }, 400);
    }
    return c.json({
      client_id: configManager.getConfig().oauth.clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      redirect_uris,
    });
  });

  logger.info("OAuth endpoint registered");
}
