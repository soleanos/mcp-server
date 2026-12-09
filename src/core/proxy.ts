import { chromium } from "playwright";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { readFile, rm, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { join } from "node:path";
import { Agent } from "undici";
import { logger } from "../services/loggerService.ts";

export interface ProxyConfig {
  port: number;
  /** Base URL of the portal (GitLab + SonarQube), e.g. https://portal.example.com */
  portalUrl: string;
  /** Base URL of Jira host, e.g. https://jira.example.com */
  jiraUrl: string;
  /** Optional SSO identity-provider hostnames/substrings used to detect pending/expired logins */
  ssoLoginHosts?: string[];
}

type CookieMode = "portal" | "jira";

interface RouteConfig {
  path: string;
  targetHost: string;
  targetUrl: string;
  cookieMode: CookieMode;
}

const LOGIN_TIMEOUT_MS = 10 * 60 * 1000; // 10 min — enough time for MFA phone notification

export class ProxyServer {
  private sessionCookie = "";
  private jiraCookie = "";
  private readonly cookieRefreshes = new Map<CookieMode, Promise<void>>();
  private jiraCookieLoaded = false;
  private jiraCookieLoading?: Promise<void>;
  private readonly config: ProxyConfig;
  private readonly routes: RouteConfig[];
  // Some self-hosted upstreams use an internal CA that Node's bundled CA store
  // does not trust. Keep this relaxation scoped to the development proxy.
  private readonly upstreamDispatcher = new Agent({
    connect: { rejectUnauthorized: false },
  });

  constructor(config: ProxyConfig) {
    this.config = config;
    const portalHost = new URL(config.portalUrl).hostname;
    const jiraHost = new URL(config.jiraUrl).hostname;

    this.routes = [
      {
        path: "/gitlab/",
        targetHost: portalHost,
        targetUrl: config.portalUrl,
        cookieMode: "portal",
      },
      {
        path: "/sonarqube/",
        targetHost: portalHost,
        targetUrl: config.portalUrl,
        cookieMode: "portal",
      },
      {
        path: "/jira/",
        targetHost: jiraHost,
        targetUrl: config.jiraUrl,
        cookieMode: "jira",
      },
      {
        path: "/",
        targetHost: portalHost,
        targetUrl: config.portalUrl,
        cookieMode: "portal",
      },
    ];
  }

  async start(): Promise<void> {
    await this.loadPortalCookie();

    const startServe = (retried = false): void => {
      const server = createServer((request, response) => {
        void this.handleNodeRequest(request, response);
      });
      server.once("error", (err: NodeJS.ErrnoException) => {
        const isAddrInUse = err.code === "EADDRINUSE";
        if (isAddrInUse && !retried) {
          logger.warn(
            `Proxy port ${String(this.config.port)} busy, retrying in 2 s...`,
          );
          setTimeout(() => startServe(true), 2000);
        } else {
          const msg = err instanceof Error ? err.message : String(err);
          logger.error(
            `Proxy could not bind port ${String(this.config.port)}: ${msg}`,
            { error: err },
          );
          process.exitCode = 1;
        }
      });
      server.listen(this.config.port, () => {
        logger.info(`Proxy server started on port ${String(this.config.port)}`);
      });
    };
    startServe();
  }

  // ---------------------------------------------------------------------------
  // Cookie management
  // ---------------------------------------------------------------------------

  private async loadPortalCookie(): Promise<void> {
    try {
      const cached =
        (await readFile(join(process.cwd(), ".portal-cookie"), "utf8"))
          .trim();
      if (cached) {
        this.sessionCookie = cached;
        logger.info("Portal cookie loaded from cache.");
        return;
      }
    } catch { /* no cache yet */ }

    this.sessionCookie = await this.retrieveViaBrowser("portal");
    if (!this.sessionCookie) {
      logger.warn(
        "Portal authentication unavailable — portal routes may return 401.",
      );
    }
  }

  private isSsoLoginUrl(url: string): boolean {
    return (this.config.ssoLoginHosts ?? []).some((host) => {
      const trimmed = host.trim();
      return trimmed.length > 0 && url.includes(trimmed);
    });
  }

  /** Returns true if the upstream response looks like an expired/invalid SSO session. */
  private isExpiredSession(
    res: Response,
    cookieMode: CookieMode,
    isOAuthTokenRequest: boolean,
  ): boolean {
    if (cookieMode === "portal" && isOAuthTokenRequest && res.status === 401) {
      return true;
    }

    // SSO redirects to /mellon/ or configured SSO login hosts indicate session expiry
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location") ?? "";
      if (
        location.includes("/mellon/") ||
        this.isSsoLoginUrl(location) ||
        (cookieMode === "jira" && location.includes("/jira/login"))
      ) return true;
    }
    return false;
  }

  /** Clears the cached cookie file and re-authenticates via browser. */
  private async refreshCookie(mode: CookieMode): Promise<void> {
    const currentRefresh = this.cookieRefreshes.get(mode);
    if (currentRefresh !== undefined) {
      await currentRefresh;
      return;
    }

    const refresh = this.refreshCookieNow(mode);
    this.cookieRefreshes.set(mode, refresh);
    try {
      await refresh;
    } finally {
      if (this.cookieRefreshes.get(mode) === refresh) {
        this.cookieRefreshes.delete(mode);
      }
    }
  }

  private async refreshCookieNow(mode: CookieMode): Promise<void> {
    const cacheFile = mode === "jira" ? ".jira-cookie" : ".portal-cookie";
    logger.warn(
      `[proxy] ${mode} session expired - clearing cache and re-authenticating...`,
    );
    try {
      await rm(join(process.cwd(), cacheFile));
    } catch { /* ignore if missing */ }

    const newCookie = await this.retrieveViaBrowser(mode);
    if (mode === "jira") {
      this.jiraCookie = newCookie;
    } else {
      this.sessionCookie = newCookie;
    }
    if (!newCookie) {
      logger.error(`[proxy] Failed to refresh ${mode} cookie.`);
    } else {
      logger.info(`[proxy] ${mode} cookie refreshed successfully.`);
    }
  }

  private async loadJiraCookie(): Promise<void> {
    try {
      const cached =
        (await readFile(join(process.cwd(), ".jira-cookie"), "utf8"))
          .trim();
      if (cached) {
        this.jiraCookie = cached;
        logger.info("Jira cookie loaded from cache.");
        return;
      }
    } catch { /* no cache yet */ }

    this.jiraCookie = await this.retrieveViaBrowser("jira");
    if (!this.jiraCookie) {
      logger.warn(
        "Jira authentication unavailable — Jira routes will return 401.",
      );
    }
  }

  private async ensureJiraCookieLoaded(): Promise<void> {
    if (this.jiraCookieLoaded) return;

    let loading = this.jiraCookieLoading;
    if (!loading) {
      loading = this.loadJiraCookie().then(() => {
        this.jiraCookieLoaded = true;
      }).finally(() => {
        this.jiraCookieLoading = undefined;
      });
      this.jiraCookieLoading = loading;
    }

    await loading;
  }

  private async retrieveViaBrowser(type: "portal" | "jira"): Promise<string> {
    const isJira = type === "jira";
    const targetUrl = isJira ? this.config.jiraUrl : this.config.portalUrl;
    const loginUrl = isJira ? `${targetUrl}/jira` : targetUrl;
    const targetHost = new URL(targetUrl).hostname;
    const cacheFile = isJira ? ".jira-cookie" : ".portal-cookie";

    logger.info(
      `No cached ${type} cookie — launching browser for SSO login at ${loginUrl}`,
    );

    const browser = await chromium.launch({
      channel: "msedge",
      headless: false,
      ignoreDefaultArgs: ["--enable-automation"],
      args: ["--start-maximized", "--ignore-certificate-errors"],
    });

    const ctx = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: null,
    });
    const page = await ctx.newPage();
    await page.goto(loginUrl);

    try {
      if (isJira) {
        await page.waitForFunction(
          (host: string) => {
            const w = globalThis as unknown as {
              location: { hostname: string };
              document: { querySelector: (s: string) => object | null };
            };
            return w.location.hostname === host &&
              (w.document.querySelector("#jira") !== null ||
                w.document.querySelector("#jira-frontend") !== null ||
                w.document.querySelector(".aui-page-header") !== null);
          },
          targetHost,
          { timeout: LOGIN_TIMEOUT_MS, polling: 1000 },
        );
        // SSO sets mellon cookies, but Jira's JSESSIONID is only issued when
        // the app itself handles an authenticated request. Navigate to a lightweight
        // REST endpoint to force Jira to create the session cookie.
        await page.waitForLoadState("networkidle");
        await page.goto(`${targetUrl}/jira/rest/api/2/myself`, {
          waitUntil: "networkidle",
        });
        logger.info(`Jira session established at: ${page.url()}`);
      } else {
        // Wait until SSO + MFA is fully complete:
        // the page must be on the portal host and NOT in a /mellon/ or SSO IdP redirect.
        logger.info("Waiting for SSO + MFA completion (phone approval)...");
        const deadline = Date.now() + LOGIN_TIMEOUT_MS;
        let loginDone = false;
        while (Date.now() < deadline) {
          const currentUrl = page.url();
          if (
            currentUrl.includes(targetHost) &&
            !currentUrl.includes("/mellon/") &&
            !this.isSsoLoginUrl(currentUrl)
          ) {
            // Give the browser a moment to set all session cookies
            await new Promise((r) => setTimeout(r, 1000));
            loginDone = true;
            break;
          }
          await new Promise((r) => setTimeout(r, 1500));
        }
        if (!loginDone) {
          logger.error(
            "Portal login not detected within timeout. Did you approve the phone notification?",
          );
          await browser.close();
          return "";
        }
      }
    } catch {
      if (!page.url().includes(targetHost)) {
        logger.error(`${type} login not detected within timeout.`);
        await browser.close();
        return "";
      }
      logger.warn(
        `${type}: timeout but URL looks correct — extracting cookies anyway.`,
      );
    }

    logger.info(`${type} login detected at: ${page.url()}`);
    // Fetch ALL cookies (no URL filter) — JSESSIONID has path=/jira and is
    // silently dropped when filtering by the bare origin URL.
    const allCookies = await ctx.cookies();
    await browser.close();

    const relevant = isJira
      ? allCookies.filter((c) =>
        c.domain.includes(targetHost) && c.name !== "PF"
      )
      : allCookies.filter((c) => c.domain.includes(targetHost));

    if (relevant.length === 0) {
      logger.error(`No ${type} SSO cookies found.`);
      return "";
    }

    const cookieStr = relevant.map((c) => `${c.name}=${c.value}`).join("; ");
    logger.info(
      `${type} cookies captured: ${relevant.map((c) => c.name).join(", ")}`,
    );

    try {
      await writeFile(join(process.cwd(), cacheFile), cookieStr, "utf8");
    } catch { /* ignore write errors */ }

    return cookieStr;
  }

  // ---------------------------------------------------------------------------
  // Request handling
  // ---------------------------------------------------------------------------

  private findRoute(pathname: string): RouteConfig | null {
    for (const route of this.routes) {
      if (pathname.startsWith(route.path)) return route;
    }
    return null;
  }

  private async handleRequest(req: Request): Promise<Response> {
    const url = new URL(req.url);

    // Redirect OAuth authorization to real upstream
    if (url.pathname.startsWith("/gitlab/oauth/authorize")) {
      const target = new URL(url.pathname + url.search, this.config.portalUrl);
      return Response.redirect(target.toString(), 302);
    }

    const route = this.findRoute(url.pathname);
    if (!route) return new Response("Not Found", { status: 404 });

    if (route.cookieMode === "jira") {
      await this.ensureJiraCookieLoaded();
    }

    const targetUrl = new URL(url.pathname + url.search, route.targetUrl);

    // Handle OAuth token requests: strip unsupported RFC 8707 `resource` param
    // before forwarding to GitLab, which rejects it as invalid_request.
    let requestBody: BodyInit | null = null;
    if (req.method !== "GET" && req.method !== "HEAD") {
      if (url.pathname.startsWith("/gitlab/oauth/token")) {
        const rawBody = await req.text();
        const params = new URLSearchParams(rawBody);
        const hadResource = params.has("resource");
        params.delete("resource");
        const cleanBody = params.toString();
        logger.debug(
          `[proxy] OAuth token request forwarded (resource removed: ${
            String(hadResource)
          })`,
        );
        requestBody = cleanBody;
      } else {
        requestBody = req.body;
      }
    }

    const doFetch = (): Promise<Response> => {
      const headers = new Headers(req.headers);
      headers.set("Host", route.targetHost);
      if (url.pathname.startsWith("/gitlab/oauth/token")) {
        headers.delete("content-length");
        headers.delete("transfer-encoding");
      }
      // Avoid encoding mismatches: fetch may decode upstream compressed bodies,
      // so request identity encoding and forward plain payloads downstream.
      headers.set("accept-encoding", "identity");

      let cookieToInject = route.cookieMode === "jira"
        ? this.jiraCookie
        : this.sessionCookie;
      if (route.cookieMode === "jira" && this.sessionCookie) {
        cookieToInject = cookieToInject
          ? `${cookieToInject}; ${this.sessionCookie}`
          : this.sessionCookie;
      }
      if (cookieToInject) {
        const existing = headers.get("Cookie");
        headers.set(
          "Cookie",
          existing ? `${existing}; ${cookieToInject}` : cookieToInject,
        );
      }

      headers.delete("host");
      headers.delete("connection");

      const fetchOptions: RequestInit & {
        dispatcher: Agent;
        duplex?: "half";
      } = {
        method: req.method,
        headers,
        body: requestBody,
        redirect: "manual",
        dispatcher: this.upstreamDispatcher,
      };
      if (requestBody instanceof ReadableStream) {
        fetchOptions.duplex = "half";
      }

      return fetch(targetUrl.toString(), fetchOptions);
    };

    try {
      let proxyRes = await doFetch();

      // Detect expired SSO session — refresh cookie and retry once
      if (
        this.isExpiredSession(
          proxyRes,
          route.cookieMode,
          url.pathname.startsWith("/gitlab/oauth/token"),
        )
      ) {
        // consume body to free resources
        await proxyRes.body?.cancel();
        await this.refreshCookie(route.cookieMode);
        proxyRes = await doFetch();
      }

      const responseHeaders = new Headers(proxyRes.headers);
      responseHeaders.delete("connection");
      responseHeaders.delete("keep-alive");
      responseHeaders.delete("transfer-encoding");
      responseHeaders.delete("content-encoding");

      // Log the status only: OAuth responses contain access and refresh tokens.
      if (url.pathname.startsWith("/gitlab/oauth/token")) {
        const raw = await proxyRes.text();
        logger.debug(
          `[proxy] OAuth token response: status=${String(proxyRes.status)}`,
        );
        return new Response(raw, {
          status: proxyRes.status,
          statusText: proxyRes.statusText,
          headers: responseHeaders,
        });
      }

      return new Response(proxyRes.body, {
        status: proxyRes.status,
        statusText: proxyRes.statusText,
        headers: responseHeaders,
      });
    } catch (error) {
      try {
        const errMsg = error instanceof Error ? error.message : String(error);
        const errStack = error instanceof Error ? error.stack : undefined;
        const cause = error instanceof Error ? error.cause : undefined;
        logger.error(
          `Proxy error fetching ${targetUrl.toString()}: ${errMsg}`,
          { cause, stack: errStack },
        );
      } catch (logErr) {
        logger.error("Proxy error (failed to serialize error)", {
          error,
          logErr,
        });
      }
      return new Response("Proxy Error", { status: 502 });
    }
  }

  private handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    logger.debug(`[proxy] ${req.method} ${url.pathname}`);
    return this.handleRequest(req);
  }

  private async handleNodeRequest(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const origin = `http://${request.headers.host ?? "localhost"}`;
    const requestInit: RequestInit = {
      method: request.method,
      headers: request.headers as HeadersInit,
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      requestInit.body = Readable.toWeb(request) as ReadableStream;
      (requestInit as RequestInit & { duplex: "half" }).duplex = "half";
    }

    const proxyResponse = await this.handle(
      new Request(`${origin}${request.url}`, requestInit),
    );
    response.writeHead(
      proxyResponse.status,
      Object.fromEntries(proxyResponse.headers),
    );
    if (proxyResponse.body) {
      Readable.fromWeb(
        proxyResponse.body as import("node:stream/web").ReadableStream,
      ).pipe(response);
    } else {
      response.end();
    }
  }
}
