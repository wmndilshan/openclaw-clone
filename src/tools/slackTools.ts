import { SlackService } from "@/app/bootstrap/http/controllers/slack/services/SlackService"
import { tool } from "@langchain/core/tools"
import { z } from "zod"

let _slackService: SlackService | null = null
function getSlackService(): SlackService {
    if (!_slackService) {
        _slackService = new SlackService()
    }
    return _slackService
}

export const sendSlackMessageTool = tool(
    async ({ channel, text }) => {
        try {
            const res = await getSlackService().sendMessage({
                channel,
                text
            })

            return JSON.stringify({
                success: true,
                message: "message sent successfully",
                data: res
            })
        } catch (error) {
            return JSON.stringify({
                success: false,
                message: "failed to send a message",
                error: (error as Error)?.message
            })
        }
    },
    {
        name: "send_slack_message",
        description: "Send a message to a Slack channel using the bot account.",
        schema: z.object({
            channel: z
                .string()
                .describe("Slack channel ID where the message will be sent."),
            text: z
                .string()
                .describe("Message content to send to Slack.")
        })
    }
)

export const getSlackMessageTool = tool(
    async ({ channel, ts }) => {
        try {
            const res = await getSlackService().getMessage({
                channel,
                ts
            })
            return JSON.stringify(res)
        } catch (error) {
            return JSON.stringify({
                success: false,
                message: "failed to get slack message",
                error: (error as Error)?.message
            })
        }
    },
    {
        name: "get_slack_message",
        description: "Fetch a specific Slack message using channel ID and timestamp",
        schema: z.object({
            channel: z
                .string()
                .describe("Slack channel ID containing the message."),
            ts: z
                .string()
                .describe("Slack timestamp of the message.")
        })
    }
)

export const listMessagesTool = tool(
    async ({ channelId, limit }) => {
        try {
            const res = await getSlackService().listMessages(
                channelId,
                limit
            )

            const formattedMessages =
                res?.data?.map((message: any) => ({
                    ts: message.ts,
                    type: message.type,
                    subtype: message.subtype || null,
                    userId: message.user || null,
                    text: message.text || ""
                })) ?? []

            return JSON.stringify({
                success: true,
                channelId,
                messages: formattedMessages
            })
        } catch (error) {
            return JSON.stringify({
                success: false,
                message: "failed to list messages",
                error: (error as Error)?.message
            })
        }
    },
    {
        name: "list_slack_messages",
        description: "List recent messages from a specific Slack channel",
        schema: z.object({
            channelId: z
                .string()
                .describe("Slack channel ID from which to list messages."),
            limit: z
                .number()
                .optional()
                .describe("Maximum number of messages to return (default 20).")
        })
    }
)

export const listSlackChannelsTool = tool(
    async ({ limit }) => {
        try {
            const res = await getSlackService().listChannels(limit)

            const formattedChannels =
                res?.data?.map((channel: any) => ({
                    channelId: channel.id,
                    name: channel.name,
                    normalizedName: channel.name_normalized,
                    isPrivate: channel.is_private,
                    isMember: channel.is_member,
                    memberCount: channel.num_members,
                    topic: channel.topic?.value || "",
                    purpose: channel.purpose?.value || "",
                    createdAt: channel.created
                })) ?? []

            return JSON.stringify({
                success: true,
                channels: formattedChannels
            })
        } catch (error) {
            return JSON.stringify({
                success: false,
                message: "failed to list channels",
                error: (error as Error)?.message
            })
        }
    },
    {
        name: "list_slack_channels",
        description: "List public and private Slack channels the bot has access to",
        schema: z.object({
            limit: z
                .number()
                .optional()
                .describe("Maximum number of channels to return (default 20).")
        })
    }
)

export const deleteSlackMessageTool = tool(
    async ({ channelId, ts }) => {
        try {
            const res = await getSlackService().deleteMessage({
                channelId,
                ts
            })

            return JSON.stringify(res)
        } catch (error) {
            return JSON.stringify({
                ok: false,
                message: "failed to delete message",
                error: (error as Error)?.message
            })
        }
    },
    {
        name: "delete_slack_message",
        description: "Delete a Slack message sent by the current bot instance",
        schema: z.object({
            channelId: z
                .string()
                .describe("Slack channel ID containing the message to delete."),
            ts: z
                .string()
                .describe("Slack timestamp of the message to delete.")
        })
    }
)

export const slackTools = [
    sendSlackMessageTool,
    getSlackMessageTool,
    listMessagesTool,
    listSlackChannelsTool,
    deleteSlackMessageTool
]
