import { graph } from "@/collaboration/mult-agent"
import { OpenClaw } from "@/openclaw-memory"
import { LLM } from "@/llm/LLM"
import { removeThinkingTag } from "@/helpers/removeThinkingTag"
import { SlackService } from "../services/SlackService"

type SlackMessage = {
    text: string
    channel: string
    user: string
    ts: string
}

export const messageQueue = new Map<
    string,
    {
        messages: SlackMessage[]
        timer: NodeJS.Timeout
    }
>()

export const DEBOUNCE_TIME = 2000

let _slackService: SlackService | null = null
function getSlackService(): SlackService {
    if (!_slackService) _slackService = new SlackService()
    return _slackService
}

export async function processLatestMessage(queueKey: string, BOT_USER_ID: string) {
    const queue = messageQueue.get(queueKey)

    if (!queue) return

    const lastMessage = queue.messages[queue.messages.length - 1]

    messageQueue.delete(queueKey)

    console.log("[SLACK] Processing latest message: ", lastMessage.text)

    const cleanedText = BOT_USER_ID
        ? lastMessage.text.replace(new RegExp(`<@${BOT_USER_ID}>`, "g"), "").trim()
        : lastMessage.text.replace(/<@[A-Z0-9]+>/g, "").trim()

    const userId = `slack_${lastMessage.user || "default"}`

    try {
        const llm = LLM.getInstance("deepseek")
        const { invokeOpenClaw } = await OpenClaw({ model: llm, userId })

        const rawResponse = await invokeOpenClaw(cleanedText || "Hello")
        const replyText = removeThinkingTag(rawResponse) || "Hello! I received your message from Slack."

        console.log(`[SLACK] Replying to channel ${lastMessage.channel}: "${replyText.substring(0, 80)}..."`)

        const slack = getSlackService()
        await slack.sendMessage({
            channel: lastMessage.channel,
            text: replyText
        })

        console.log("======================Finished responding===================")
    } catch (error) {
        console.error("[SLACK] Error processing message: ", error)
    }
}