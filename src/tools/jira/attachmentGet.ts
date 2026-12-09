import type { CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { JiraAttachmentData } from "../../services/jiraService.ts";
import { createJiraTool } from "./jiraTool.ts";

const GetAttachmentSchema = z.object({
  attachmentId: z.string().trim().min(1).describe(
    "Jira attachment ID, obtained from the issue's fields.attachment list",
  ),
});

function isTextAttachment(mimeType: string): boolean {
  return mimeType.startsWith("text/") || [
    "application/json",
    "application/javascript",
    "application/xml",
    "application/csv",
  ].includes(mimeType);
}

function toMcpAttachmentResult(data: JiraAttachmentData): CallToolResult {
  const { attachment, content: bytes, mimeType } = data;
  const base64 = Buffer.from(bytes).toString("base64");
  const summary = `Jira attachment "${attachment.filename}" (${mimeType}, ${
    String(
      bytes.byteLength,
    )
  } bytes)`;
  const content: CallToolResult["content"] = [
    { type: "text", text: summary },
  ];

  if (mimeType.startsWith("image/")) {
    content.push({
      type: "image",
      data: base64,
      mimeType,
    });
  } else if (isTextAttachment(mimeType)) {
    content.push({
      type: "text",
      text: new TextDecoder().decode(bytes),
    });
  } else {
    content.push({
      type: "resource",
      resource: {
        uri: `jira://attachment/${encodeURIComponent(attachment.id)}/${
          encodeURIComponent(attachment.filename)
        }`,
        mimeType,
        blob: base64,
      },
    });
  }

  return {
    content,
    structuredContent: {
      attachment,
      byteLength: bytes.byteLength,
      mimeType,
    },
  };
}

export const getJiraAttachmentTool = createJiraTool({
  name: "getJiraAttachment",
  description:
    "Read a Jira attachment by ID. Images are returned as MCP image content, text files as text, and other files as an embedded MCP resource. Get the attachment ID from getJiraIssue.fields.attachment.",
  parameters: GetAttachmentSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    const attachment = await service.getAttachment(args.attachmentId);
    return toMcpAttachmentResult(attachment);
  },
});
