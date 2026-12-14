import path from "node:path"
import { MemoryHandler } from "./memory-manager/MemoryHandler"
import { ContextAggregator } from "./memory-manager/ContextAggregator"
import { writeMemoryTool } from "./tools/writeMemory"
import { searchMemoryTool } from "./tools/searchMemory"
import { createAgent, HumanMessage } from "langchain"
import { BaseChatModel } from "@langchain/core/language_models/chat_models"
import { toolMonitoringMiddleware } from "@/app/middleware/toolMonitoring"
import { MEMORY_BASE_SYSTEM_PROMPT } from "./prompt/prompt"
import { delegateAgentTool } from "./tools/delegateTool"

export const defaultMemoryRoot = path.resolve(process.cwd(), "public", "memory")
export const memoryRoot = defaultMemoryRoot

export async function OpenClaw({
    memoryRoot = defaultMemoryRoot,
    model,
    modelContextLimit = 8000,
    userId = ""
}: {
    memoryRoot?: string
    model: BaseChatModel
    modelContextLimit?: number
    userId?: string
}) {
    const memo = new MemoryHandler(memoryRoot, { userId })

    await memo.init()

    const context = new ContextAggregator(memo, modelContextLimit, { userId })

    const { writeMemoryTool: writeTool } = writeMemoryTool(memoryRoot, { userId })

    const tools = [writeTool, searchMemoryTool, delegateAgentTool]

    const agent = createAgent({
        model,
        tools,
        middleware: [toolMonitoringMiddleware],
        systemPrompt: MEMORY_BASE_SYSTEM_PROMPT
    })

    async function invokeOpenClaw(userInput: string) {
        const [contextRetriever] = await Promise.all([
            context.assemble(userInput, {}),
            memo.logInteraction("User", userInput, new Date())
        ])

        const agentOutput = await agent.invoke({
            messages: [new HumanMessage(contextRetriever?.prompt)]
        })

        const lastMessage = agentOutput.messages[agentOutput.messages.length - 1]
        const aiResponse = (typeof lastMessage?.content === "string" ? lastMessage.content : JSON.stringify(lastMessage?.content)) || ""

        await memo.logInteraction("Assistant", aiResponse, new Date())

        return aiResponse
    }

    async function streamAgent(userInput: string, config: any) {
        await memo.logInteraction("User", userInput, new Date())

        const assembled = await context.assemble(userInput, {})

        let fullContent = ""

        for await (const chunk of await agent.stream(
            {
                messages: [
                    {
                        role: "user",
                        content: assembled?.prompt
                    }
                ]
            }, { streamMode: "updates" }
        )) {
            const updates = chunk?.tools?.messages
            const req = chunk.model_requests?.messages

            if (updates && updates.length > 0) {
                if (updates[0].name === "search_memory" || updates[0].name === "delegate_agent") {
                    fullContent += "<think>" + updates[0].content + "</think>"
                    config.writer({
                        manager_name: "memoryManger",
                        content: "<think>" + updates[0].content + "</think>"
                    })
                }
            }

            if (req && req.length > 0) {
                const aiMsg = req[0]
                const content = aiMsg?.content ?? ""

                const hasToolCalls = (aiMsg as any)?.tool_calls && (aiMsg as any).tool_calls.length > 0

                if (hasToolCalls) {
                    fullContent += content
                    config.writer({
                        manager_name: "memoryManager",
                        content: content
                    })
                } else {
                    fullContent += content
                    config.writer({
                        manager_name: "memoryManager",
                        content: content
                    })
                }
            }
        }

        await memo.logInteraction("Assistant", fullContent, new Date())
        return { fullContent, contextForAnotherAgent: assembled.contextForAnotherAgent }
    }

    return {
        invokeOpenClaw,
        streamAgent
    }
}