import fs from "fs"
import path from "path"
import { tool } from "@langchain/core/tools"
import { z } from "zod"
import { v4 as uuidv4 } from "uuid"

const ROOT = process.cwd()
const CHAT_HISTORY_DIR = path.join(ROOT, "public", "chat-history")

if (!fs.existsSync(CHAT_HISTORY_DIR)) {
    fs.mkdirSync(CHAT_HISTORY_DIR, { recursive: true })
}

export const HISTORY_FILE = path.join(CHAT_HISTORY_DIR, "chat-history.json")

export const messageSchema = z.object({
    id: z.string(),
    role: z.enum(["user", "ai"]),
    userId: z.string(),
    threadId: z.string(),
    content: z.string(),
    thinking: z.string().optional()
})

export const writeToChatHistoryTool = tool(
    async ({ messages }) => {
        try {
            let history: any[] = []

            if (fs.existsSync(HISTORY_FILE)) {
                const data = fs.readFileSync(HISTORY_FILE, "utf-8")
                history = JSON.parse(data)
            }

            history.push(...messages)

            fs.writeFileSync(
                HISTORY_FILE,
                JSON.stringify(history, null, 2),
                "utf-8"
            )

            if (messages.length > 0) return { chatHistoryId: messages[0]?.id }
            else return { chatHistoryId: undefined }

        } catch (error) {
            console.error("[ERROR] Write chat history error: ", error)
            return JSON.stringify({ error: "Failed to write chat history." })
        }
    },
    {
        name: "write_chat_history",
        description: "Write conversation to chat-history",
        schema: z.object({
            messages: z.array(messageSchema)
        })
    }
)

export const readChatHistoryTool = tool(
    async ({ userId, threadId }) => {
        try {
            if (!fs.existsSync(HISTORY_FILE)) {
                return "[]"
            }

            const data = fs.readFileSync(HISTORY_FILE, "utf-8")
            const history = JSON.parse(data)

            const filtered = history.filter((item: any) => {
                if (userId && threadId) {
                    return item.userId === userId && item.threadId === threadId
                }
                return item.userId === userId && item.threadId === threadId
            })

            return JSON.stringify(filtered)
        } catch (error) {
            console.error("[ERROR] Get chat history error: ", error)
            return "[]"
        }
    },
    {
        name: "read_chat_history",
        description: "Retrieve chat history entries for a given user and thread",
        schema: z.object({
            userId: z.string(),
            threadId: z.string()
        })
    }
)

export const getChatHistoryTool = readChatHistoryTool