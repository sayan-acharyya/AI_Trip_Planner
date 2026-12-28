import { CookieOptions, Request, Response } from "express";
import { auth } from "../configs/firebase.js";
import { prisma } from "../configs/prisma.js";
 

interface googleAuthBody {
    firebaseToken: String
}

const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: process.env.SECURE === "true",
    sameSite: process.env.SAME_SITE === "none" ? "none" : "strict",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/"
}

export const googleAuth = async (req: Request<{}, {}, googleAuthBody>, res: Response) => {
    try {
        const { firebaseToken } = req.body

        if (!firebaseToken || typeof firebaseToken !== "string") {
            return res.status(400).json({ success: false, message: "Firebase token is required" })
        }

        const decodedToken = await auth.verifyIdToken(firebaseToken, true)

        const {
            uid: firebaseUid,
            email,
            name,
            picture,
            email_verified
        } = decodedToken


        if (!email || !email_verified) {
            return res.status(400).json({ success: false, message: "verified email is required" })
        }

        const user = await prisma.user.upsert({
            where: {
                firebaseUid
            },
            update: {
                email,
                name: name || null,
                photoUrl: picture || null
            },
            create: {
                firebaseUid,
                email,
                name: name || null,
                photoUrl: picture || null
            }
        })

        const cookieSession = await auth.createSessionCookie
            (firebaseToken,
                {
                    expiresIn: cookieOptions.maxAge!
                })

        res.cookie("token", cookieSession, cookieOptions)

        return res.status(200).json({
            success: true,
            message: "Google login successful",
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                photoUrl: user.photoUrl,
                role: user.role,
                tripCoins: user.tripCoins
            }
        })
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Google Authentication Failed!"
        })

    }
}


export const logout = async (req: Request, res: Response) => {
    res.clearCookie("token", cookieOptions)
    return res.status(200).json({
        success: true,
        message: "Logged out successfully"
    })
}