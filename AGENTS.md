# MCP Server Copilot Instructions

## Architecture Overview

**Model Context Protocol (MCP) server** built with Node.js 24, Hono, and MCP
TypeScript SDK v2. It provides tools and prompts for code development workflows
and integrates with **GitHub**, **GitLab**, **Jira**, and **SonarQube** via
OAuth authentication and token headers.

**Key Components:**

- `src/core/` - Hono server orchestration, configuration, integrated SSO proxy
- `src/services/` - GitHub, GitLab, Jira, SonarQube, logging API clients
- `src/tools/` - MCP tools (github/, gitlab/, jira/, sonar/)
- `src/prompts/` - Template-based prompts (*.md files)
- `src/auth/` - OAuth flow

## Development Commands

```bash
pnpm run dev                 # Hot-reload development server
pnpm run build               # Type-check the server
pnpm run start               # Run production server
pnpm run lint                # ESLint and TypeScript checks
pnpm run test                # Run the Vitest suite
```

`pnpm run dev` uses Node's native TypeScript type stripping and starts the SSO
proxy automatically when `proxy.enabled` is set in `config-dev.json`. There is
no separate `pnpm run proxy` command.

**Config:** `src/config/config-dev.json` (dev), `src/config/config-prod.json` (prod)
**Environment:** `PORT`, `PUBLIC_URL`, `NODE_ENV`, `LOG_LEVEL`, `GITHUB_API_URL`, `GITHUB_TOKEN`, `GITLAB_URL`, `SONAR_URL`, `JIRA_URL`, `OAUTH_ENABLED`, `OAUTH_CLIENT_ID`, `OAUTH_CLIENT_SECRET`, `PROXY_ENABLED`, `PROXY_PORT`, `PROXY_PORTAL_URL`, `PROXY_JIRA_URL`, `PROXY_SSO_LOGIN_HOSTS`

## Tool Creation Pattern

Use factory from `src/tools/genericTool.ts`:

```typescript
export const myTool = createGenericTool({
  name: "toolName",
  description: "Description",
  parameters: z.object({/* zod schema */}),
  execute: async (args, context) => {
    const user = getAuthenticatedUser(context.authInfo);
    return "result";
  },
});
```

**GitHub tools:** Use `createGithubTool` from `github/githubTool.ts` **Gitlab tools:** Use `createGitlabTool` from `gitlab/gitlabTool.ts` **Jira
tools:** Use `createJiraTool` from `jira/jiraTool.ts` **Sonar tools:** Use
`createSonarTool` from `sonar/sonarTool.ts`

## Available Tools

**GitHub (prefix: `mcp_local_`):**

- PR: `listGithubPullRequests`, `getGithubPullRequest`, `getGithubPullRequestDiff`, `commentGithubPullRequest`
- Issues: `listGithubIssues`, `createGithubIssue`
- Actions: `getGithubWorkflowRuns`

**Gitlab (prefix: `mcp_local_`):**

- MR: `listGitlabMergeRequests`, `getGitlabPullRequest`, `getGitlabPullRequestDiff`,
  `commentGitlabPullRequest`
- MR reviews: `createGitlabMrDiscussion`,
  `getGitlabMergeRequestOpenDiscussions`, `resolveGitlabMrDiscussion`,
  `getGitlabMergeRequestVersions`, `getGitlabMergeRequestVersionDiff`
- Pipelines: `getGitlabPipelineStatus`
- Issues: `createGitlabIssue`, `editGitlabIssue`, `getGitlabIssue`,
  `listGitlabIssues`
- Artifacts: `cleanGitlabProjectArtifacts` (requires explicit confirmation)

**Jira (prefix: `mcp_local_`):**

- Issues: `getJiraIssue`, `searchJiraIssues`, `createJiraIssue`, `updateJiraIssue`, `addJiraComment`
- Attachments: `getJiraAttachment`, `addJiraAttachment`

**SonarQube (prefix: `mcp_local_`):**

- `sonarProjectInfo`, `sonarStatus`, `sonarCoverage`, `sonarIssueDetails`

## Available Prompts

Launch in VS Code with `/` syntax:

1. **`/review`** - Code review with scoring (French) -
   [See example MR](https://gitlab.example.com/project/-/merge_requests/1)
   - Pass code snippet as argument
   - Returns structured feedback with before/after snippets

2. **`/git-commit-message`** - Generate Conventional Commits message
   - Use with `get_changed_files` tool to get git diff
   - Returns formatted commit message (feat/fix/chore/etc.)

3. **`/dormeter`** - Evaluate Jira User Story readiness (French)
   - Pass Jira issue content (copy from Jira ticket)
   - Returns effort, clarity, readiness assessment

4. **`/create-agentsmd`** - Generate AGENTS.md documentation
   - No arguments needed (analyzes codebase)

**Template syntax:** Prompts use `${args.variableName}` for dynamic content.

## Prompt Template System

Create prompts in `src/prompts/*.md`:

```markdown
---
description: "Prompt description"
mode: "agent"
---

Prompt content with ${args.variableName} substitution.
```

Arguments auto-extracted via `/\$\{args\.(\w+)\}/g`. Auto-registered at startup.

## File Organization

```
src/
├── core/          server.ts, config.ts, proxy.ts
├── auth/          authService.ts (OAuth)
├── services/      githubService.ts, gitlabService.ts, jiraService.ts, sonarService.ts, loggerService.ts
├── tools/
│   ├── github/    prList, prGet, prDiff, prComment, issueList, issueCreate, workflowRuns
│   ├── gitlab/    mrList, prGet/Diff/Comment, mrDiscussion, mrOpenDiscussions, mrResolveDiscussion, mrVersions, pipelineStatus, issueCreate/Edit/Get/List, artifactCleanup
│   ├── jira/      issueGet, issueSearch, issueCreate, issueUpdate, issueAddComment, attachmentGet, attachmentAdd
│   └── sonar/     projectInfo, status, coverage, issues
├── prompts/       *.md (git-commit-message, review, dormeter, create-agentsmd)
└── config/        config-dev.json, config-prod.json
```

## Integration Points

**GitHub API:**

- Bearer token auth via `getAuthenticatedUser(context.authInfo).github_token` (from `X-GitHub-Token` header) or `GITHUB_TOKEN` env var
- Endpoint base: `GITHUB_API_URL` (defaults to `https://api.github.com`)

**GitLab API:**

- Bearer token auth via `getAuthenticatedUser(context.authInfo).token`
- Endpoint: `/api/v4/projects/{id}/merge_requests`
- Supports URL-encoded paths and numeric IDs

**SonarQube API:**

- Token auth via `getAuthenticatedUser(context.authInfo).sonar_token` (from
  `X-Sonar-Token` header)
- Endpoints: `/api/measures/component`, `/api/qualitygates/project_status`

**MCP SDK:**

- `@modelcontextprotocol/server` ^2.0.0
- `@modelcontextprotocol/hono` ^2.0.0 with Hono
- Pino logger and Zod ^4.5.4 validation

## Authentication

OAuth discovery and registration routes are hosted by the MCP server on port
`3000`. Each MCP request is authenticated against GitLab; its identity and
tokens are passed to tool handlers through `mcpContext.http?.authInfo`.

## Docker Deployment

Multi-stage Node 24 Alpine build. The build installs dependencies with pnpm,
runs `pnpm run build`, and starts the server through Node TypeScript stripping.
**Important:** `src/prompts/` is copied separately because it is loaded at
runtime.

## Tool Naming Convention

All tools prefixed with `mcp_local_` when invoked from MCP clients. Example:
Internal `getGitlabMergeRequest` → MCP call `mcp_local_getGitlabMergeRequest`

## Proxy Server

`proxy.ts` is started by `pnpm run dev` when enabled and provides authenticated
GitLab/SonarQube/Jira access:

- Port 8123, browser-based SSO login via Playwright using installed Microsoft
  Edge (`msedge`)
- Caches session cookies in `.portal-cookie` (GitLab + SonarQube) and
  `.jira-cookie` (Jira); delete to force re-login
- Supports 10-minute login timeout for MFA phone approval
- Uses Microsoft Edge already installed on the machine; no Playwright browser
  installation needed
- Config: `proxy.enabled`, `portalUrl`, `jiraUrl`, and optional `ssoLoginHosts` in `config-dev.json` (or `PROXY_*` env vars)

## Logging

**Dev:** pino-pretty (colorized), **Prod:** JSON logs **Config:** LOG_LEVEL env
var (debug|info|warn|error|fatal)
