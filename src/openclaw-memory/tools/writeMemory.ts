import { appendAFile } from "@/helpers/fileSystemHelpers"
import { UserData } from "@/types/user-types"
import { tool } from "@langchain/core/tools"
import z from "zod"

export function writeMemoryTool(memoryRoot: string, userData: UserData) {
    const writeMemoryTool = tool(
        async ({ content }) => {
            const now = new Date()
            const formattedDate = now.toTimeString().slice(0, 8)
            const memoryContent = `## [Time: ${formattedDate}]\n${content}\n\n`

            try {
                return appendAFile(memoryRoot, `MEMORY-${userData.userId}.md`, memoryContent)
            } catch (error) {
                return JSON.stringify({ message: "file you trying to read doesnt exist" })
            }
        },
        {
            name: "write_memory",
            description: "this tool allows you to write into the LongTerm memory MEMORY.md",
            schema: z.object({
                content: z.string()
            })
        }
    )

    return {
        writeMemoryTool
    }
}

