import { z } from "zod";
import { createGitlabTool } from "./gitlabTool.ts";

const CleanProjectArtifactsSchema = z.object({
  project: z.string().describe(
    "The project ID or path with namespace, for example group/project",
  ),
  confirm: z.boolean().default(false).describe(
    "Set to true to schedule deletion. Without explicit confirmation, no artifact is deleted.",
  ),
});

export const cleanGitlabProjectArtifactsTool = createGitlabTool({
  name: "cleanGitlabProjectArtifacts",
  description:
    "Schedule deletion of all deletable job artifacts in a GitLab project. " +
    "GitLab performs the cleanup asynchronously, keeps artifacts from the latest " +
    "successful pipeline of each ref by default, and never deletes job logs. " +
    "Call with confirm=true only after checking the project identifier.",
  parameters: CleanProjectArtifactsSchema,
  readOnlyHint: false,
  execute: async (service, args) => {
    if (!args.confirm) {
      return {
        status: "confirmation_required",
        project: args.project,
        message:
          "No artifacts were deleted. Call this tool again with confirm=true after verifying the project identifier.",
      };
    }

    return await service.deleteAllProjectArtifacts(args.project);
  },
});
