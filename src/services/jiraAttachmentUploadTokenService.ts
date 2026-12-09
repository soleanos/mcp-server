import { createHash, randomBytes } from "node:crypto";

export const JIRA_ATTACHMENT_UPLOAD_TOKEN_TTL_MS = 5 * 60 * 1000;

const MAX_ACTIVE_UPLOAD_TOKENS = 1_000;
const UPLOAD_TOKEN_BYTES = 32;

interface StoredUploadToken {
  issueKey: string;
  expiresAt: number;
}

export interface IssuedJiraAttachmentUploadToken {
  token: string;
  expiresAt: string;
}

export interface JiraAttachmentUploadGrant {
  issueKey: string;
}

export class JiraAttachmentUploadTokenService {
  private readonly tokens = new Map<string, StoredUploadToken>();

  issueToken(
    issueKey: string,
    now = Date.now(),
  ): IssuedJiraAttachmentUploadToken {
    const normalizedIssueKey = issueKey.trim();
    if (!normalizedIssueKey) {
      throw new Error("Jira issue key must not be empty");
    }

    this.removeExpiredTokens(now);
    if (this.tokens.size >= MAX_ACTIVE_UPLOAD_TOKENS) {
      throw new Error("Too many active Jira attachment upload tokens");
    }

    let token: string;
    let digest: string;
    do {
      token = randomBytes(UPLOAD_TOKEN_BYTES).toString("base64url");
      digest = this.hashToken(token);
    } while (this.tokens.has(digest));

    const expiresAt = now + JIRA_ATTACHMENT_UPLOAD_TOKEN_TTL_MS;
    this.tokens.set(digest, { issueKey: normalizedIssueKey, expiresAt });

    return {
      token,
      expiresAt: new Date(expiresAt).toISOString(),
    };
  }

  hasValidToken(token: string, now = Date.now()): boolean {
    const digest = this.getTokenDigest(token);
    if (!digest) return false;

    const stored = this.tokens.get(digest);
    if (!stored) return false;
    if (stored.expiresAt <= now) {
      this.tokens.delete(digest);
      return false;
    }
    return true;
  }

  consumeToken(
    token: string,
    now = Date.now(),
  ): JiraAttachmentUploadGrant | undefined {
    const digest = this.getTokenDigest(token);
    if (!digest) return undefined;

    const stored = this.tokens.get(digest);
    if (!stored) return undefined;
    this.tokens.delete(digest);
    if (stored.expiresAt <= now) return undefined;

    return { issueKey: stored.issueKey };
  }

  private removeExpiredTokens(now: number): void {
    for (const [digest, stored] of this.tokens) {
      if (stored.expiresAt <= now) this.tokens.delete(digest);
    }
  }

  private getTokenDigest(token: string): string | undefined {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return undefined;
    return this.hashToken(token);
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}

export const jiraAttachmentUploadTokenService =
  new JiraAttachmentUploadTokenService();
