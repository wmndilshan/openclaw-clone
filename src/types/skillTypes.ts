export interface SkillVersion {
    version: number
    steps: string[]
    description: string
    updatedAt: string
    patchReason: string
}

export interface SKill {
    id: string
    name: string
    description: string
    steps: string[]
    tags: string[]
    triggerPatterns: string[]
    agentSource: string
    usageCount: number
    successRate: number
    suceessRate?: number
    version: number
    versionHistory: SkillVersion[]
    createdAt: string
    updatedAt: string
    context?: string
}

export type NudgType = "CREATE" | "PATCH" | "SKIP"

export interface NugeSignal {
    type: NudgType
    skillId?: string
    skillName?: string
}

export interface ReflectionTrace {
    toolsUsed: string[]
    handoffOccurred: boolean
    handoffTarget?: string
    success: boolean
    durationMs?: number
}

export interface ReflectionInput {
    userId: string
    uesrId?: string
    userMessage: string
    agentResponse?: string
    agentRespones?: string
    executionPath: string
    trace: ReflectionTrace
}
