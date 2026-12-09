import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

const PrDiffSchema = z.object({
  project: z.string().describe("Project path with namespace"),
  id: z.number().describe("Merge request IID"),
});

export const getGitlabPrDiffTool = createGitlabTool({
  name: "getGitlabPullRequestDiff",
  description:
    "Get the full diff of a GitLab merge request (all changes since branch creation). " +
    "To review only the changes introduced by the latest push, use " +
    "getGitlabMergeRequestVersions + getGitlabMergeRequestVersionDiff instead.",
  parameters: PrDiffSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return { diff: await service.getPullRequestDiff(args) };
  },
});
