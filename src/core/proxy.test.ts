import { Agent } from "undici";
import { chromium } from "playwright";
import { afterEach, expect, test, vi } from "vitest";
import { ProxyServer } from "./proxy.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

test.each(["portal", "jira"] as const)(
  "proxy uses installed Microsoft Edge for %s SSO login",
  async (type) => {
    const launchError = new Error("Browser launch stopped by test");
    const launchMock = vi.spyOn(chromium, "launch").mockRejectedValue(
      launchError,
    );
    const proxy = new ProxyServer({
      port: 8123,
      portalUrl: "https://portal.example.test",
      jiraUrl: "https://jira.example.test",
    });
    const proxyState = proxy as unknown as {
      retrieveViaBrowser: (type: "portal" | "jira") => Promise<string>;
    };

    await expect(proxyState.retrieveViaBrowser(type)).rejects.toThrow(
      launchError,
    );
    expect(launchMock).toHaveBeenCalledExactlyOnceWith({
      channel: "msedge",
      headless: false,
      ignoreDefaultArgs: ["--enable-automation"],
      args: ["--start-maximized", "--ignore-certificate-errors"],
    });
  },
);

test("proxy uses its scoped TLS dispatcher for upstream requests", async () => {
  const fetchMock = vi.fn(
    (_input: RequestInfo | URL, _init?: RequestInit) => new Response("ok"),
  );
  vi.stubGlobal("fetch", fetchMock);

  const proxy = new ProxyServer({
    port: 8123,
    portalUrl: "https://portal.example.test",
    jiraUrl: "https://jira.example.test",
  });
  const proxyState = proxy as unknown as {
    jiraCookieLoaded: boolean;
    handleRequest: (request: Request) => Promise<Response>;
  };
  proxyState.jiraCookieLoaded = true;

  const response = await proxyState.handleRequest(
    new Request("http://localhost:8123/jira/rest/api/2/issue/PROJ-123"),
  );

  expect(response.status).toBe(200);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const requestInit = fetchMock.mock.calls[0]?.[1] as
    | (RequestInit & { dispatcher?: unknown })
    | undefined;
  expect(requestInit?.dispatcher).toBeInstanceOf(Agent);
});

test("proxy detects expired sessions redirecting to configured ssoLoginHosts", () => {
  const proxy = new ProxyServer({
    port: 8123,
    portalUrl: "https://portal.example.test",
    jiraUrl: "https://jira.example.test",
    ssoLoginHosts: ["sso.example.test"],
  });
  const proxyState = proxy as unknown as {
    isExpiredSession: (
      res: Response,
      cookieMode: "portal" | "jira",
      isOAuthTokenRequest: boolean,
    ) => boolean;
  };

  const ssoRedirect = new Response(null, {
    status: 302,
    headers: { location: "https://sso.example.test/login?next=/gitlab" },
  });
  const normalRedirect = new Response(null, {
    status: 302,
    headers: { location: "https://portal.example.test/gitlab/dashboard" },
  });

  expect(proxyState.isExpiredSession(ssoRedirect, "portal", false)).toBe(true);
  expect(proxyState.isExpiredSession(normalRedirect, "portal", false)).toBe(
    false,
  );
});
