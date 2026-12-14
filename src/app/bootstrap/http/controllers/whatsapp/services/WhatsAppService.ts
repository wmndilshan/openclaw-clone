export class WhatsAppService {
    private token: string
    private phoneNumberId: string

    constructor() {
        this.token = process.env.WHATSAPP_ACCESS_TOKEN || ""
        this.phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID || ""
    }

    async sendMessage({ to, text }: { to: string; text: string }) {
        if (!this.token) {
            throw new Error("Missing WHATSAPP_ACCESS_TOKEN in .env")
        }
        if (!this.phoneNumberId) {
            throw new Error("Missing WHATSAPP_PHONE_NUMBER_ID in .env")
        }

        // Clean phone number: remove +, spaces, dashes
        const cleanTo = to.replace(/[^0-9]/g, "")

        const url = `https://graph.facebook.com/v21.0/${this.phoneNumberId}/messages`
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${this.token}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                messaging_product: "whatsapp",
                recipient_type: "individual",
                to: cleanTo,
                type: "text",
                text: {
                    preview_url: false,
                    body: text
                }
            })
        })

        const data = await response.json()

        if (!response.ok) {
            console.error("Failed to send WhatsApp message: ", data)
            throw new Error((data as any)?.error?.message || "WhatsApp API error")
        }

        return {
            type: "whatsapp_message_sent",
            data
        } as const
    }
}

