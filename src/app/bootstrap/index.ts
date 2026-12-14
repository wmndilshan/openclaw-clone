import { Express } from "express"
import { expressServer } from "./express/expressServer"
import { dbConnection } from "./mongoose/db"

export async function bootstrapApp(app: Express, PORT: number) {
	dbConnection()
	expressServer(app, PORT)
}
