import { estimateTokens } from "@/helpers/token"
import { UserData } from "@/types/user-types"
import { Document } from "@langchain/core/documents"
import { docEmbedding } from "../pipelines/embedding"
import { MemoryHandler } from "./MemoryHandler"
import { compressSTMTool } from "../tools/compressSTMTool"

export class ContextAggregator {
    private memory: MemoryHandler
    private modelContextLimit: number
    private userData: UserData

    constructor(memoryHandler: MemoryHandler, modelContextLimit: number, userData: UserData) {
        this.memory = memoryHandler
        this.modelContextLimit = modelContextLimit
        this.userData = userData
    }

    async assemble(userQuery: string, options = {}) {
        const systemPrompt = await this.memory.readMemoryFiles(`SOUL-${this.userData.userId}.md`)

        const userProfile = await this.memory.readMemoryFiles(`MEMORY-${this.userData.userId}.md`)
        const todayLog = await this.memory.readToday(new Date())

        const fixedLayers = [
            `# System Layer\n${systemPrompt}`,
            `# Profile Layer\n${userProfile}`,
            `# Recent STM Layer\n${todayLog}`
        ]

        const contextForAnotherAgent = [
            `# Profile Layer\n${userProfile}`,
            `# Recent STM Layer\n${todayLog}`
        ].join("\n\n")

        const fixedText = fixedLayers.join("\n\n")

        const finalPrompt = `${fixedText}\n\n# New Input\n${userQuery}`

        const numberOfTokens = estimateTokens(finalPrompt)

        if (numberOfTokens > this.modelContextLimit) {
            console.log("====================compressing=========================")
            const compressData = await compressSTMTool.invoke({ message: finalPrompt }) as string

            const now = new Date()
            await this.memory.logToArchive("Assistant", compressData, now)

            const docToEmbed = new Document({
                pageContent: compressData,
                metadata: { title: "user daily log summary" }
            })

            await Promise.all([
                docEmbedding({
                    userId: this.userData.userId,
                    allDocs: [docToEmbed]
                }),
                this.memory.emptyAFileContent()
            ])

            console.log("====================finish compression=======================")
        }

        return {
            contextForAnotherAgent,
            prompt: finalPrompt,
            diagnostics: {
                estimateTokens: numberOfTokens
            }
        }
    }
}
