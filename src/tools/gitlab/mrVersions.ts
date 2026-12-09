import { z } from "zod";
import { createGitlabTool, GitlabPrSchema } from "./gitlabTool.ts";

const MrVersionDiffSchema = z.object({
  project: z.string().describe("Project path with namespace"),
  id: z.number().describe("Merge request IID"),
  version_id: z.number().describe(
    "Diff version ID (from getGitlabMergeRequestVersions)",
  ),
});

/**
 * Lists all diff versions for a merge request.
 * Each push to the source branch creates a new version.
 * The first element is the most recent version.
 */
export const getGitlabMrVersionsTool = createGitlabTool({
  name: "getGitlabMergeRequestVersions",
  description: "List all diff versions of a GitLab merge request. " +
    "Each push to the source branch creates a new version. " +
    "Returns versions ordered newest-first, each with id, head_commit_sha, base_commit_sha and created_at. " +
    "Use the version id with getGitlabMergeRequestVersionDiff to get only the incremental diff for that push.",
  parameters: GitlabPrSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return { versions: await service.getMergeRequestVersions(args) };
  },
});

/**
 * Returns the diff for a specific MR diff version (i.e. what changed in one push).
 */
export const getGitlabMrVersionDiffTool = createGitlabTool({
  name: "getGitlabMergeRequestVersionDiff",
  description:
    "Get the incremental diff for a specific merge request diff version. " +
    "Use getGitlabMergeRequestVersions first to obtain the version id. " +
    "This returns only the changes introduced in that single push, not the entire MR diff.",
  parameters: MrVersionDiffSchema,
  readOnlyHint: true,
  execute: async (service, args) => {
    return {
      diff: await service.getMergeRequestVersionDiff(args, args.version_id),
    };
  },
});
