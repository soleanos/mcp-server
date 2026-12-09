import { z } from "zod";
import { configManager } from "../../core/config.ts";
import { JIRA_ATTACHMENT_UPLOAD_PATH } from "../../core/apiRoutes.ts";
import { MAX_JIRA_ATTACHMENT_BYTES } from "../../services/jiraService.ts";
import { jiraAttachmentUploadTokenService } from "../../services/jiraAttachmentUploadTokenService.ts";
import { createJiraTool } from "./jiraTool.ts";

const AddAttachmentSchema = z.object({
  issueKey: z.string().trim().min(1).describe(
    "Jira issue key (e.g. 'PROJ-123')",
  ),
});

export const addJiraAttachmentTool = createJiraTool({
  name: "addJiraAttachment",
  description:
    "Create a one-time upload token for attaching a file to a Jira issue. The token expires after 5 minutes and is restricted to the issue key. Use the returned URL and bearer token to POST one multipart file in the 'file' field.",
  parameters: AddAttachmentSchema,
  readOnlyHint: false,
  logArgs: ({ issueKey }) => ({ issueKey }),
  execute: (_service, args) => {
    const issued = jiraAttachmentUploadTokenService.issueToken(args.issueKey);
    const uploadUrl = new URL(
      JIRA_ATTACHMENT_UPLOAD_PATH,
      configManager.getServerConfig().publicUrl,
    ).toString();

    return Promise.resolve({
      uploadUrl,
      uploadToken: issued.token,
      expiresAt: issued.expiresAt,
      method: "POST",
      formField: "file",
      maxFileBytes: MAX_JIRA_ATTACHMENT_BYTES,
    });
  },
});
