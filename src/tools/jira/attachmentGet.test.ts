import type { CallToolResult } from "@modelcontextprotocol/server";
import { afterEach, expect, test, vi } from "vitest";
import {
  type JiraAttachmentData,
  JiraService,
} from "../../services/jiraService.ts";
import { getJiraAttachmentTool } from "./attachmentGet.ts";

type ExecutableTool = {
  execute: (args: unknown, context: unknown) => Promise<unknown>;
};

const tool = getJiraAttachmentTool as unknown as ExecutableTool;

afterEach(() => {
  vi.restoreAllMocks();
});

function attachmentData(
  mimeType: string,
  filename: string,
  content: Uint8Array,
): JiraAttachmentData {
  return {
    attachment: {
      id: "123",
      filename,
      size: content.byteLength,
      mimeType,
      content: "https://jira.example.test/jira/secure/attachment/123",
    },
    content,
    mimeType,
  };
}

test("getJiraAttachment returns images as MCP image content", async () => {
  vi.spyOn(JiraService.prototype, "getAttachment").mockResolvedValue(
    attachmentData("image/png", "diagram.png", new Uint8Array([1, 2, 3])),
  );

  const result = await tool.execute(
    { attachmentId: "123" },
    {},
  ) as CallToolResult;

  expect(result.content).toContainEqual({
    type: "image",
    data: "AQID",
    mimeType: "image/png",
  });
  expect(result.structuredContent).toMatchObject({
    attachment: { id: "123", filename: "diagram.png" },
    byteLength: 3,
    mimeType: "image/png",
  });
});

test("getJiraAttachment returns non-image files as embedded resources", async () => {
  vi.spyOn(JiraService.prototype, "getAttachment").mockResolvedValue(
    attachmentData(
      "application/pdf",
      "specification.pdf",
      new Uint8Array([37, 80, 68, 70]),
    ),
  );

  const result = await tool.execute(
    { attachmentId: "123" },
    {},
  ) as CallToolResult;

  expect(result.content).toContainEqual({
    type: "resource",
    resource: {
      uri: "jira://attachment/123/specification.pdf",
      mimeType: "application/pdf",
      blob: "JVBERg==",
    },
  });
});
