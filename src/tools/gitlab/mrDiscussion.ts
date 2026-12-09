import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

const MrDiscussionSchema = z.object({
  project: z.string().describe(
    "Project path with namespace (e.g. 'my-org/my-app')",
  ),
  id: z.number().describe("Merge request IID"),
  body: z.string().describe("Comment body (Markdown supported)"),
  position: z.object({
    base_sha: z.string().describe(
      "base_commit_sha from getGitlabMergeRequestVersions",
    ),
    start_sha: z.string().describe(
      "start_commit_sha from getGitlabMergeRequestVersions",
    ),
    head_sha: z.string().describe(
      "head_commit_sha from getGitlabMergeRequestVersions",
    ),
    new_path: z.string().describe("File path in the new version"),
    old_path: z.string().optional().describe(
      "File path in the old version (defaults to new_path)",
    ),
    new_line: z.number().optional().describe(
      "Line number in the new file (for added/context lines)",
    ),
    old_line: z.number().optional().describe(
      "Line number in the old file (for removed lines)",
    ),
  }).optional().describe(
    "Omit to post a general MR comment. Provide to anchor the thread to a specific diff line.",
  ),
});

export const createGitlabMrDiscussionTool = createGitlabTool({
  name: "createGitlabMrDiscussion",
  description:
    "Create an inline discussion thread on a specific line of a GitLab merge request diff. " +
    "Requires the commit SHAs from getGitlabMergeRequestVersions (base_commit_sha, start_commit_sha, head_commit_sha). " +
    "Omit position to post a general (non-inline) discussion.",
  parameters: MrDiscussionSchema,
  readOnlyHint: false,
  execute: async (service, args) => {
    return await service.createMrDiscussion(args);
  },
});
