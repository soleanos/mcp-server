const isProd = process.env.NODE_ENV === "production";

// Import config files
import configDev from "../config/config-dev.json" with { type: "json" };
import configProd from "../config/config-prod.json" with { type: "json" };
const config: {
  gitlabUrl: string;
  sonarUrl: string;
  jiraUrl: string;
  proxy?: {
    enabled: boolean;
    port: number;
    portalUrl: string;
    jiraUrl: string;
    ssoLoginHosts?: string[];
  };
  oauth: {
    enabled: boolean;
    clientId?: string;
    clientSecret?: string;
  };
} = isProd ? configProd : configDev;

export interface AppConfig {
  githubApiUrl: string;
  gitlabUrl: string;
  sonarUrl: string;
  jiraUrl: string;
  /** Only present in dev (config-dev.json). Not used in production. */
  proxy?: {
    enabled: boolean;
    port: number;
    portalUrl: string;
    jiraUrl: string;
    ssoLoginHosts?: string[];
  };
  oauth: {
    enabled: boolean;
    clientId?: string;
    clientSecret?: string;
  };
  server: {
    port: number;
    publicUrl: string;
    name: string;
    version: string;
  };
  isProduction: boolean;
}

function parseOptionalBoolean(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return undefined;
}

function parseOptionalList(value: string | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export class ConfigManager {
  private static readonly instance: ConfigManager = new ConfigManager();
  private readonly config: AppConfig;

  private constructor() {
    const proxyEnabledOverride = parseOptionalBoolean(process.env.PROXY_ENABLED);
    const proxyPortOverride = process.env.PROXY_PORT
      ? Number.parseInt(process.env.PROXY_PORT, 10)
      : undefined;
    const proxyPortalOverride = process.env.PROXY_PORTAL_URL;
    const proxyJiraOverride = process.env.PROXY_JIRA_URL;
    const proxySsoHostsOverride = parseOptionalList(
      process.env.PROXY_SSO_LOGIN_HOSTS,
    );

    const hasProxyConfig = Boolean(config.proxy) ||
      proxyEnabledOverride === true;
    const proxyConfig = hasProxyConfig
      ? {
        enabled: proxyEnabledOverride ?? config.proxy?.enabled ?? false,
        port: (proxyPortOverride && Number.isFinite(proxyPortOverride))
          ? proxyPortOverride
          : (config.proxy?.port ?? 8123),
        portalUrl: proxyPortalOverride ?? config.proxy?.portalUrl ?? "",
        jiraUrl: proxyJiraOverride ?? config.proxy?.jiraUrl ?? "",
        ssoLoginHosts: proxySsoHostsOverride ??
          config.proxy?.ssoLoginHosts ??
          [],
      }
      : undefined;

    const oauthEnabledOverride = parseOptionalBoolean(process.env.OAUTH_ENABLED);

    this.config = {
      githubApiUrl: process.env.GITHUB_API_URL ?? "https://api.github.com",
      gitlabUrl: process.env.GITLAB_URL ?? config.gitlabUrl,
      sonarUrl: process.env.SONAR_URL ?? config.sonarUrl,
      jiraUrl: process.env.JIRA_URL ?? config.jiraUrl,
      proxy: proxyConfig,
      oauth: {
        enabled: oauthEnabledOverride ?? config.oauth.enabled,
        clientId: process.env.OAUTH_CLIENT_ID ?? config.oauth.clientId,
        clientSecret: process.env.OAUTH_CLIENT_SECRET ??
          config.oauth.clientSecret,
      },
      server: {
        port: Number.parseInt(process.env.PORT ?? "3000", 10),
        publicUrl: process.env.PUBLIC_URL ?? "http://localhost:3000",
        name: "Custom Server",
        version: "1.0.0",
      },
      isProduction: isProd,
    };
  }

  static getInstance(): ConfigManager {
    return ConfigManager.instance;
  }

  getConfig(): AppConfig {
    return this.config;
  }

  isProduction(): boolean {
    return this.config.isProduction;
  }

  getGithubApiUrl(): string {
    return this.config.githubApiUrl;
  }

  getGitlabUrl(): string {
    return this.config.gitlabUrl;
  }

  getSonarUrl() {
    return this.config.sonarUrl;
  }

  getJiraUrl(): string {
    return this.config.jiraUrl;
  }

  isOAuthEnabled(): boolean {
    return this.config.oauth.enabled;
  }

  getServerConfig() {
    return this.config.server;
  }

  getPromptPath(): string {
    return this.isProduction() ? "prompts" : "src/prompts";
  }
}

export const configManager = ConfigManager.getInstance();
