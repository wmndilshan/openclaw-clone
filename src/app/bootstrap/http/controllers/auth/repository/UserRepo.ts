import { GoogleUserType } from "@/types/user-types"
import { User } from "@/models/UserSchema"
import { generateTokens } from "@/helpers/jwt"

export class UserRepo {
	private static instance: UserRepo

	public static getInstance(): UserRepo {
		if (!UserRepo.instance) UserRepo.instance = new UserRepo()
		return UserRepo.instance
	}

	async createUser(userProps: GoogleUserType, token: { accessToken: string, refreshToken: string }) {
		const id = userProps?._json?.sub || userProps?.id
		const name = userProps?._json?.name || userProps?.displayName
		const picture = userProps?._json?.picture || userProps?.photos?.[0]?.value
		const email = userProps?._json?.email || userProps?.emails?.[0]?.value
		const existingUser = (email ? await User.findOne({ email }) : null) || (id ? await User.findOne({ googleId: id }) : null)

		if (!existingUser) {

			const user = new User({
				name: name,
				email: email,
				image: picture,
				googleAccessToken: token?.accessToken,
				googleRefreshToken: token?.refreshToken,
				googleId: id
			})

			const newUser = await user.save()
			const { accessToken, refreshToken } = await generateTokens(newUser._id)

			return {
				authData: {
					...newUser.toObject(), token: { accessToken, refreshToken }
				}
			}
		} else {

			const user = await User.findByIdAndUpdate(
				existingUser._id,
				{
					googleAccessToken: token?.accessToken,
					googleRefreshToken: token?.refreshToken,
				}, { new: true, runValidators: true })

			const updateUser = user?.toObject()
			const { accessToken, refreshToken } = await generateTokens(existingUser._id)

			return {
				authData: {
					...updateUser, token: { accessToken, refreshToken }
				}
			}
		}
	}
}
