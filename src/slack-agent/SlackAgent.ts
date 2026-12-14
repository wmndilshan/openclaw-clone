import { createAgent } from "langchain"
import { HumanMessage } from "@langchain/core/messages"
import { LLM } from "@/llm/LLM"
import { slackTools } from "@/tools/slackTools"
import { SLACK_AGENT_SYSTEM_PROMPT } from "./prompt"
import { toolMonitoringMiddleware } from "@/app/middleware/toolMonitoring"

export async function slackManagerAgnet(userInput: string, config: any, { userId }: { userId: string }) {
    const agent = createAgent({
        model: LLM.getInstance("deepseek"),
        systemPrompt: SLACK_AGENT_SYSTEM_PROMPT,
        tools: [
            ...slackTools
        ],
        middleware: [toolMonitoringMiddleware]
    })

    const agentStream = await agent.stream(
        {
            messages: [
                new HumanMessage(`<user_instructions>
                    userInput: ${userInput}
                    </user_instructions>`)
            ]
        },
        { streamMode: "updates", configurable: { userId } }
    )

    let fullContent = ""

    for await (const chunk of agentStream) {
        const updates = chunk?.tools?.messages
        const req = chunk?.model_requests?.messages

        if (updates && updates.length > 0) {
            // Tool execution updates
        }

        if (req && req.length > 0) {
            const aiMsg = req[0]
            const content = aiMsg?.content ?? ""

            const hasToolCalls = (aiMsg as any).tool_calls && (aiMsg as any).tool_calls.length > 0

            if (hasToolCalls) {
                // Agent requested tool calls
            } else {
                fullContent += content
                if (typeof config?.writer === "function") {
                    config.writer({
                        manager_name: "slackAgent",
                        content: content
                    })
                }
            }
        }
    }

    return fullContent
}