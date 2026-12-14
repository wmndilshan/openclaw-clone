import { Router, Request, Response } from "express"
import { DEBOUNCE_TIME, whatsappMessageQueue, processLatestWhatsAppMessage } from "./postMessageToWhatsApp"

export function ListenningToWhatsAppEvents(router: Router) {
    // Verification endpoints (GET) - Meta sends GET for webhook challenge verification
    const handleVerification = (req: Request, res: Response) => {
        try {
            const mode = req.query["hub.mode"]
            const token = req.query["hub.verify_token"]
            const challenge = req.query["hub.challenge"]

            const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN

            console.log(`[VERIFY] WhatsApp verification request: mode=${mode}, token=${token}`)

            if (mode === "subscribe" && token && token === verifyToken) {
                console.log("[VERIFY] WhatsApp Webhook URL verified successfully!")
                return res.status(200).send(challenge)
            }

            console.warn("[VERIFY] WhatsApp verification failed. Make sure WHATSAPP_VERIFY_TOKEN matches in Meta and .env")
            return res.status(403).send("Forbidden: Verification token mismatch")
        } catch (error) {
            console.error("[VERIFY] WhatsApp verification error: ", error)
            return res.status(500).send("Internal Server Error")
        }
    }

    // Support both /whatsapp/events and /whatsapp/webhook
    router.get("/whatsapp/events", handleVerification)
    router.get("/whatsapp/webhook", handleVerification)

    // Message event endpoints (POST) - Meta dispatches incoming user messages here
    const handleMessages = async (req: Request, res: Response) => {
        try {
            const body = req.body

            // Meta requires an immediate 200 OK response
            res.sendStatus(200)

            console.log("[WHATSAPP] Received event === ", JSON.stringify(body, null, 2))

            const entries = body?.entry
            if (!entries || !Array.isArray(entries)) return

            for (const entry of entries) {
                const changes = entry.changes
                if (!changes || !Array.isArray(changes)) continue

                for (const change of changes) {
                    const value = change.value

                    // Log account status / ban notifications from Meta
                    if (change.field === "account_update" && value?.ban_info) {
                        console.warn(`[WHATSAPP ALERT] WABA Account status is '${value.ban_info.waba_ban_state}' (${value.event}). Visit Meta Business Support Home to resolve: https://business.facebook.com/latest/support`)
                    }

                    if (!value || value.messaging_product !== "whatsapp") continue

                    const messages = value.messages
                    if (!messages || !Array.isArray(messages)) continue

                    for (const message of messages) {
                        // Handle text messages from WhatsApp users
                        if (message.type !== "text" || !message.text?.body) continue

                        const from = message.from
                        const text = message.text.body
                        const messageId = message.id
                        const timestamp = message.timestamp

                        const payload = {
                            from,
                            text,
                            messageId,
                            timestamp
                        }

                        const queueKey = `whatsapp-${from}`
                        const existing = whatsappMessageQueue.get(queueKey)

                        if (existing) {
                            existing.messages.push(payload)
                            clearTimeout(existing.timer)

                            existing.timer = setTimeout(async () => {
                                await processLatestWhatsAppMessage(queueKey)
                            }, DEBOUNCE_TIME)
                        } else {
                            const timer = setTimeout(async () => {
                                await processLatestWhatsAppMessage(queueKey)
                            }, DEBOUNCE_TIME)

                            whatsappMessageQueue.set(queueKey, {
                                messages: [payload],
                                timer
                            })
                        }
                    }
                }
            }
        } catch (error) {
            console.error("[WHATSAPP] Webhook error: ", error)
        }
    }

    router.post("/whatsapp/events", handleMessages)
    router.post("/whatsapp/webhook", handleMessages)

    return router
}

