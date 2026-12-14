import { WebClient } from "@slack/web-api"

export class SlackService {
    private client: WebClient | null = null

    constructor() {
        const accessToken = process.env.SLACK_API_KEY
        if (accessToken) {
            this.client = new WebClient(accessToken)
        }
    }

    async sendMessage({ channel, text }: { channel: string, text: string }) {
        try {
            if (this.client) {
                const res = await this.client.chat.postMessage({ channel, text })

                return {
                    type: "slack_message_sent",
                    data: res
                } as const
            }
        } catch (error) {
            console.log("Failed to send message in slack via WebClient: ", (error as Error)?.message)
        }

        // Fallback to Incoming Webhook if WebClient failed or if webhook is configured
        const webhookUrl = process.env.SLACK_WEBHOOK_URL
        if (webhookUrl) {
            try {
                const res = await fetch(webhookUrl, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ text })
                })
                console.log("[SLACK] Sent message via incoming webhook, status:", res.status)
                return {
                    type: "slack_message_sent",
                    data: { ok: res.ok }
                } as const
            } catch (webhookErr) {
                console.error("Failed to send via Slack incoming webhook: ", webhookErr)
            }
        }
    }

    private getClient(): WebClient {
        if (!this.client) throw new Error("Missing SLACK_API_KEY in .env")
        return this.client
    }

    async getMessage({
        channel,
        ts
    }: {
        channel: string,
        ts: string
    }) {
        const client = this.getClient()
        const res = await client.conversations.history({
            channel,
            latest: ts,
            inclusive: true,
            limit: 1
        })

        const message = res.messages?.[0] ?? null

        return {
            type: "slack_message_fetched",
            data: message
        } as const
    }


    async listMessages(channelId: string, limit = 20) {
        try {
            const client = this.getClient()
            await client.conversations.join({
                channel: channelId
            }).catch(() => { })

            const res = await client.conversations.history({
                channel: channelId,
                limit
            })

            return {
                type: "slack_messages_listed",
                channel: channelId,
                data: res.messages ?? []
            }
        } catch (err: any) {
            return {
                type: "error",
                error: err.data?.error || err.message,
                hint: "Make sure bot is invited to the channel using /invite @bot"
            }
        }
    }

    async listChannels(limit = 20) {
        const client = this.getClient()
        const res = await client.conversations.list({ limit: 20 })

        return {
            type: "slack_channel_listed",
            data: res.channels ?? []
        }
    }

    async deleteMessage({ channelId, ts }: { channelId: string, ts: string }) {
        try {
            const client = this.getClient()
            const res = await client.chat.delete({
                channel: channelId,
                ts
            })

            return {
                ok: res.ok,
                type: "slack_message_deleted",
                ts
            }
        } catch (err: any) {
            return {
                ok: false,
                error: err.data?.error,
                hint: "Message must be sent by THIS bot instance (same app_id)"
            }
        }
    }
}