import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { logger } from "../services/loggerService.ts";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/server";

export interface PromptArgument {
  name: string;
  description: string;
  required: boolean;
  type?: string;
}

export interface PromptMetadata {
  name: string;
  description: string;
  arguments: PromptArgument[];
  content: string;
  argumentNames: string[];
}

export interface PromptLoader {
  load(): Promise<PromptMetadata[]>;
}

/**
 * Parses template variables from prompt content
 */
export const PromptParser = {
  /**
   * Extracts argument names from prompt content using template syntax ${args.argName}
   */
  extractArgumentNames(content: string): string[] {
    const argMatches = [...content.matchAll(/\$\{args\.(\w+)\}/g)];
    return Array.from(new Set(argMatches.map((match) => match[1])));
  },

  /**
   * Substitutes template variables in prompt content with provided arguments
   */
  substituteArguments(
    content: string,
    argumentNames: string[],
    args: Record<string, string | undefined>,
  ): string {
    let result = content;

    for (const argName of argumentNames) {
      const regex = new RegExp(String.raw`\$\{args\.${argName}\}`, "g");
      result = result.replace(regex, args[argName] ?? "");
    }

    return result;
  },

  /**
   * Extracts description from YAML frontmatter or markdown content
   */
  extractDescription(content: string, filename: string): string {
    const lines = content.split("\n");

    // Check if content starts with YAML frontmatter
    if (lines[0]?.trim() === "---") {
      const endIndex = lines.findIndex((line, index) =>
        index > 0 && line.trim() === "---"
      );

      if (endIndex > 0) {
        const frontmatterLines = lines.slice(1, endIndex);

        const descriptionRegex =
          /^description:\s*(?:"([^"]*)"|'([^']*)'|([^"'#\r\n]+))/;
        for (const line of frontmatterLines) {
          const match = descriptionRegex.exec(line);
          if (match) {
            const description = match[1] || match[2] || match[3] || "";
            return description.trim();
          }
        }
      }
    }

    // Fallback to first heading
    const firstHeading = lines.find((line) => line.startsWith("#"));
    if (firstHeading) {
      return firstHeading.replace(/^#+\s*/, "").trim();
    }

    // Fallback to first non-empty line or filename
    const firstLine = lines.find((line) => line.trim().length > 0);
    return firstLine?.trim() ?? `Prompt loaded from ${filename}`;
  },

  /**
   * Creates argument definitions with better descriptions based on context
   */
  createArgumentsList(argumentNames: string[]): PromptArgument[] {
    return argumentNames.map((argName) => ({
      name: argName,
      description: `The ${argName} parameter for the prompt`,
      required: true,
      type: "string",
    }));
  },
};

/**
 * File-based prompt loader that reads markdown files from a directory
 */
export class FilePromptLoader implements PromptLoader {
  private readonly promptsDir: string;

  constructor(promptsDir: string) {
    this.promptsDir = promptsDir;
  }

  load(): Promise<PromptMetadata[]> {
    const prompts: PromptMetadata[] = [];

    try {
      if (!existsSync(this.promptsDir)) {
        logger.warn(`Prompts directory ${this.promptsDir} does not exist`);
        return Promise.resolve(prompts);
      }

      const files = readdirSync(this.promptsDir);
      const markdownFiles = files.filter((file) => file.endsWith(".md"));

      if (markdownFiles.length === 0) {
        logger.warn(`No markdown files found in ${this.promptsDir}`);
        return Promise.resolve(prompts);
      }

      for (const file of markdownFiles) {
        const promptMetadata = this.loadPromptFile(file);
        if (promptMetadata) {
          logger.info(
            `Loaded prompt "${promptMetadata.name}" from file ${file}`,
          );
          prompts.push(promptMetadata);
        }
      }
    } catch (error) {
      logger.error(`Error loading prompts from ${this.promptsDir}:`, { error });
    }
    return Promise.resolve(prompts);
  }

  /**
   * Loads and parses a single prompt file
   */
  private loadPromptFile(filename: string): PromptMetadata | null {
    try {
      const filePath = join(this.promptsDir, filename);
      let content = readFileSync(filePath, "utf-8");

      const name = filename.replace(/\.md$/, "");
      const description = PromptParser.extractDescription(content, filename);
      const argumentNames = PromptParser.extractArgumentNames(content);
      const arguments_ = PromptParser.createArgumentsList(argumentNames);

      // Extract content after YAML frontmatter if present
      const frontmatterMatch = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/
        .exec(content);
      if (frontmatterMatch) {
        content = frontmatterMatch[2].trim();
      }

      return {
        name,
        description,
        arguments: arguments_,
        content: content,
        argumentNames,
      };
    } catch (error) {
      logger.error(`Failed to load prompt file ${filename}:`, { error });
      return null;
    }
  }
}

/**
 * Registry for managing prompt loaders and caching
 */
export class PromptRegistry {
  private readonly prompts = new Map<string, PromptMetadata>();
  private readonly loaders: PromptLoader[] = [];

  addLoader(loader: PromptLoader): void {
    this.loaders.push(loader);
  }

  async loadAll(): Promise<void> {
    this.prompts.clear();

    for (const loader of this.loaders) {
      try {
        const loadedPrompts = await loader.load();
        for (const prompt of loadedPrompts) {
          this.prompts.set(prompt.name, prompt);
        }
      } catch (error) {
        logger.error("Failed to load prompts from loader:", { error });
      }
    }
  }

  /**
   * Registers all loaded prompts with the MCP server
   * @param server The MCP server instance
   */
  registerAll(server: McpServer): void {
    // Register prompts with MCP server
    for (const promptMetadata of this.prompts.values()) {
      // Build zod schema for prompt arguments
      const argsSchemaObj: Record<string, z.ZodString> = {};
      for (const argName of promptMetadata.argumentNames) {
        argsSchemaObj[argName] = z.string();
      }

      server.registerPrompt(
        promptMetadata.name,
        {
          title: promptMetadata.name,
          description: promptMetadata.description,
          argsSchema: z.object(argsSchemaObj),
        },
        (args: Record<string, string>) => {
          logger.info(
            `Retrieving prompt "${
              String(promptMetadata.name)
            }" with arguments: ${JSON.stringify(args)}`,
          );
          const userMessage = PromptParser.substituteArguments(
            promptMetadata.content,
            promptMetadata.argumentNames,
            args,
          );
          return {
            messages: [
              {
                role: "user",
                content: {
                  type: "text",
                  text: userMessage,
                },
              },
            ],
          };
        },
      );
    }
  }

  getPromptCount(): number {
    return this.prompts.size;
  }
}
