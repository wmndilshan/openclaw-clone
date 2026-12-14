import { WhatsAppService } from "@/app/bootstrap/http/controllers/whatsapp/services/WhatsAppService"
import { tool } from "@langchain/core/tools"
import { z } from "zod"

let _whatsAppService: WhatsAppService | null = null
function getWhatsAppService(): WhatsAppService {
    if (!_whatsAppService) {
        _whatsAppService = new WhatsAppService()
    }
    return _whatsAppService
}

export const sendWhatsAppMessageTool = tool(
    async ({ to, text }) => {
        try {
            const res = await getWhatsAppService().sendMessage({
                to,
                text
            })

            return JSON.stringify({
                success: true,
                message: "WhatsApp message sent successfully",
                data: res
            })
        } catch (error) {
            return JSON.stringify({
                success: false,
                message: "Failed to send WhatsApp message",
                error: (error as Error)?.message
            })
        }
    },
    {
        name: "send_whatsapp_message",
        description: "Send a message to a WhatsApp user or phone number via WhatsApp Cloud API.",
        schema: z.object({
            to: z
                .string()
                .describe("Recipient phone number with country code, e.g. '15551234567' or '94771234567' (digits only, no '+' sign)"),
            text: z
                .string()
                .describe("Message text content to send to WhatsApp.")
        })
    }
)

export const whatsappTools = [sendWhatsAppMessageTool]

