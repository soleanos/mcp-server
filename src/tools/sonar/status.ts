import { z } from "zod";
import { createSonarTool } from "./sonarTool.ts";

// Unified schema for status operations
const sonarStatusSchema = z.object({
  projectKey: z.string().describe(
    "SonarQube project key or Gitlab path (e.g. 'my-org/my-app'). Slash variants are auto-resolved.",
  ),
  branch: z.string().optional().describe(
    "Branch name (mutually exclusive with pullRequest)",
  ),
  pullRequest: z.string().optional().describe(
    "Pull request / MR IID (mutually exclusive with branch)",
  ),
  operation: z.enum(["status", "list", "listAll"]).optional().default("status")
    .describe(
      "status: quality gate + metrics | list: branches or PRs | listAll: both",
    ),
});

export const sonarStatusTool = createSonarTool({
  name: "sonarStatus",
  description:
    "Return SonarQube quality gate status and metrics for a branch or pull request. Accepts a Gitlab-style path as projectKey.",
  parameters: sonarStatusSchema,
  execute: async (service, args) => {
    const { projectKey, branch, pullRequest, operation } = args;

    switch (operation) {
      case "listAll": {
        const allData = await service.listAll(projectKey);
        return allData;
      }

      case "list": {
        if (pullRequest !== undefined) {
          const pullRequests = await service.listPullRequests(projectKey);
          return { pullRequests };
        }

        const branches = await service.listBranches(projectKey);
        return { branches };
      }

      case "status":
      default: {
        if (pullRequest) {
          const prStatus = await service.getPullRequestStatus({
            projectKey,
            pullRequest,
          });
          return prStatus;
        } else {
          const branchStatus = await service.getBranchStatus({
            projectKey,
            branch,
          });
          return branchStatus;
        }
      }
    }
  },
});
