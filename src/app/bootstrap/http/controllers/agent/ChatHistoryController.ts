import { readChatHistoryTool } from "@/shared-tools/chatHistoryTools"
import { Request, Response } from "express"

export async function getChatHistory(req: Request, res: Response) {
    try {
        const userId = (req.query.userId || req.body?.userId) as string
        const paramId = Array.isArray(req.params.threadId) ? req.params.threadId[0] : req.params.threadId
        const threadId = (paramId || req.query.threadId || req.query.theradId || req.body?.threadId) as string

        if (!userId || !threadId) {
            return res.status(400).json({
                ok: false,
                message: "userId and threadId are required"
            })
        }

        const result = await readChatHistoryTool.invoke({
            userId,
            threadId
        })

        const parsed = typeof result === "string" ? JSON.parse(result) : result
        return res.json(parsed)
    } catch (err: any) {
        console.error("Get chat history error: ", err)
        return res.status(500).json({
            ok: false,
            message: err.message || "Internal Server Error"
        })
    }
}

export const ChatHistoryController = {
    getChatHistory
}

export default ChatHistoryController
