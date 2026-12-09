import { Hono } from "hono";
import { afterEach, expect, test, vi } from "vitest";
import {
  JiraService,
  MAX_JIRA_ATTACHMENT_BYTES,
} from "../services/jiraService.ts";
import { JiraAttachmentUploadTokenService } from "../services/jiraAttachmentUploadTokenService.ts";
import { JIRA_ATTACHMENT_UPLOAD_PATH } from "./apiRoutes.ts";
import { registerJiraAttachmentUploadRoute } from "./jiraAttachmentUploadRoute.ts";

afterEach(() => {
  vi.restoreAllMocks();
});

function createApp(tokenService: JiraAttachmentUploadTokenService): Hono {
  const app = new Hono();
  registerJiraAttachmentUploadRoute(app, tokenService);
  return app;
}

function createUploadBody(
  bytes: Uint8Array = new Uint8Array([1, 2, 3]),
): FormData {
  const formData = new FormData();
  formData.append(
    "file",
    new Blob([Uint8Array.from(bytes)], { type: "image/png" }),
    "diagram.png",
  );
  return formData;
}

test("upload API attaches a multipart file using the one-time issue token", async () => {
  const tokenService = new JiraAttachmentUploadTokenService();
  const issued = tokenService.issueToken("PROJ-123");
  const app = createApp(tokenService);
  const addAttachment = vi.spyOn(
    JiraService.prototype,
    "addAttachment",
  ).mockResolvedValue([{
    id: "789",
    filename: "diagram.png",
    size: 3,
    mimeType: "image/png",
    content: "https://jira.example.test/jira/secure/attachment/789",
  }]);

  const sendUpload = () =>
    app.request(JIRA_ATTACHMENT_UPLOAD_PATH, {
      method: "POST",
      headers: { Authorization: `Bearer ${issued.token}` },
      body: createUploadBody(),
    });
  const response = await sendUpload();

  expect(response.status).toBe(201);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toMatchObject({
    issueKey: "PROJ-123",
    attachments: [{ id: "789", filename: "diagram.png" }],
  });
  expect(addAttachment).toHaveBeenCalledWith(
    "PROJ-123",
    "diagram.png",
    new Uint8Array([1, 2, 3]),
    "image/png",
  );

  const replay = await sendUpload();
  expect(replay.status).toBe(401);
  expect(addAttachment).toHaveBeenCalledTimes(1);
});

test("upload API rejects invalid tokens before reading the upload", async () => {
  const app = createApp(new JiraAttachmentUploadTokenService());
  const addAttachment = vi.spyOn(JiraService.prototype, "addAttachment");

  const response = await app.request(JIRA_ATTACHMENT_UPLOAD_PATH, {
    method: "POST",
    headers: { Authorization: "Bearer invalid" },
    body: "not a multipart request",
  });

  expect(response.status).toBe(401);
  expect(addAttachment).not.toHaveBeenCalled();
});

test("upload API enforces the file size limit", async () => {
  const tokenService = new JiraAttachmentUploadTokenService();
  const issued = tokenService.issueToken("PROJ-123");
  const app = createApp(tokenService);
  const addAttachment = vi.spyOn(JiraService.prototype, "addAttachment");

  const response = await app.request(JIRA_ATTACHMENT_UPLOAD_PATH, {
    method: "POST",
    headers: { Authorization: `Bearer ${issued.token}` },
    body: createUploadBody(
      new Uint8Array(MAX_JIRA_ATTACHMENT_BYTES + 1),
    ),
  });

  expect(response.status).toBe(413);
  expect(addAttachment).not.toHaveBeenCalled();
});
