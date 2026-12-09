import { expect, test } from "vitest";
import { StaticToolLoader } from "./loader.ts";

test("static tool loader exposes the Jira attachment upload tool", async () => {
  const tools = await new StaticToolLoader().load();

  expect(tools.some((tool) => tool.name === "addJiraAttachment")).toBe(true);
});

test("static tool loader exposes the new GitLab MR list and pipeline status tools", async () => {
  const tools = await new StaticToolLoader().load();

  expect(tools.some((tool) => tool.name === "listGitlabMergeRequests")).toBe(
    true,
  );
  expect(tools.some((tool) => tool.name === "getGitlabPipelineStatus")).toBe(
    true,
  );
});

test("static tool loader exposes all 7 GitHub tools", async () => {
  const tools = await new StaticToolLoader().load();
  const names = new Set(tools.map((tool) => tool.name));

  for (
    const expected of [
      "listGithubPullRequests",
      "getGithubPullRequest",
      "getGithubPullRequestDiff",
      "commentGithubPullRequest",
      "listGithubIssues",
      "createGithubIssue",
      "getGithubWorkflowRuns",
    ]
  ) {
    expect(names.has(expected)).toBe(true);
  }
});
