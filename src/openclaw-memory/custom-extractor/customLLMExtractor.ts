import { LLM } from "@/llm/LLM"
import { HumanMessage, SystemMessage } from "@langchain/core/messages"
import { CUSTOM_LLM_EXTRACTOR_PROMPT } from "../prompt/prompt"

export async function customLLMExtractor(query: string, doc: string) {
    const llm = LLM.getInstance()

    const response = await llm.invoke([
        new SystemMessage(CUSTOM_LLM_EXTRACTOR_PROMPT),
        new HumanMessage(`
            User Question:
            <user_questions>
            ${query}
            </user_questions>
            
            Retrieved Data:
            <retrieved_data>
            ${doc}
            </retrieved_data>`)
    ])

    return response?.content
}
