import express, { Request, Response } from "express"
import { SlackService } from "./services/SlackService"

type Action =
    | { action: "sendMessage" }
    | { action: "listMessages" }
    | { action: "listChannels" }
    | { action: "deleteMessage" }

let _slack: SlackService | null = null
function getSlack(): SlackService {
    if (!_slack) _slack = new SlackService()
    return _slack
}

export function setupSlackRoutes(router: express.Router) {
    router.post("/slack", async (req: Request, res: Response) => {
        try {
            console.log("===========slack conroller============")

            const body = req.body as Action
            const slack = getSlack()

            switch (body.action) {
                case "sendMessage": {
                    const result = await slack.sendMessage({ channel: "xxx", text: "hello everyone, update: deploy xxx" })
                    return res.json({ ok: true, res: result })
                }
                case "listChannels": {
                    const result = await slack.listChannels()
                    return res.json({ ok: true, res: result })
                }
                case "listMessages": {
                    const result = await slack.listMessages("xxx")
                    return res.json({ ok: true, res: result })
                }
                case "deleteMessage": {
                    const result = await slack.deleteMessage({ channelId: "xxx", ts: "yyy" })
                    return res.json({ ok: true, res: result })
                }
                default:
                    return res.status(400).send("Invalid action")
            }

        } catch (err: unknown) {
            console.log(err instanceof Error ? err.message : "Unknown error")
            return res.status(500).send("Internal Server Error")
        }
    })

    return router
}