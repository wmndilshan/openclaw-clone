import fs from "fs"
import path from "path"
import { tool } from "@langchain/core/tools"
import { z } from "zod"
import { v4 as uuidv4 } from "uuid"
import { HISTORY_FILE } from "./chatHistoryTools"

const ROOT = process.cwd()
const THREAD_DIR = path.join(ROOT, "public", "threads")

if (!fs.existsSync(THREAD_DIR)) {
    fs.mkdirSync(THREAD_DIR, { recursive: true })
}

const THREAD_FILE = path.join(THREAD_DIR, "threads.json")

export const threadSchema = z.object({
    userId: z.string(),
    threadId: z.string(),
    title: z.string(),
    active: z.boolean(),
    createdAt: z.string()
})


export const createThreadHistoryTool = tool(
    async ({ userId, title }) => {
        try {
            let threads: any[] = []

            if (fs.existsSync(THREAD_FILE)) {
                const data = fs.readFileSync(THREAD_FILE, "utf-8")
                threads = JSON.parse(data)
            }

            threads = threads.map((t: any) => {
                if (t.userId === userId && t.active === true) {
                    return { ...t, active: false }
                }
                return t
            })

            const newThread = {
                userId,
                threadId: uuidv4(),
                title: title || "New Thread",
                active: true,
                createdAt: new Date().toISOString()
            }

            threads.push(newThread)

            fs.writeFileSync(
                THREAD_FILE,
                JSON.stringify(threads, null, 2),
                "utf-8"
            )

            return JSON.stringify(newThread)
        } catch (error) {
            console.error("[ERROR] Create thread error: ", error)
            return JSON.stringify({ error: "Failed to create thread." })
        }
    },
    {
        name: "create_thread",
        description: "Create a new thread. If an active thread exists, deactivate it and create a new active thread",
        schema: z.object({
            userId: z.string(),
            title: z.string().optional()
        })
    }
)

export const readThreadTool = tool(
    async ({ userId, threadId }) => {
        try {
            if (!fs.existsSync(THREAD_FILE)) {
                return "[]"
            }

            const data = fs.readFileSync(THREAD_FILE, "utf-8")
            const threads = JSON.parse(data)

            let threadFound = false

            const updatedThreads = threads.map((t: any) => {
                if (t.userId === userId) {
                    if (t.threadId === threadId) {
                        threadFound = true
                        return { ...t, active: true }
                    }
                    return { ...t, active: false }
                }
                return t
            })

            if (!threadFound) return JSON.stringify({ error: "Thread not Found" })

            fs.writeFileSync(
                THREAD_FILE,
                JSON.stringify(updatedThreads, null, 2),
                "utf-8"
            )

            const userThreads = updatedThreads.filter(
                (t: any) => t.userId === userId
            )

            return JSON.stringify(userThreads)
        } catch (error) {
            console.error("[ERROR] Read thread error: ", error)
            return "[]"
        }
    },
    {
        name: "read_threads",
        description: "Retrieve all threads for a user and activate a specific thread",
        schema: z.object({
            userId: z.string(),
            threadId: z.string()
        })
    }
)

export const getAllThreadByUserTool = tool(
    async ({ userId }) => {
        try {
            if (!fs.existsSync(THREAD_FILE)) {
                return "[]"
            }

            const data = fs.readFileSync(THREAD_FILE, "utf-8")
            const threads = JSON.parse(data)

            const userThreads = threads.filter(
                (t: any) => t.userId === userId
            )

            return JSON.stringify(userThreads)
        } catch (error) {
            console.error("[ERROR] Get all threads error: ", error)
            return "[]"
        }
    },
    {
        name: "get_all_threads_by_user",
        description: "Retrieve all threads for a specific user",
        schema: z.object({
            userId: z.string()
        })
    }
)

export const updateThreadTitleTool = tool(
    async ({ userId, threadId, title }) => {
        try {
            if (!fs.existsSync(THREAD_FILE)) return JSON.stringify({ error: "Thread file not found" })

            const data = fs.readFileSync(THREAD_FILE, "utf-8")
            const threads = JSON.parse(data)

            const threadIndex = threads.findIndex(
                (t: any) => t.userId === userId && t.threadId === threadId
            )

            if (threadIndex === -1) return JSON.stringify({ error: "Thread not found." })

            threads[threadIndex].title = title

            fs.writeFileSync(
                THREAD_FILE,
                JSON.stringify(threads, null, 2),
                "utf-8"
            )

            return JSON.stringify({ message: "Thread title updated successfully.", thread: threads[threadIndex] })
        } catch (error) {
            console.error("[ERROR] Update title error: ", error)
            return JSON.stringify({ error: "Failed to update thread title." })
        }
    },
    {
        name: "update_thread_title",
        description: "Update the title of a specific thread using userId and threadId",
        schema: z.object({
            userId: z.string(),
            threadId: z.string(),
            title: z.string()
        })
    }
)

export const generateThreadTitleTool = tool(
    async ({ userId, threadId, llm }) => {
        try {
            if (!fs.existsSync(HISTORY_FILE)) return false

            const historyRaw = fs.readFileSync(HISTORY_FILE, "utf-8")
            const history = JSON.parse(historyRaw)

            const historyMessage = history.filter(
                (m: any) => m.userId === userId && m.threadId === threadId
            )

            if (historyMessage.length >= 2) {
                const filterTwo = historyMessage
                    .slice(0, 2)
                    .map((m: any) => `role:${m.role} content:${m.content || m.message}`)
                    .join("\n")

                if (!filterTwo) return false

                const response = await llm.invoke([
                    {
                        role: "system",
                        content: "Generate a very short (3-6 words) title summarizing this conversation. No punctuation. No quotes."
                    },
                    {
                        role: "user",
                        content: filterTwo
                    }
                ])

                const generatedTitle = (response.content as string).trim()

                if (!fs.existsSync(THREAD_FILE)) return false

                const threadRaw = fs.readFileSync(THREAD_FILE, "utf-8")
                const threads = JSON.parse(threadRaw)

                const updatedThreads = threads.map((t: any) => {
                    if (t.threadId === threadId && t.userId === userId) {
                        return { ...t, title: generatedTitle }
                    }
                    return t
                })

                fs.writeFileSync(
                    THREAD_FILE,
                    JSON.stringify(updatedThreads, null, 2),
                    "utf-8"
                )

                console.log(`Thread title updated to: ${generatedTitle}`)

                return true
            }

            return false
        } catch (error) {
            console.error("[ERROR] Title generation error: ", error)
            return false
        }
    },
    {
        name: "generate_thread_title",
        description: "Generate a short conversation title based on first two user messages and update thread title",
        schema: z.object({
            userId: z.string(),
            threadId: z.string(),
            llm: z.any()
        })
    }
)
