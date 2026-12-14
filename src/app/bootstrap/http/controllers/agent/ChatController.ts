import { graph } from "@/collaboration/mult-agent"
import { LLM } from "@/llm/LLM"
import { writeToChatHistoryTool } from "@/shared-tools/chatHistoryTools"
import { generateThreadTitleTool } from "@/shared-tools/threadTools"
import { Request, Response } from "express"
import { v4 as uuid } from "uuid"

export const postChatStream = async (req: Request, res: Response) => {
    try {
        const { message, userId, threadId } = req.body
        const llm = LLM.getInstance("deepseek")

        const config = {
            streamMode: "custom" as const,
            subgraphs: true,
            recursionLimit: 400,
            configurable: { userId, threadId }
        }

        if (!userId || !threadId) {
            return res.status(400).json({
                error: "Provide userId and threadId"
            })
        }

        const graphStream = await graph.stream({ messages: [{ role: "user", content: message }], userId }, config)

        res.setHeader("Content-Type", "text/event-stream; charset=utf-8")
        res.setHeader("Cache-Control", "no-cache, no-transform")
        res.setHeader("Connection", "keep-alive")

        const sendSSE = (event: string, data: any) => {
            res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        }

        await writeToChatHistoryTool.invoke({
            messages: [{ id: uuid(), role: "user", content: message, userId, threadId }]
        })

        let streamingText = ""
        let thinkingBuffer = ""
        let inThinking = false

        try {
            for await (const [namespace, chunk] of graphStream) {
                if ((chunk as any).manager_name || (chunk as any).content) {
                    const content = (chunk as any).content || ""

                    const parts = content.split(/(<think>|<\/think>)/)
                    parts.forEach((part: string) => {
                        if (part === "<think>") inThinking = true
                        else if (part === "</think>") inThinking = false
                        else if (part.length > 0) {
                            if (inThinking) {
                                thinkingBuffer += part
                                sendSSE("thinking", { thinking: part })
                            } else {
                                streamingText += part
                                sendSSE("message", { message: part })
                            }
                        }
                    })
                }
            }

            const updateThread = await generateThreadTitleTool.invoke({ threadId, userId, llm })

            if (updateThread) {
                sendSSE("updatedThread", { ok: true })
            }

            if (streamingText || thinkingBuffer) {
                await writeToChatHistoryTool.invoke({
                    messages: [{ id: uuid(), role: "ai", thinking: thinkingBuffer, content: streamingText, userId, threadId }]
                })

                generateThreadTitleTool.invoke({ userId, threadId, llm }).catch((err) => {
                    console.error("Failed to generate thread title:", err)
                })
            }

            sendSSE("end", { ok: true })
            res.end()

        } catch (error) {
            console.error("Streaming Error: ", (error as Error)?.message)
            sendSSE("error", { error: (error as Error).message })
            res.send()
        }

    } catch (err: any) {
        console.error("Route Error: ", err)
        if (!res.headersSent) {
            res.status(500).json({ ok: false, error: err.message })
        } else {
            res.end()
        }
    }
}

export const ChatController = {
    postChatStream
}

export default ChatController
