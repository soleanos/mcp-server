import { test } from "vitest";
import { assertEquals, assertStringIncludes } from "../../test/assertions.ts";
import { ZodType } from "zod";
import { cleanGitlabProjectArtifactsTool } from "./artifactCleanup.ts";

const fakeContext = {
  authInfo: {
    clientId: "test-user",
    scopes: [],
    extra: { user: { token: "fake-token" } },
  },
};

type ExecutableTool = {
  execute: (args: unknown, context: unknown) => Promise<unknown>;
};

const tool = cleanGitlabProjectArtifactsTool as unknown as ExecutableTool & {
  parameters: ZodType;
};

test(
  "cleanGitlabProjectArtifacts — requires explicit confirmation",
  async () => {
    const originalFetch = globalThis.fetch;
    let requestCount = 0;
    globalThis.fetch = () => {
      requestCount += 1;
      return Promise.resolve(new Response(null, { status: 202 }));
    };

    try {
      const result = await tool.execute(
        { project: "group/project", confirm: false },
        fakeContext,
      ) as { status: string; message: string };

      assertEquals(result.status, "confirmation_required");
      assertStringIncludes(result.message, "confirm=true");
      assertEquals(requestCount, 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
);

test(
  "cleanGitlabProjectArtifacts — calls project artifact deletion endpoint",
  async () => {
    const originalFetch = globalThis.fetch;
    let requestUrl = "";
    let requestMethod = "";
    globalThis.fetch = (input, init) => {
      requestUrl = String(input);
      requestMethod = init?.method ?? "";
      return Promise.resolve(new Response(null, { status: 202 }));
    };

    try {
      const result = await tool.execute(
        { project: "group/project", confirm: true },
        fakeContext,
      ) as { status: string; project: string };

      assertEquals(result.status, "scheduled");
      assertEquals(result.project, "group/project");
      assertEquals(requestMethod, "DELETE");
      assertStringIncludes(
        requestUrl,
        "/api/v4/projects/group%2Fproject/artifacts",
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  },
);
