import {
    END,
    START,
    StateGraph,
    Annotation,
    MessagesAnnotation,
    Command
} from "@langchain/langgraph"
import {
    AIMessage
} from "@langchain/core/messages"
import { OpenClaw } from "@/openclaw-memory"
import { LLM } from "@/llm/LLM"
import { slackManagerAgnet } from "@/slack-agent/SlackAgent"
import { MemoryHandler } from "@/openclaw-memory/memory-manager/MemoryHandler"
import { removeThinkingTag } from "@/helpers/removeThinkingTag"
import path from "node:path"

const memoryRoot = path.resolve(process.cwd(), "public", "memory")

const StateAnnotation = Annotation.Root({
    ...MessagesAnnotation.spec,
    userId: Annotation(),
    nextNode: Annotation(),
    slackAgentContext: Annotation()
})

const memoryAgent = async (state: any, config: any) => {
    const { userId } = state

    const last = state.messages
        .filter((m: any) => m._getType() === "human")
        .slice(-1)[0]
    const llm = LLM.getInstance("deepseek")

    const { streamAgent } = await OpenClaw({ model: llm, userId })

    const { fullContent, contextForAnotherAgent } = await streamAgent(last?.content, config)

    const shouldHandoff = (
        fullContent.includes("__TRANSFER_SLACK_AGENT__")
    )

    const context = `<working_memory>${contextForAnotherAgent}</working_memory>`
    const userInput = `<current_user_request>${fullContent}</current_user_request>`

    if (shouldHandoff) {
        return new Command({
            update: { messages: [new AIMessage(userInput)], slackAgentContext: context, nextNode: "slackAgent" },
            goto: "slackAgent"
        })
    }


    return new Command({
        update: { messages: [new AIMessage(fullContent)], nextNode: END },
        goto: END
    })
}

const slackAgent = async (state: any, config: any) => {
    const { userId } = state
    const memoryManager = new MemoryHandler(memoryRoot, { userId })

    const last = state.messages
        .filter((m: any) => m._getType() === "ai")
        .slice(-1)[0]

    const cleanMessage = removeThinkingTag(last?.content)

    const input = `
        Message from Assistant-1 of behalf of the user: ${cleanMessage}\n\n
        ${state.slackAgentContext}`

    const aiMessage = await slackManagerAgnet(`${input}`, config, { userId }) as any

    await memoryManager.logInteraction("SlackAgent", aiMessage, new Date())

    return new Command({
        update: { messages: [new AIMessage(aiMessage)] },
        goto: END
    })
}

const workflow = new StateGraph(StateAnnotation)
    .addNode("memoryAgent", memoryAgent)
    .addNode("slackAgent", slackAgent)

    .addEdge(START, "memoryAgent")
    .addConditionalEdges("memoryAgent", (state) => {
        if (state.nextNode === "slackAgent") return "slackAgent"
        return END
    })

export const graph = workflow.compile()