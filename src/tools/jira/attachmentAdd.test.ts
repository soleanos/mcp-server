import { afterEach, expect, test, vi } from "vitest";
import { MAX_JIRA_ATTACHMENT_BYTES } from "../../services/jiraService.ts";
import { jiraAttachmentUploadTokenService } from "../../services/jiraAttachmentUploadTokenService.ts";
import { logger } from "../../services/loggerService.ts";
import { addJiraAttachmentTool } from "./attachmentAdd.ts";

type ExecutableTool = {
  execute: (args: unknown, context: unknown) => Promise<unknown>;
};

const tool = addJiraAttachmentTool as unknown as ExecutableTool;

afterEach(() => {
  vi.restoreAllMocks();
});

test("addJiraAttachment returns a short-lived upload token and API details", async () => {
  const issueToken = vi.spyOn(
    jiraAttachmentUploadTokenService,
    "issueToken",
  ).mockReturnValue({
    token: "temporary-upload-token",
    expiresAt: "2026-09-28T14:40:00.000Z",
  });
  const infoLog = vi.spyOn(logger, "info");

  const result = await tool.execute(
    { issueKey: "PROJ-123" },
    {},
  );

  expect(issueToken).toHaveBeenCalledWith("PROJ-123");
  expect(result).toMatchObject({
    uploadUrl: expect.stringMatching(/\/api\/jira\/attachments$/),
    uploadToken: "temporary-upload-token",
    expiresAt: "2026-09-28T14:40:00.000Z",
    method: "POST",
    formField: "file",
    maxFileBytes: MAX_JIRA_ATTACHMENT_BYTES,
  });
  expect(infoLog.mock.calls.flat().join(" ")).not.toContain(
    "temporary-upload-token",
  );
});

test("addJiraAttachment is marked as a write tool", () => {
  expect(addJiraAttachmentTool.name).toBe("addJiraAttachment");
  expect(addJiraAttachmentTool.readOnlyHint).toBe(false);
});
