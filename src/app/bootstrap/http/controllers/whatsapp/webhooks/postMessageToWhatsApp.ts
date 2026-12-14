import { OpenClaw } from "@/openclaw-memory"
import { LLM } from "@/llm/LLM"
import { removeThinkingTag } from "@/helpers/removeThinkingTag"
import { WhatsAppService } from "../services/WhatsAppService"

type WhatsAppMessage = {
    from: string
    text: string
    messageId: string
    timestamp: string
}

export const whatsappMessageQueue = new Map<
    string,
    {
        messages: WhatsAppMessage[]
        timer: NodeJS.Timeout
    }
>()

export const DEBOUNCE_TIME = 2000

let _whatsAppService: WhatsAppService | null = null
function getWhatsAppService(): WhatsAppService {
    if (!_whatsAppService) {
        _whatsAppService = new WhatsAppService()
    }
    return _whatsAppService
}

export async function processLatestWhatsAppMessage(queueKey: string) {
    const queue = whatsappMessageQueue.get(queueKey)
    if (!queue) return

    const lastMessage = queue.messages[queue.messages.length - 1]
    whatsappMessageQueue.delete(queueKey)

    console.log(`[WHATSAPP] Processing message from ${lastMessage.from}: "${lastMessage.text}"`)

    const userId = `whatsapp_${lastMessage.from}`

    try {
        const llm = LLM.getInstance("deepseek")
        const { invokeOpenClaw } = await OpenClaw({ model: llm, userId })

        const rawResponse = await invokeOpenClaw(lastMessage.text)
        const replyText = removeThinkingTag(rawResponse) || "Hello, I received your message."

        console.log(`[WHATSAPP] Replying to ${lastMessage.from}: "${replyText.substring(0, 80)}..."`)

        const service = getWhatsAppService()
        await service.sendMessage({
            to: lastMessage.from,
            text: replyText
        })

        console.log(`[WHATSAPP] Successfully sent reply to ${lastMessage.from}`)
    } catch (error) {
        console.error(`[WHATSAPP] Error processing message from ${lastMessage.from}:`, error)
    }
}

