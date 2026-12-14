import { ChatDeepSeek } from "@langchain/deepseek"
import { ChatGoogleGenerativeAI } from "@langchain/google-genai"
import { BaseChatModel } from "@langchain/core/language_models/chat_models"

export type LLMType = "deepseek" | "gemini"

export class LLM {
    private static instances: Partial<Record<LLMType, BaseChatModel>> = {}

    private constructor() { }

    public static getInstance(type: LLMType = "deepseek"): BaseChatModel {
        if (!LLM.instances[type]) {
            switch (type) {
                case "deepseek":
                    if (!process.env.DEEPSEEK_API_KEY) throw new Error("DEEPSEEK_API_KEY is not set")
                    LLM.instances[type] = new ChatDeepSeek({
                        model: "deepseek-chat",
                        temperature: 0.7,
                        apiKey: process.env.DEEPSEEK_API_KEY
                    })
                    break

                case "gemini":
                    const geminiApiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
                    if (!geminiApiKey) throw new Error("GEMINI_API_KEY or GOOGLE_API_KEY is not set")
                    LLM.instances[type] = new ChatGoogleGenerativeAI({
                        model: "gemini-1.5-flash",
                        temperature: 0.7,
                        apiKey: geminiApiKey
                    })
                    break

                default:
                    throw new Error(`Unsupported LLM type: ${type}`)
            }
        }

        return LLM.instances[type]!
    }
}

export default LLM