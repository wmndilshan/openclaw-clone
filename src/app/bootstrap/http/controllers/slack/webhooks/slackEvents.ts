import { graph } from "@/collaboration/mult-agent"
import { Router, Request, Response } from "express"
import { DEBOUNCE_TIME, messageQueue, processLatestMessage } from "./postMessageToSlack"

export function ListenningToSlackEvents(router: Router) {
    router.post("/slack/events", async (req: Request, res: Response) => {
        try {
            const body = req.body
            const BOT_USER_ID = body.authorizations?.[0]?.user_id

            console.log("Received events === ", body)

            if (body.type === "url_verification") {
                console.log("[VERIFY] Slack Url verification")

                return res.status(200).json({
                    challenge: body.challenge
                })
            }

            // Ignore Slack retries to prevent duplicate processing
            if (req.headers["x-slack-retry-num"]) {
                return res.sendStatus(200)
            }

            if (body.type === "event_callback") {
                const event = body.event

                console.log(`[SLACK] Event received: type=${event?.type}, channel_type=${event?.channel_type}, user=${event?.user}, text="${event?.text}"`)

                const isMessage = event.type === "message" && !event.subtype && !event.bot_id
                const isAppMention = event.type === "app_mention" && !event.bot_id
                const isDirectMessage = event.channel_type === "im" && !event.bot_id

                if (isMessage || isAppMention || isDirectMessage) {

                    const payload = {
                        text: event.text,
                        channel: event.channel,
                        user: event.user,
                        ts: event.ts
                    }

                    if (!payload.text || payload.text === "undefined") {
                        return res.sendStatus(200)
                    }

                    const isBotMentioned = isAppMention || isDirectMessage || (BOT_USER_ID ? payload.text.includes(`<@${BOT_USER_ID}`) : false)

                    console.log(`[SLACK] isBotMentioned=${isBotMentioned}, isAppMention=${isAppMention}, isDirectMessage=${isDirectMessage}`)

                    if (!isBotMentioned) {
                        return res.sendStatus(200)
                    }

                    const queueKey = `${payload.channel}-${payload.user}`

                    const existing = messageQueue.get(queueKey)

                    if (existing) {
                        existing.messages.push(payload)
                        clearTimeout(existing.timer)

                        existing.timer = setTimeout(async () => {
                            await processLatestMessage(queueKey, BOT_USER_ID)
                        }, DEBOUNCE_TIME)
                    } else {
                        const timer = setTimeout(async () => {
                            await processLatestMessage(queueKey, BOT_USER_ID)
                        }, DEBOUNCE_TIME)

                        messageQueue.set(queueKey, {
                            messages: [payload],
                            timer
                        })
                    }

                    return res.sendStatus(200)
                }

                return res.json({ ok: true })
            }

            return res.json({ ok: true })
        } catch (error) {
            console.error("Slack webhook error: ", error)

            return res.status(500).json({
                ok: false,
                error: "Internal Server error"
            })
        }
    })

    return router
}