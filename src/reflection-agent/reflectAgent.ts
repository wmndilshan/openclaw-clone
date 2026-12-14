import { HumanMessage } from "langchain"
import { LLM } from "@/llm/LLM"
import { createAgent } from "langchain"
import { createSkillTools } from "@/tools/skillTools"
import { memoryRoot } from "@/openclaw-memory"
import { SkillHandler } from "./skillHandler"
import { ReflectionInput } from "@/types/skillTypes"
import { buildReflectPrompt } from "./reflectPrompt"
import { writeMemoryTool } from "@/openclaw-memory/tools/writeMemory"
import { MemoryHandler } from "@/openclaw-memory/memory-manager/MemoryHandler"
import { toolMonitoringMiddleware } from "@/app/middleware/toolMonitoring"

export async function runReflectAgent(input: ReflectionInput): Promise<void> {
    const userId = input.userId || input.uesrId || ""
    const { userMessage, executionPath, trace } = input
    const agentRespones = input.agentRespones || input.agentResponse || ""

    console.log(`[reflectAgent] Starting reflection - user: ${userId} | path: ${executionPath}`)

    const skillHandler = new SkillHandler(userId)
    await skillHandler.init()

    const { listSkillTool, createSkillTool, patchSkillTool, readSkillTool } = createSkillTools(userId)
    const { writeMemoryTool: writeTool } = writeMemoryTool(memoryRoot, { userId })

    const agent = createAgent({
        model: LLM.getInstance("deepseek"),
        systemPrompt: buildReflectPrompt(),
        tools: [
            listSkillTool,
            createSkillTool,
            patchSkillTool,
            readSkillTool,
            writeTool
        ],
        middleware: [toolMonitoringMiddleware]
    })

    const memo = new MemoryHandler(memoryRoot, { userId })
    const userProfile = await memo.readMemoryFiles(`MEMORY-${userId}.md`)

    const reflectionInput = `
    ## TRANSACTION TELEMETRY
    Execution Path: ${executionPath}
    Tools Used: ${trace.toolsUsed.length ? trace.toolsUsed.join(", ") : "none"}
    Handoff Occurred (agent delegate a task): ${trace.handoffOccurred}
    ${trace.handoffTarget ? `Handoff Target (executor agent): ${trace.handoffTarget}` : ""}
    Session Success: ${trace.success}
    ${trace.durationMs ? `Duration: ${trace.durationMs}ms` : ""}
    
    ## INTERACTION SNAPSHOT
    <user_message>
    ${userMessage.trim()}
    </user_message>
    
    <agent_response>
    ${agentRespones.trim()}
    </agent_response>
    
    ## CURRENT LONG-TERM MEMORY STACK
    <user_profile>
    ${userProfile?.trim() || "No historical memories recorded yet."}
    </user_profile>
    
    ## IMMEDIATE OBJECTIVE
    1. Invoke "list_skills" immediately to access current capabilities.
    2. Determine if the interaction snapshot paresnets a new habit/constraint (generate skill) or core insight (update)
    3.Update the files only if a genuine delta exists. Do not duplicate.
    `.trim()

    try {
        const result = await agent.invoke({
            messages: [new HumanMessage(reflectionInput)]
        })
    } catch (err) {
        console.error(`[reflectAgent] Error: Reflection failed for user: ${userId}`, err)
    }
}
