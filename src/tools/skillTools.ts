import { tool } from "@langchain/core/tools"
import { z } from "zod"
import { SkillHandler } from "@/reflection-agent/skillHandler"

export function createSkillTools(userId: string) {
    const handler = new SkillHandler(userId)

    const listSkillTool = tool(
        async () => {
            try {
                await handler.init()
                const skills = await handler.readAll()

                if (!skills.length) {
                    return "<skills>Skill library is empty - no skills yet.</skills>"
                }

                const xmlSkills = skills
                    .map(
                        s =>
                            `<skill>\n\t<skill_id>${s.id}</skill_id>\n\t<name>${s.name}</name>\n\t<description>${s.description}</description>\n</skill>`
                    )
                    .join("\n")

                return `<skills>\n${xmlSkills}\n</skills>`
            } catch (error) {
                return JSON.stringify({
                    errorMessage: (error as Error)?.message
                })
            }
        },
        {
            name: "list_skills",
            description: "List all skills currently in the skill library. Always call this FIRST before creating or patching.",
            schema: z.object({})
        }
    )

    const createSkillTool = tool(
        async ({ name, description, steps, tags, triggerPatterns, agentSource, context }) => {
            await handler.init()

            try {
                const skill = await handler.createSkill({
                    name,
                    description,
                    steps,
                    tags,
                    triggerPatterns,
                    agentSource,
                    context
                })
                return `[SUCCESS]: Skill created:\n${JSON.stringify(skill, null, 2)}`
            } catch (err: any) {
                return `[ERROR]: ${err.message}`
            }
        },
        {
            name: "create_skill",
            description: "Create a new reusable skill and add it to the library. Only create if the pattern is genuinely reusable",
            schema: z.object({
                name: z.string().describe("Short unique name, e.g. 'slack-channel-lookup'"),
                description: z.string().describe("what this skill does and when to apply it"),
                steps: z.array(z.string()).describe("Ordered step-by-step procedure (3-8 steps ideal)"),
                tags: z.array(z.string()).describe("Keywords for retrieval, e.g. ['slack', 'channels', 'messaging']"),
                triggerPatterns: z
                    .array(z.string())
                    .describe("Short phrases in user input that should activate this skill, e.g. ['send slack', 'post to channel']"),
                agentSource: z
                    .string()
                    .describe("Which agent this skill is for : 'memoryAgent' | 'slackAgent' | 'researchAgent'"),
                context: z.string().optional().describe("Optional extra notes, edge cases, or warnings")
            })
        }
    )

    const patchSkillTool = tool(
        async ({ skillId, steps, description, tags, triggerPatterns, context, patchReason }) => {
            await handler.init()

            try {
                const updated = await handler.patchSkill(
                    skillId,
                    { steps, description, tags, triggerPatterns, context },
                    patchReason
                )
                return `[SUCCESS] Skill patched to v${updated.version}:\n${JSON.stringify(updated, null, 2)}`
            } catch (err: any) {
                return `[ERROR]: ${err.message}`
            }
        },
        {
            name: "patch_skill",
            description: "Improve an existing skill. Only provide fields that need to change. Previous version is archived",
            schema: z.object({
                skillId: z.string().describe("The skill id from list_skills"),
                patchReason: z.string().describe("Why this skill is being improved"),
                steps: z.array(z.string()).optional().describe("Updated steps (replaces all steps)"),
                description: z.string().optional().describe("Updated description"),
                tags: z.array(z.string()).optional(),
                triggerPatterns: z.array(z.string()).optional(),
                context: z.string().optional()
            })
        }
    )

    const readSkillTool = tool(
        async ({ id }) => {
            try {
                await handler.init()
                const skill = await handler.findById(id)

                if (!skill) {
                    return `[ERROR]: Skill with ID "${id}" not found.`
                }

                return handler.formatForContext([skill])
            } catch (error) {
                return JSON.stringify({
                    errorMessage: (error as Error)?.message
                })
            }
        },
        {
            name: "read_skill",
            description: "Read the complete details of a specific skill by its ID. Call this to inspect exact steps, tags, and context.",
            schema: z.object({
                id: z.string().describe("The unique ID of the skill to read.")
            })
        }
    )

    return {
        listSkillTool,
        createSkillTool,
        patchSkillTool,
        readSkillTool,
        skillTools: [listSkillTool, createSkillTool, patchSkillTool, readSkillTool]
    }
}
