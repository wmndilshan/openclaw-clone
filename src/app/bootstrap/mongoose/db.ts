import mongoose from "mongoose"

export function dbConnection() {
	return mongoose
		.connect(process.env.DB_URL as string)
		.then(() => console.log("Connected!"))
		.catch((err) => console.log("Db connection Error!", err))
}
