import { createThreadHistoryTool, getAllThreadByUserTool, updateThreadTitleTool, readThreadTool } from "@/shared-tools/threadTools"
import { Request, Response } from "express"

export const createThread = async (req: Request, res: Response) => {
    try {
        const { userId, title } = req.body

        if (!userId) {
            return res.status(400).json({
                error: "userId is required"
            })
        }

        const result = await createThreadHistoryTool.invoke({
            userId,
            title
        })

        const parsed = typeof result === "string" ? JSON.parse(result) : result
        return res.status(201).json(parsed)
    } catch (error) {
        console.error("[ERROR] Create thread API error: ", error)
        return res.status(500).json({
            error: "Failed to create thread"
        })
    }
}

export const updateThreadTitle = async (req: Request, res: Response) => {
    try {
        const paramId = Array.isArray(req.params.threadId) ? req.params.threadId[0] : req.params.threadId
        const threadId = paramId || req.body.threadId || req.body.theradId
        const { userId, title } = req.body

        if (!userId || !threadId || !title) {
            return res.status(400).json({
                error: "userId, threadId, and title are required"
            })
        }

        const result = await updateThreadTitleTool.invoke({
            userId,
            threadId: String(threadId),
            title
        })

        const parsed = typeof result === "string" ? JSON.parse(result) : result
        return res.json(parsed)
    } catch (error) {
        console.error("[ERROR] Update thread title API error: ", error)
        return res.status(500).json({
            error: "Failed to update thread title"
        })
    }
}

export const getAllThreads = async (req: Request, res: Response) => {
    try {
        const userId = (req.query.userId || req.body?.userId) as string

        if (!userId) {
            return res.status(400).json({
                error: "userId query parameter is required"
            })
        }

        const result = await getAllThreadByUserTool.invoke({
            userId
        })

        const parsed = typeof result === "string" ? JSON.parse(result) : result
        return res.json(parsed)
    } catch (error) {
        console.error("[ERROR] Get all threads API error: ", error)
        return res.status(500).json({
            error: "Failed to fetch threads"
        })
    }
}

export const getThreadById = async (req: Request, res: Response) => {
    try {
        const paramId = Array.isArray(req.params.threadId) ? req.params.threadId[0] : req.params.threadId
        const threadId = String(paramId)
        const userId = (req.query.userId || req.body?.userId) as string

        if (!userId) {
            return res.status(400).json({
                error: "userId is required"
            })
        }

        const result = await readThreadTool.invoke({
            userId,
            threadId
        })

        const parsed = typeof result === "string" ? JSON.parse(result) : result
        return res.json(parsed)
    } catch (error) {
        console.error("[ERROR] Read thread API error: ", error)
        return res.status(500).json({
            error: "Failed to read thread"
        })
    }
}

export const ThreadController = {
    createThread,
    updateThreadTitle,
    getAllThreads,
    getThreadById
}

export default ThreadController
