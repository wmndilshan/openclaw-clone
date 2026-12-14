import { tool } from "@langchain/core/tools"
import z from "zod"

export const delegateAgentTool = tool(
    async ({ context, agent_name }) => {
        try {
            if (agent_name === "research_agent") {
                return `<think>__TRANSFER_DEEP_RESEARCH_AGENT__ + ${context}</think>`
            } else if (agent_name === "slack_agent") {
                return `<think>__TRANSFER_SLACK_AGENT__ + ${context}</think>`
            }
        } catch (err) {
            return JSON.stringify({ error: "to delegate a task, you should pass as agent_name: slack_agent, research_agent, ", err })
        }
    },
    {
        name: "delegate_agent",
        description: `this tool allows you to transfert control to another Agnet. you should return this to the user to as final response to initial transfert
        eg: 
        <think>__TRANSFER__ + context
        </think>
        
        Available agents: "slack_agent", "research_agent"
        `,
        schema: z.object({
            context: z.string().describe("Context to Transfert to another agent"),
            agent_name: z
                .enum(["slack_agent", "research_agent"])
                .describe("agent to delegate the work or user input")
        })
    }
)