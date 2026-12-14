import { NextFunction, Response, Request } from "express"
import jwt from "jsonwebtoken"
import { Types } from "mongoose"

function jwtPayload(userId: Types.ObjectId) {
	const payload = {
		sub: userId.toString(),
		aud: userId.toString(),
		exp: Math.floor(Date.now() / 1000) + 60 * 60 * 2,
		iat: Math.floor(Date.now() / 1000)
	}

	return payload
}

export function signAccessToken(userId: Types.ObjectId): Promise<string> {
	const payload = jwtPayload(userId)
	const key = process.env.JWT_TOKEN_KEY as string

	return new Promise((resolve, reject) => {
		jwt.sign(payload, key, (error, token) => {
			if (error || !token) return reject(error)
			resolve(token)
		})
	})
}

export function signRefreshToken(userId: Types.ObjectId): Promise<string> {
	const payload = jwtPayload(userId)
	const key = process.env.REFRESH_TOKEN_KEY as string

	return new Promise((resolve, reject) => {
		jwt.sign(payload, key, (error, token) => {
			if (error || !token) return reject(error)
			resolve(token)
		})
	})
}

export async function VerifyExpressToken(req: Request, res: Response, next: NextFunction) {
	try {
		const authHeader = req.headers?.authorization
		if (!authHeader || !authHeader.startsWith("Bearer ")) {
			return res.status(401).json({ message: "Unauthorized" })
		}
		const accessToken = authHeader.split(" ")[1]
		const key = process.env.JWT_TOKEN_KEY as string

		const decoded = jwt.verify(accessToken, key)
		;(req as any).user = decoded
		return next()
	} catch (error) {
		return res.status(401).json({ message: "Unauthorized" })
	}
}

export async function generateTokens(userId: Types.ObjectId) {
	const [accessToken, refreshToken] = await Promise.all([
		signAccessToken(userId),
		signRefreshToken(userId)
	])

	return { accessToken, refreshToken }
}
