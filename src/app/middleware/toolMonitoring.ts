import { createMiddleware } from "langchain"

export const toolMonitoringMiddleware = createMiddleware({
    name: "ToolMonitoringMiddleware",
    wrapToolCall: async (request, handler) => {
        const toolName = request.toolCall?.name || (request as any).tool?.name || "unknown_tool"
        console.log(`Agent calling tool: ${toolName}`)

        return await handler(request)
    }
})
