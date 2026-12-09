import { bodyLimit } from "hono/body-limit";
import type { Hono } from "hono";
import {
  JiraService,
  MAX_JIRA_ATTACHMENT_BYTES,
} from "../services/jiraService.ts";
import {
  type JiraAttachmentUploadTokenService,
  jiraAttachmentUploadTokenService,
} from "../services/jiraAttachmentUploadTokenService.ts";
import { logger } from "../services/loggerService.ts";
import { JIRA_ATTACHMENT_UPLOAD_PATH } from "./apiRoutes.ts";

const MAX_MULTIPART_OVERHEAD_BYTES = 64 * 1024;
const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function getBearerToken(authorization: string | undefined): string | undefined {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization ?? "");
  return match?.[1];
}

export function registerJiraAttachmentUploadRoute(
  app: Hono,
  tokenService: JiraAttachmentUploadTokenService =
    jiraAttachmentUploadTokenService,
): void {
  app.post(
    JIRA_ATTACHMENT_UPLOAD_PATH,
    async (c, next) => {
      const token = getBearerToken(c.req.header("authorization"));
      if (!token || !tokenService.hasValidToken(token)) {
        logger.warn(
          "Rejected Jira attachment upload with invalid or expired token",
        );
        return c.json(
          { error: "Missing, invalid, or expired upload token" },
          401,
          {
            ...NO_STORE_HEADERS,
            "WWW-Authenticate": "Bearer",
          },
        );
      }
      await next();
    },
    bodyLimit({
      maxSize: MAX_JIRA_ATTACHMENT_BYTES + MAX_MULTIPART_OVERHEAD_BYTES,
    }),
    async (c) => {
      if (
        !c.req.header("content-type")?.toLowerCase().startsWith(
          "multipart/form-data",
        )
      ) {
        return c.json(
          { error: "Content-Type must be multipart/form-data" },
          415,
          NO_STORE_HEADERS,
        );
      }

      let formData: FormData;
      try {
        formData = await c.req.formData();
      } catch (error) {
        logger.warn("Invalid multipart Jira attachment upload request", {
          error: error instanceof Error ? error.message : String(error),
        });
        return c.json(
          { error: "Request body must contain valid multipart form data" },
          400,
          NO_STORE_HEADERS,
        );
      }

      const entries = [...formData.entries()];
      const file = entries.length === 1 && entries[0]?.[0] === "file"
        ? entries[0][1]
        : undefined;
      if (!(file instanceof File)) {
        logger.warn("Rejected Jira attachment upload without exactly one file");
        return c.json(
          { error: "Upload exactly one file in the 'file' form field" },
          400,
          NO_STORE_HEADERS,
        );
      }
      if (!file.name.trim() || file.name.length > 255 || file.size === 0) {
        return c.json(
          {
            error:
              "The uploaded file must have a name of at most 255 characters and non-empty content",
          },
          400,
          NO_STORE_HEADERS,
        );
      }
      if (file.size > MAX_JIRA_ATTACHMENT_BYTES) {
        return c.json(
          {
            error: `File exceeds the ${
              String(MAX_JIRA_ATTACHMENT_BYTES)
            } byte limit`,
          },
          413,
          NO_STORE_HEADERS,
        );
      }

      const token = getBearerToken(c.req.header("authorization"));
      const grant = token ? tokenService.consumeToken(token) : undefined;
      if (!grant) {
        logger.warn("Jira attachment upload token expired or was already used");
        return c.json(
          { error: "Upload token has expired or has already been used" },
          401,
          {
            ...NO_STORE_HEADERS,
            "WWW-Authenticate": "Bearer",
          },
        );
      }

      try {
        const content = new Uint8Array(await file.arrayBuffer());
        const attachments = await new JiraService().addAttachment(
          grant.issueKey,
          file.name,
          content,
          file.type || undefined,
        );
        return c.json(
          { issueKey: grant.issueKey, attachments },
          201,
          NO_STORE_HEADERS,
        );
      } catch (error) {
        logger.error("Jira attachment upload API failed", {
          issueKey: grant.issueKey,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        });
        return c.json(
          { error: "Jira attachment upload failed" },
          502,
          NO_STORE_HEADERS,
        );
      }
    },
  );
}
