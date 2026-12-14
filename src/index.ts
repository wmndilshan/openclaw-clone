import express from "express"
import "dotenv/config"
import { bootstrapApp } from "./app/bootstrap/index"

const app = express()

const PORT = parseInt(process.env.PORT as string, 10) || 5000

bootstrapApp(app, PORT)
