import { z } from "zod";
import { createSonarTool } from "./sonarTool.ts";

// Unified schema for issue operations
const sonarIssuesSchema = z.object({
  projectKey: z.string().describe(
    "SonarQube project key or Gitlab path (e.g. 'my-org/my-app'). Slash variants are auto-resolved.",
  ),
  branch: z.string().optional().describe(
    "Branch name (mutually exclusive with pullRequest)",
  ),
  pullRequest: z.string().optional().describe(
    "Pull request / MR IID (mutually exclusive with branch)",
  ),
  issueType: z.enum([
    "bugs",
    "vulnerabilities",
    "codeSmells",
    "securityHotspots",
    "all",
  ]).optional().default("all").describe(
    "Filter by issue type (default: all types)",
  ),
  pageSize: z.number().optional().default(50).describe("pageSize"),
  pageIndex: z.number().optional().default(1).describe("pageIndex"),
  severities: z.array(z.enum(["INFO", "MINOR", "MAJOR", "CRITICAL", "BLOCKER"]))
    .optional().describe("severities"),
  statuses: z.array(
    z.enum(["OPEN", "CONFIRMED", "REOPENED", "RESOLVED", "CLOSED"]),
  ).optional().describe("statuses"),
});

export const sonarIssuesDetailsTool = createSonarTool({
  name: "sonarIssueDetails",
  description:
    "Return SonarQube issues (bugs, vulnerabilities, code smells, hotspots) for a branch or pull request. Filter by severities=['BLOCKER','CRITICAL'] for review-relevant issues. Accepts a Gitlab-style path as projectKey.",
  parameters: sonarIssuesSchema,
  execute: async (service, args) => {
    const { issueType, ...searchParams } = args;

    switch (issueType) {
      case "bugs": {
        const bugs = await service.getBugs(searchParams);
        return bugs;
      }

      case "vulnerabilities": {
        const vulnerabilities = await service.getVulnerabilities(searchParams);
        return vulnerabilities;
      }

      case "codeSmells": {
        const codeSmells = await service.getCodeSmells(searchParams);
        return codeSmells;
      }

      case "securityHotspots": {
        const hotspots = await service.getSecurityHotspots(searchParams);
        return hotspots;
      }

      case "all":
      default: {
        // Get all issue types
        const [bugs, vulnerabilities, codeSmells, securityHotspots] =
          await Promise.all([
            service.getBugs(searchParams),
            service.getVulnerabilities(searchParams),
            service.getCodeSmells(searchParams),
            service.getSecurityHotspots(searchParams),
          ]);

        return {
          bugs,
          vulnerabilities,
          codeSmells,
          securityHotspots,
          summary: {
            totalBugs: bugs.total,
            totalVulnerabilities: vulnerabilities.total,
            totalCodeSmells: codeSmells.total,
            totalSecurityHotspots: securityHotspots.total,
            grandTotal: bugs.total + vulnerabilities.total +
              codeSmells.total + securityHotspots.total,
          },
        };
      }
    }
  },
});
