import { OAuth2Client } from "google-auth-library";
import { User } from "../models/User.js";

const clientId = process.env.GOOGLE_CLIENT_ID;
const client = clientId ? new OAuth2Client(clientId) : null;

export async function authenticateWithGoogleIdToken(idToken) {
    if (!client || !clientId) {
        throw new Error("GOOGLE_CLIENT_ID is not configured on the server.");
    }

    const ticket = await client.verifyIdToken({
        idToken,
        audience: clientId,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
        const err = new Error("Invalid Google account token.");
        err.statusCode = 401;
        throw err;
    }

    if (payload.email_verified === false) {
        const err = new Error("Google email address is not verified.");
        err.statusCode = 403;
        throw err;
    }

    const normalizedEmail = payload.email.toLowerCase();
    const displayName = (payload.name || normalizedEmail.split("@")[0]).slice(0, 80);

    let user = await User.findOne({
        $or: [{ googleId: payload.sub }, { email: normalizedEmail }],
    });

    if (!user) {
        user = await User.create({
            name: displayName,
            email: normalizedEmail,
            googleId: payload.sub,
            avatarUrl: payload.picture || null,
            authProvider: "google",
        });
        return { user, isNewUser: true };
    }

    let dirty = false;
    if (!user.googleId) {
        user.googleId = payload.sub;
        dirty = true;
    }
    if (payload.picture && user.avatarUrl !== payload.picture) {
        user.avatarUrl = payload.picture;
        dirty = true;
    }
    if (dirty) {
        await user.save();
    }

    return { user, isNewUser: false };
}