import { configManager } from "../core/config.ts";
import { BaseService } from "./baseService.ts";

// ============================================================================
// Types
// ============================================================================

export interface JiraIssueFields extends Record<string, unknown> {
  summary?: string;
  description?: string;
  status?: { name: string };
  assignee?: { displayName: string; emailAddress: string };
  reporter?: { displayName: string; emailAddress: string };
  priority?: { name: string };
  issuetype?: { name: string };
  project?: { key: string; name: string };
  labels?: string[];
  components?: { name: string }[];
  fixVersions?: { name: string }[];
  created?: string;
  updated?: string;
  resolutiondate?: string;
  comment?: { total: number; comments: JiraComment[] };
  attachment?: JiraAttachment[];
}

export interface JiraIssue extends Record<string, unknown> {
  id: string;
  key: string;
  self: string;
  fields: JiraIssueFields;
}

export interface JiraSearchResult extends Record<string, unknown> {
  total: number;
  startAt: number;
  maxResults: number;
  issues: JiraIssue[];
}

export interface JiraComment extends Record<string, unknown> {
  id: string;
  body: string;
  author: { displayName: string; emailAddress: string };
  created: string;
  updated: string;
}

export interface JiraAttachment extends Record<string, unknown> {
  id: string;
  self?: string;
  filename: string;
  author?: { displayName?: string; emailAddress?: string };
  created?: string;
  size: number;
  mimeType: string;
  content: string;
  thumbnail?: string;
}

export interface JiraAttachmentData {
  attachment: JiraAttachment;
  content: Uint8Array;
  mimeType: string;
}

export const MAX_JIRA_ATTACHMENT_BYTES = 10 * 1024 * 1024;

// ============================================================================
// Service
// ============================================================================

export class JiraService extends BaseService {
  private readonly baseUrl: string;

  constructor() {
    super();
    this.baseUrl = configManager.getJiraUrl();
  }

  private get headers(): HeadersInit {
    return {
      "Content-Type": "application/json",
      "Accept": "application/json",
    };
  }

  private async parseJsonResponse<T>(
    res: Response,
    operation: string,
  ): Promise<T> {
    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      const body = await res.text();
      throw new Error(
        `Jira ${operation} returned non-JSON content (${
          contentType || "unknown content type"
        }): ${body.slice(0, 500)}`,
      );
    }
    return await res.json() as T;
  }

  async searchIssues(
    jql: string,
    fields: string[] = [
      "summary",
      "status",
      "assignee",
      "priority",
      "issuetype",
      "labels",
      "created",
      "updated",
    ],
    maxResults = 50,
    startAt = 0,
  ): Promise<JiraSearchResult> {
    const params = new URLSearchParams({
      jql,
      maxResults: String(maxResults),
      startAt: String(startAt),
      fields: fields.join(","),
    });
    const url = `${this.baseUrl}/rest/api/2/search?${params.toString()}`;
    const res = await this.fetchData(url, { headers: this.headers }, 15_000);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Jira search failed (${String(res.status)}): ${body}`);
    }
    return this.parseJsonResponse<JiraSearchResult>(res, "search");
  }

  async getIssue(
    issueKey: string,
    fields: string[] = [],
  ): Promise<JiraIssue> {
    const params = fields.length > 0 ? `?fields=${fields.join(",")}` : "";
    const url = `${this.baseUrl}/rest/api/2/issue/${issueKey}${params}`;
    const res = await this.fetchData(url, { headers: this.headers }, 10_000);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Jira getIssue failed (${String(res.status)}): ${body}`);
    }
    return this.parseJsonResponse<JiraIssue>(res, "getIssue");
  }

  async getAttachment(attachmentId: string): Promise<JiraAttachmentData> {
    const metadataUrl = `${this.baseUrl}/rest/api/2/attachment/${
      encodeURIComponent(attachmentId)
    }`;
    const metadataRes = await this.fetchData(
      metadataUrl,
      { headers: this.headers },
      10_000,
    );
    if (!metadataRes.ok) {
      const body = await metadataRes.text();
      throw new Error(
        `Jira getAttachment metadata failed (${
          String(metadataRes.status)
        }): ${body}`,
      );
    }

    const attachment = await this.parseJsonResponse<JiraAttachment>(
      metadataRes,
      "getAttachment metadata",
    );
    if (!attachment.content) {
      throw new Error(
        `Jira attachment ${attachmentId} has no content URL`,
      );
    }
    if (
      Number.isFinite(attachment.size) &&
      attachment.size > MAX_JIRA_ATTACHMENT_BYTES
    ) {
      throw new Error(
        `Jira attachment ${attachmentId} exceeds the ${
          String(
            MAX_JIRA_ATTACHMENT_BYTES,
          )
        } byte limit`,
      );
    }

    const contentUrl = this.resolveAttachmentContentUrl(attachment.content);
    const contentRes = await this.fetchData(
      contentUrl,
      { headers: { Accept: attachment.mimeType || "*/*" } },
      30_000,
    );
    if (!contentRes.ok) {
      const body = await contentRes.text();
      throw new Error(
        `Jira getAttachment content failed (${
          String(contentRes.status)
        }): ${body}`,
      );
    }

    const contentLength = Number.parseInt(
      contentRes.headers.get("content-length") ?? "",
      10,
    );
    if (
      Number.isFinite(contentLength) &&
      contentLength > MAX_JIRA_ATTACHMENT_BYTES
    ) {
      await contentRes.body?.cancel();
      throw new Error(
        `Jira attachment ${attachmentId} exceeds the ${
          String(
            MAX_JIRA_ATTACHMENT_BYTES,
          )
        } byte limit`,
      );
    }

    const content = await this.readResponseBytes(
      contentRes,
      MAX_JIRA_ATTACHMENT_BYTES,
    );
    const responseMimeType = contentRes.headers.get("content-type")
      ?.split(";", 1)[0]
      ?.trim();

    return {
      attachment,
      content,
      mimeType: responseMimeType || attachment.mimeType ||
        "application/octet-stream",
    };
  }

  async addAttachment(
    issueKey: string,
    filename: string,
    content: Uint8Array,
    mimeType = "application/octet-stream",
  ): Promise<JiraAttachment[]> {
    if (!issueKey.trim()) {
      throw new Error("Jira issue key must not be empty");
    }
    if (!filename.trim()) {
      throw new Error("Jira attachment filename must not be empty");
    }
    if (content.byteLength === 0) {
      throw new Error("Jira attachment content must not be empty");
    }
    if (content.byteLength > MAX_JIRA_ATTACHMENT_BYTES) {
      throw new Error(
        `Jira attachment exceeds the ${
          String(MAX_JIRA_ATTACHMENT_BYTES)
        } byte limit`,
      );
    }

    const url = `${this.baseUrl}/rest/api/2/issue/${
      encodeURIComponent(issueKey.trim())
    }/attachments`;
    const formData = new FormData();
    const fileContent = Uint8Array.from(content);
    formData.append(
      "file",
      new Blob([fileContent], { type: mimeType }),
      filename,
    );

    const res = await this.fetchData(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "X-Atlassian-Token": "no-check",
      },
      body: formData,
    }, 30_000);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `Jira addAttachment failed (${String(res.status)}): ${body}`,
      );
    }
    return this.parseJsonResponse<JiraAttachment[]>(res, "addAttachment");
  }

  private resolveAttachmentContentUrl(contentUrl: string): string {
    const baseUrl = new URL(this.baseUrl);
    const sourceUrl = new URL(contentUrl, this.baseUrl);
    if (sourceUrl.origin === baseUrl.origin) return sourceUrl.toString();

    const basePath = baseUrl.pathname.replace(/\/+$/, "");
    const sourcePath = sourceUrl.pathname;
    const path = sourcePath === basePath ||
        sourcePath.startsWith(`${basePath}/`)
      ? sourcePath
      : `${basePath}${
        sourcePath.startsWith("/") ? sourcePath : `/${sourcePath}`
      }`;

    return `${baseUrl.origin}${path}${sourceUrl.search}`;
  }

  private async readResponseBytes(
    response: Response,
    maxBytes: number,
  ): Promise<Uint8Array> {
    if (!response.body) return new Uint8Array();

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const result = await reader.read();
        if (result.done) break;

        totalBytes += result.value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          throw new Error(
            `Jira attachment exceeds the ${String(maxBytes)} byte limit`,
          );
        }
        chunks.push(result.value);
      }
    } finally {
      reader.releaseLock();
    }

    const content = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      content.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return content;
  }

  async updateIssue(
    issueKey: string,
    fields: Record<string, unknown>,
  ): Promise<void> {
    const url = `${this.baseUrl}/rest/api/2/issue/${issueKey}`;
    const res = await this.fetchData(url, {
      method: "PUT",
      headers: this.headers,
      body: JSON.stringify({ fields }),
    }, 10_000);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `Jira updateIssue failed (${String(res.status)}): ${body}`,
      );
    }
  }

  async createIssue(
    projectKey: string,
    issueType: string,
    summary: string,
    description?: string,
    assignee?: string,
    priority?: string,
    labels?: string[],
    customFields?: Record<string, unknown>,
  ): Promise<JiraIssue> {
    const url = `${this.baseUrl}/rest/api/2/issue`;
    const fields: Record<string, unknown> = {
      project: { key: projectKey },
      issuetype: { name: issueType },
      summary,
    };
    if (description !== undefined) fields["description"] = description;
    if (assignee !== undefined) fields["assignee"] = { name: assignee };
    if (priority !== undefined) fields["priority"] = { name: priority };
    if (labels !== undefined) fields["labels"] = labels;
    if (customFields) Object.assign(fields, customFields);

    const res = await this.fetchData(url, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({ fields }),
    }, 10_000);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(
        `Jira createIssue failed (${String(res.status)}): ${body}`,
      );
    }
    return this.parseJsonResponse<JiraIssue>(res, "createIssue");
  }

  async addComment(
    issueKey: string,
    body: string,
  ): Promise<JiraComment> {
    const url = `${this.baseUrl}/rest/api/2/issue/${issueKey}/comment`;
    const res = await this.fetchData(url, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({ body }),
    }, 10_000);
    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `Jira addComment failed (${String(res.status)}): ${text}`,
      );
    }
    return this.parseJsonResponse<JiraComment>(res, "addComment");
  }

  async transitionIssue(issueKey: string, statusName: string): Promise<void> {
    const transUrl = `${this.baseUrl}/rest/api/2/issue/${issueKey}/transitions`;
    const transRes = await this.fetchData(
      transUrl,
      { headers: this.headers },
      10_000,
    );
    if (!transRes.ok) {
      const body = await transRes.text();
      throw new Error(
        `Failed to get transitions (${String(transRes.status)}): ${body}`,
      );
    }
    const transData = await this.parseJsonResponse<{
      transitions: { id: string; name: string }[];
    }>(transRes, "getTransitions");
    const transition = transData.transitions.find(
      (t) => t.name.toLowerCase() === statusName.toLowerCase(),
    );
    if (!transition) {
      const available = transData.transitions.map((t) => t.name).join(", ");
      throw new Error(
        `No transition named '${statusName}' found. Available: ${available}`,
      );
    }
    const doTransRes = await this.fetchData(transUrl, {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({ transition: { id: transition.id } }),
    }, 10_000);
    if (!doTransRes.ok) {
      const body = await doTransRes.text();
      throw new Error(
        `Transition failed (${String(doTransRes.status)}): ${body}`,
      );
    }
  }
}
