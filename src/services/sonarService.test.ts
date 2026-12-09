import { test } from "vitest";
import { assertEquals, assertRejects } from "../test/assertions.ts";
import { SonarApiError, SonarService } from "./sonarService.ts";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Builds a minimal JSON Response with the given status. */
function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Minimal SonarProject fixture. */
const fakeProject = {
  key: "my-org-my-app",
  name: "MyApp",
  qualifier: "TRK",
  visibility: "private",
};

/**
 * Creates a SonarService and replaces fetchData with a sequence of responses.
 * Each call to fetchData consumes the next response in the queue.
 */
function makeService(responses: Response[]): SonarService {
  (SonarService as unknown as {
    resolvedKeyCache: Map<string, string>;
  }).resolvedKeyCache.clear();
  const service = new SonarService("fake-token");
  const queue = [...responses];
  (service as unknown as { fetchData: () => Promise<Response> }).fetchData =
    () => {
      const res = queue.shift();
      if (!res) throw new Error("No more stub responses");
      return Promise.resolve(res);
    };
  return service;
}

// sanitizeOps: false — pino uses async file writes that can bleed across test
// boundaries; they are infrastructure, not our code.
const T = (name: string, fn: () => Promise<void>) => test(name, fn);

// ---------------------------------------------------------------------------
// resolveProjectKey — via getProject (public surface)
// ---------------------------------------------------------------------------

T("getProject — returns project when exact key resolves", async () => {
  const service = makeService([
    jsonResponse({ component: fakeProject }),
  ]);

  const result = await service.getProject("my-org-my-app");

  assertEquals(result.key, "my-org-my-app");
});

T("getProject — resolves slash key via hyphen variant", async () => {
  // resolveProjectKey: slash→404, hyphen→200 (probe); getProject: 1 more fetch
  const service = makeService([
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ component: { ...fakeProject, key: "my-org-my-app" } }),
    jsonResponse({ component: { ...fakeProject, key: "my-org-my-app" } }),
  ]);

  const result = await service.getProject("my-org/my-app");

  assertEquals(result.key, "my-org-my-app");
});

T("getProject — resolves slash key via colon variant", async () => {
  // resolveProjectKey: slash→404, hyphen→404, colon→200 (probe); getProject: 1 more fetch
  const service = makeService([
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ component: { ...fakeProject, key: "my-org:my-app" } }),
    jsonResponse({ component: { ...fakeProject, key: "my-org:my-app" } }),
  ]);

  const result = await service.getProject("my-org/my-app");

  assertEquals(result.key, "my-org:my-app");
});

T("getProject — resolves slash key via bare name variant", async () => {
  // resolveProjectKey: 4×404, bare name→200 (probe); getProject: 1 more fetch
  const service = makeService([
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ component: { ...fakeProject, key: "my-app" } }),
    jsonResponse({ component: { ...fakeProject, key: "my-app" } }),
  ]);

  const result = await service.getProject("my-org/my-app");

  assertEquals(result.key, "my-app");
});

T("getProject — throws when all variants return 404", async () => {
  const service = makeService([
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ error: "not found" }, 404),
    jsonResponse({ error: "not found" }, 404),
  ]);

  await assertRejects(
    () => service.getProject("my-org/my-app"),
    SonarApiError,
  );
});

T("getProject — non-404 error is rethrown immediately", async () => {
  // 500 should not trigger variant fallback — only one fetch attempt
  const service = makeService([
    jsonResponse({ error: "server error" }, 500),
  ]);

  await assertRejects(
    () => service.getProject("my-org/my-app"),
    SonarApiError,
  );
});

// ---------------------------------------------------------------------------
// resolveProjectKey — cache
// ---------------------------------------------------------------------------

T("getProject — caches resolved key, second call skips probing", async () => {
  (SonarService as unknown as {
    resolvedKeyCache: Map<string, string>;
  }).resolvedKeyCache.clear();
  let fetchCount = 0;
  const service = new SonarService("fake-token");
  (service as unknown as { fetchData: () => Promise<Response> }).fetchData =
    () => {
      fetchCount++;
      // Call 1: slash probe → 404
      // Call 2: hyphen probe → 200 (resolveProjectKey caches "my-org-my-app")
      // Call 3: getProject data fetch → 200
      // Call 4: second getProject — cache hit, only 1 data fetch
      if (fetchCount === 1) {
        return Promise.resolve(jsonResponse({ error: "not found" }, 404));
      }
      return Promise.resolve(
        jsonResponse({ component: { ...fakeProject, key: "my-org-my-app" } }),
      );
    };

  await service.getProject("my-org/my-app");
  const fetchesAfterFirst = fetchCount;
  await service.getProject("my-org/my-app");

  assertEquals(fetchesAfterFirst, 3); // 2 probes + 1 data fetch
  assertEquals(fetchCount, 4); // second call: cache hit → only 1 data fetch
});

// ---------------------------------------------------------------------------
// searchProjects
// ---------------------------------------------------------------------------

T("searchProjects — returns matching projects", async () => {
  const service = makeService([
    jsonResponse({
      components: [fakeProject],
      paging: { pageIndex: 1, pageSize: 100, total: 1 },
    }),
  ]);

  const results = await service.searchProjects("my-app");

  assertEquals(results.length, 1);
  assertEquals(results[0].key, "my-org-my-app");
});

T("searchProjects — returns empty array when nothing matches", async () => {
  const service = makeService([
    jsonResponse({
      components: [],
      paging: { pageIndex: 1, pageSize: 100, total: 0 },
    }),
  ]);

  const results = await service.searchProjects("unknownxyz");

  assertEquals(results.length, 0);
});
