export function removeThinkingTag(input: string) {
    if (!input) return ""

    return input
        .replace(/<\/?think/gi, "")
        .replace(/__TRANSFER_SLACK_AGENT__/gi, "")
        .replace(/__TRANSFER_DEEP_RESEARCH_AGENT__/gi, "")
        .replace(/^\s*\+\s*/gi, "")
        .trim()
}