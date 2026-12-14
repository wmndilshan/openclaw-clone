import express, { Request, Response } from "express"
import { WhatsAppService } from "./services/WhatsAppService"

let _whatsAppService: WhatsAppService | null = null
function getWhatsApp(): WhatsAppService {
    if (!_whatsAppService) _whatsAppService = new WhatsAppService()
    return _whatsAppService
}

export function setupWhatsAppRoutes(router: express.Router) {
    router.post("/whatsapp", async (req: Request, res: Response) => {
        try {
            const { to, text } = req.body
            if (!to || !text) {
                return res.status(400).json({ ok: false, error: "Missing required 'to' or 'text' in request body" })
            }

            const whatsApp = getWhatsApp()
            const result = await whatsApp.sendMessage({ to, text })
            return res.json({ ok: true, res: result })
        } catch (err: unknown) {
            console.error("WhatsApp controller error: ", err instanceof Error ? err.message : err)
            return res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Internal Server Error" })
        }
    })

    return router
}

