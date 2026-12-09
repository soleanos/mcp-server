import { expect, test } from "vitest";
import {
  JIRA_ATTACHMENT_UPLOAD_TOKEN_TTL_MS,
  JiraAttachmentUploadTokenService,
} from "./jiraAttachmentUploadTokenService.ts";

test("upload tokens are scoped to an issue and can only be consumed once", () => {
  const service = new JiraAttachmentUploadTokenService();
  const issued = service.issueToken("PROJ-123", 1_000);

  expect(service.hasValidToken(issued.token, 1_001)).toBe(true);
  expect(service.consumeToken(issued.token, 1_001)).toEqual({
    issueKey: "PROJ-123",
  });
  expect(service.hasValidToken(issued.token, 1_002)).toBe(false);
  expect(service.consumeToken(issued.token, 1_002)).toBeUndefined();
});

test("upload tokens expire after the configured lifetime", () => {
  const service = new JiraAttachmentUploadTokenService();
  const issued = service.issueToken("PROJ-123", 1_000);
  const expiresAt = 1_000 + JIRA_ATTACHMENT_UPLOAD_TOKEN_TTL_MS;

  expect(service.hasValidToken(issued.token, expiresAt - 1)).toBe(true);
  expect(service.hasValidToken(issued.token, expiresAt)).toBe(false);
  expect(service.consumeToken(issued.token, expiresAt)).toBeUndefined();
});

test("upload tokens reject malformed values and empty issue keys", () => {
  const service = new JiraAttachmentUploadTokenService();

  expect(service.hasValidToken("not-a-token")).toBe(false);
  expect(() => service.issueToken("   ")).toThrow(
    "Jira issue key must not be empty",
  );
});
