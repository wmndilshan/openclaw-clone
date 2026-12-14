import { SKill, SkillVersion } from "@/types/skillTypes"
import fs from "fs/promises"
import path from "path"
import { v4 as uuidv4 } from "uuid"

export const skillsRoot = path.resolve(process.cwd(), "public", "skills")

type CreateSkillInput = Omit<
    SKill,
    "id" | "createdAt" | "updatedAt" | "version" | "versionHistory" | "usageCount" | "successRate" | "suceessRate"
>

type PatchSkillInput = Partial<Pick<SKill, "steps" | "description" | "tags" | "triggerPatterns" | "context">>

export class SkillHandler {
    private skillsDir: string
    private skillsFile: string
    private userId: string

    constructor(userId: string) {
        this.userId = userId
        this.skillsDir = path.join(skillsRoot, userId)
        this.skillsFile = path.join(this.skillsDir, "skills.json")
    }

    async init(): Promise<void> {
        await fs.mkdir(this.skillsDir, { recursive: true })

        try {
            await fs.access(this.skillsFile)
        } catch {
            await fs.writeFile(this.skillsFile, JSON.stringify({ skills: [] }, null, 2), "utf-8")
        }
    }

    async readAll(): Promise<SKill[]> {
        const raw = await fs.readFile(this.skillsFile, "utf-8")
        const parsed = JSON.parse(raw)
        return parsed.skills ?? []
    }

    async writeAll(skills: SKill[]): Promise<void> {
        await fs.writeFile(this.skillsFile, JSON.stringify({ skills }, null, 2), "utf-8")
    }

    async createSkill(data: CreateSkillInput): Promise<SKill> {
        const skills = await this.readAll()

        const dupe = skills.find(s => s.name.toLowerCase() === data.name.toLowerCase())
        if (dupe) throw new Error(`Skill "${data.name}" already exists. Use patchSkill instead.`)

        const now = new Date().toISOString()
        const skill: SKill = {
            ...data,
            id: uuidv4(),
            createdAt: now,
            updatedAt: now,
            version: 1,
            versionHistory: [],
            usageCount: 0,
            successRate: 1.0,
            suceessRate: 1.0,
        }

        skills.push(skill)
        await this.writeAll(skills)
        console.log(`[SkillHandler]: Created skill: "${skill.name}" (${skill.id})`)
        return skill
    }

    async patchSkill(skillId: string, patch: PatchSkillInput, patchReason: string): Promise<SKill> {
        const skills = await this.readAll()
        const idx = skills.findIndex(s => s.id === skillId)
        if (idx === -1) throw new Error(`Skill "${skillId}" not found.`)

        const existing = skills[idx]

        const snapshot: SkillVersion = {
            version: existing.version,
            steps: existing.steps,
            description: existing.description,
            updatedAt: existing.updatedAt,
            patchReason
        }

        const updated: SKill = {
            ...existing,
            ...patch,
            version: (existing.version || 1) + 1,
            updatedAt: new Date().toISOString(),
            versionHistory: [...(existing.versionHistory ?? []), snapshot]
        }

        skills[idx] = updated
        await this.writeAll(skills)
        console.log(`[SkillHandler]: Patched skill: "${updated.name}" (${updated.id}) to v${updated.version}`)
        return updated
    }

    async findById(id: string): Promise<SKill | null> {
        const skills = await this.readAll()
        return skills.find(s => s.id === id) ?? null
    }

    async findByName(name: string): Promise<SKill | null> {
        const skills = await this.readAll()
        return skills.find(s => s.name.toLocaleLowerCase() === name.toLocaleLowerCase()) ?? null
    }

    async searchByTags(tags: string[]): Promise<SKill[]> {
        const skills = await this.readAll()
        return skills.filter(s => tags.some(tag => s.tags.map(t => t.toLocaleLowerCase()).includes(tag.toLocaleLowerCase())))
    }

    async recordUsage(skillId: string, success: boolean = true): Promise<SKill | null> {
        const skills = await this.readAll()
        const idx = skills.findIndex(s => s.id === skillId)
        if (idx === -1) return null

        const existing = skills[idx]
        const currentCount = Number.isNaN(existing.usageCount) ? 0 : (existing.usageCount ?? 0)
        const currentRate = existing.successRate ?? existing.suceessRate ?? 1.0
        const validRate = Number.isNaN(currentRate) ? 1.0 : currentRate

        const newCount = currentCount + 1
        const successfulCount = (validRate * currentCount) + (success ? 1 : 0)
        const rawRate = newCount > 0 ? successfulCount / newCount : 1.0
        const newRate = Number.isNaN(rawRate) ? 1.0 : Number(rawRate.toFixed(2))

        existing.usageCount = newCount
        existing.successRate = newRate
        existing.suceessRate = newRate

        skills[idx] = existing
        await this.writeAll(skills)
        return existing
    }

    formatForContext(skills: SKill[]): string {
        if (!skills.length) return ""
        return skills
            .map(s => {
                const rate = s.successRate ?? s.suceessRate ?? 1.0
                const percent = Number.isNaN(rate) ? 100 : Math.round(rate * 100)
                const usage = Number.isNaN(s.usageCount) ? 0 : (s.usageCount ?? 0)

                return `
            ### Skill: ${s.name} (v${s.version} . used ${usage}x . ${percent}% success)
            **When to use:** ${s.triggerPatterns.join(' | ')}
            **What it does:** ${s.description}
            **Steps:**
            ${s.steps.map((step, i) => `${i + 1}. ${step}`).join("\n")}
            **Tags:** ${s.tags.join(", ")}
            ${s.context ? `**Notes:** ${s.context}` : ""}
            `.trim()
            })
            .join("\n\n--\n\n")
    }
}
