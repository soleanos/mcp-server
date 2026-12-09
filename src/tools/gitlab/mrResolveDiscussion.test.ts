import { test } from "vitest";
import { assertEquals, assertStringIncludes } from "../../test/assertions.ts";
import { resolveGitlabMrDiscussionTool } from "./mrResolveDiscussion.ts";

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

test("resolveGitlabMrDiscussion — resolves several open discussions", async () => {
  const originalFetch = globalThis.fetch;
  const requests: {
    url: string;
    method: string;
    body: Record<string, unknown> | undefined;
  }[] = [];
  globalThis.fetch = (input, init) => {
    requests.push({
      url: String(input),
      method: init?.method ?? "",
      body: init?.body ? JSON.parse(init.body as string) : undefined,
    });
    if (init?.method === "GET") {
      return Promise.resolve(
        new Response(
          JSON.stringify([
            {
              id: "discussion-abc",
              notes: [{ id: 101, resolvable: true, resolved: false }],
            },
            {
              id: "discussion-def",
              notes: [{ id: 202, resolvable: true, resolved: false }],
            },
          ]),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        ),
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({}), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
  };

  try {
    const result = await (resolveGitlabMrDiscussionTool as ExecutableTool)
      .execute(
        {
          project: "group/project",
          id: 42,
          discussion_ids: ["discussion-abc", "discussion-def"],
        },
        fakeContext,
      ) as { status: string; discussion_ids: string[] };

    assertEquals(result.status, "Discussions resolved successfully");
    assertEquals(result.discussion_ids, ["discussion-abc", "discussion-def"]);
    assertEquals(requests.length, 3);
    assertEquals(requests[0].method, "GET");
    assertStringIncludes(
      requests[0].url,
      "/api/v4/projects/group%2Fproject/merge_requests/42/discussions?per_page=100",
    );
    assertEquals(requests[1].method, "PUT");
    assertStringIncludes(
      requests[1].url,
      "/api/v4/projects/group%2Fproject/merge_requests/42/discussions/discussion-abc/notes/101",
    );
    assertEquals(requests[1].body, { resolved: true });
    assertEquals(requests[2].method, "PUT");
    assertStringIncludes(
      requests[2].url,
      "/api/v4/projects/group%2Fproject/merge_requests/42/discussions/discussion-def/notes/202",
    );
    assertEquals(requests[2].body, { resolved: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});
