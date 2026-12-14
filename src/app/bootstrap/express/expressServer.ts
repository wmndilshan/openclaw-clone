import express, { Router } from "express"
import cors from "cors"
import { Express, Response, Request } from "express"

import { handleExpressError } from "../exceptions/handleExpressError"

import passport from "passport"
import session from "express-session"
import { Strategy as GoogleStrategy } from "passport-google-oauth20"
import MongoStore from "connect-mongo"
import { UserRepo } from "../http/controllers/auth/repository/UserRepo"
import { ThreadController, createThread, updateThreadTitle, getAllThreads, getThreadById } from "../http/controllers/threads/ThreadController"
import { ChatController, postChatStream } from "../http/controllers/agent/ChatController"
import { ChatHistoryController, getChatHistory } from "../http/controllers/agent/ChatHistoryController"
import { ListenningToSlackEvents } from "../http/controllers/slack/webhooks/slackEvents"
import { setupSlackRoutes } from "../http/controllers/slack/slackController"
import { ListenningToWhatsAppEvents } from "../http/controllers/whatsapp/webhooks/whatsappEvents"
import { setupWhatsAppRoutes } from "../http/controllers/whatsapp/whatsappController"
import { LLM } from "@/llm/LLM"
import { OpenClaw } from "@/openclaw-memory"

export function expressServer(app: Express, PORT: number) {
	const router = Router()

	app.use(cors({
		origin: process.env.FRONT_APP_URL || true,
		credentials: true
	}))

	app.use(express.json())
	app.use(express.urlencoded({ extended: true }))

	app.get("/", async (req: Request, res: Response) => {
		res.json({ message: "server is up" })
	})

	const sess: session.SessionOptions = {
		store: MongoStore.create({
			mongoUrl: process.env.DB_URL,
			collectionName: "sessions"
		}),
		secret: process.env.COOKIE_KEY as string,
		resave: false,
		saveUninitialized: false,
		cookie: { secure: process.env.NODE_ENV === "production" }
	}

	if (process.env.NODE_ENV === "production") {
		app.set("trust proxy", 1)
	}

	app.use(session(sess))
	app.use(passport.initialize())
	app.use(passport.session())

	passport.use(
		new GoogleStrategy(
			{
				clientID: process.env.GOOGLE_CLIENT_ID as string,
				clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
				callbackURL: process.env.CALL_BACK_URL
			},
			async (accessToken: string, refreshToken: string, profile: any, done: any) => {
				try {
					console.log("Create user....")
					const user = await UserRepo.getInstance().createUser(profile, { accessToken, refreshToken })
					return done(null, user)
				} catch (err) {
					return done(err)
				}
			}
		)
	)

	passport.serializeUser((user: any, done) => {
		done(null, user)
	})

	passport.deserializeUser(async (obj: any, done) => {
		try {
			done(null, obj)
		} catch (err) {
			done(err)
		}
	})

	app.get(
		"/auth/google",
		passport.authenticate("google", {
			scope: [
				"profile",
				"email"
			],
			accessType: "offline",
			prompt: "consent"
		})
	)

	app.get(
		"/auth/google/callback",
		passport.authenticate("google", {
			failureRedirect: "/auth/login",
			successRedirect: process.env.FRONT_APP_URL
		})
	)

	app.get(
		"/auth/me",
		(req: any, res: any) => {
			if (!req.user) return res.status(401).json({ error: "Not logged in" })
			return res.json(req.user)
		}
	)

	app.get(
		"/test-openclaw",
		async (req: any, res: any) => {
			const llm = LLM.getInstance("deepseek")
			const { invokeOpenClaw } = await OpenClaw({ model: llm, userId: "001" })
			const result = await invokeOpenClaw("Hello")
			res.json({ result })
		}
	)

	// API Endpoints (/api/###)
	// Chat endpoints
	router.post("/api/chat", postChatStream)

	// Chat history endpoints
	router.get("/api/chat-history", getChatHistory)
	router.get("/api/chat-history/:threadId", getChatHistory)

	// Thread endpoints
	router.post("/api/threads", createThread)
	router.get("/api/threads", getAllThreads)
	router.get("/api/threads/:threadId", getThreadById)
	router.patch("/api/threads", updateThreadTitle)
	router.patch("/api/threads/:threadId", updateThreadTitle)

	// Slack endpoints
	ListenningToSlackEvents(router)
	setupSlackRoutes(router)

	// WhatsApp endpoints
	ListenningToWhatsAppEvents(router)
	setupWhatsAppRoutes(router)

	app.use(router)

	app.use(handleExpressError)

	app.listen(PORT, () => {
		console.log(`Express server is running at http://localhost:${PORT}`)
	})
}
