import { z } from "zod";
import { createSonarTool } from "./sonarTool.ts";

const projectInfoSchema = z.object({
  projectKey: z.string().optional().describe(
    "Exact SonarQube project key (e.g. 'my-org:my-app'). Leave empty when using operation=search.",
  ),
  query: z.string().optional().describe(
    "Text search query for operation=search. Matches project key and name substrings.",
  ),
  operation: z.enum(["get", "search"]).optional().default("get").describe(
    "get: fetch by exact projectKey | search: find projects whose key or name contains `query`. " +
      "Use search first when the exact Sonar project key is unknown (e.g. given only a Gitlab path like 'my-org/my-app').",
  ),
});

export const getProjectInfoTool = createSonarTool({
  name: "sonarProjectInfo",
  description:
    "Return SonarQube project metadata. Use operation=search with a name/path fragment to discover the exact project key before calling other Sonar tools.",
  parameters: projectInfoSchema,
  execute: async (service, args) => {
    if (args.operation === "search") {
      if (!args.query?.trim()) {
        throw new Error("query is required for operation=search");
      }
      const results = await service.searchProjects(args.query);
      return { projects: results };
    }

    if (!args.projectKey?.trim()) {
      throw new Error("projectKey is required for operation=get");
    }
    return await service.getProject(args.projectKey);
  },
});
