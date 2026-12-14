import { appendAFile, createAFile, emptyAFile, fileExists, nowTimeStrig, readAFile, resolveSafePath, todayDateString } from "@/helpers/fileSystemHelpers"
import { UserData } from "@/types/user-types"
import path from "path"

export class MemoryHandler {
    private memoryRoot: string
    private userData: UserData

    constructor(memoryRoot: string, userData: UserData) {
        this.memoryRoot = path.resolve(memoryRoot)
        this.userData = userData
    }

    async init() {
        await this.ensureCoreFiles()
    }

    async ensureCoreFiles() {
        const defaults = [
            {
                path: `MEMORY-${this.userData.userId}.md`,
                content: "# LONGTERM MEMORY\n\n"
            },
            {
                path: `DAILY_LOG_ARCHIVE-${this.userData.userId}.md`,
                content: "# DAILY_LOG_ARCHIVE\n\n"
            },
            {
                path: `${todayDateString()}-${this.userData.userId}.md`,
                content: "# Daily notes\n\n"
            },
            {
                path: `SOUL-${this.userData.userId}.md`,
                content: `# SYSTEM PROMPT\n\nFollow the policy and be helpful. `
            }
        ]

        await this.ensureTodayLog()

        for (const file of defaults) {
            const fullPath = resolveSafePath(this.memoryRoot, file.path)
            if (!(await fileExists(fullPath))) {
                await createAFile(this.memoryRoot, file.path, file.content)
            }
        }
    }

    async ensureTodayLog(now = new Date()) {
        const relativePath = this.todayLogPath(now)
        const fullPath = resolveSafePath(this.memoryRoot, relativePath)
        if (!(await fileExists(fullPath))) {
            await createAFile(this.memoryRoot, relativePath, `# Daily Log ${todayDateString(now)}\n\n`)
        }
        return relativePath
    }

    async logInteraction(role: string, content: string, now = new Date()) {
        const logPath = await this.ensureTodayLog(now)
        const chunk = `## [Time: ${nowTimeStrig(now)}] Role: ${role}\n${content}\n\n`
        await appendAFile(this.memoryRoot, logPath, chunk)
        return logPath
    }

    async logToArchive(role: string, content: string, now = new Date()) {
        const logPath = `DAILY_LOG_ARCHIVE-${todayDateString()}-${this.userData.userId}.md`
        const chunk = `## [Time: ${nowTimeStrig(now)}] Role: ${role}\n${content}\n\n`
        await appendAFile(this.memoryRoot, logPath, chunk)
        return logPath
    }

    async emptyAFileContent() {
        await emptyAFile(this.memoryRoot, this.todayLogPath())
    }

    todayLogPath(now = new Date()) {
        return `${todayDateString(now)}-${this.userData.userId}.md`
    }

    async readMemoryFiles(relativePath: string) {
        const data = await readAFile(this.memoryRoot, relativePath)
        return data ?? ""
    }

    async readToday(now = new Date()) {
        const relativePath = this.todayLogPath(now)
        const data = await readAFile(this.memoryRoot, relativePath)
        return data ?? ""
    }

    async readArchiveFile() {
        try {
            const data = await readAFile(this.memoryRoot, `DAILY_LOG_ARCHIVE-${todayDateString()}-${this.userData.userId}.md`)
            return {
                data,
                exists: true
            }
        } catch (error) {
            return {
                exists: false
            }
        }
    }
}
