import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { User } from "../models/User.js";
import { authenticateWithGoogleIdToken } from "../utils/googleAuth.js";

export const authRouter = Router();

const allowedOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";

authRouter.use((req, res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
        const origin = req.get("origin");
        if (origin && origin !== allowedOrigin) {
            return res.status(403).json({ error: "Request origin is not allowed." });
        }
    }
    return next();
});

const credentialsSchema = z.object({
    email: z
        .string()
        .email()
        .max(254)
        .transform((value) => value.toLowerCase()),
    password: z.string().min(10).max(128),
});

const registerSchema = credentialsSchema.extend({
    name: z.string().trim().min(1).max(80),
});

const googleAuthSchema = z.object({
    idToken: z.string().min(20),
});

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
        throw new Error("JWT_SECRET must be at least 32 characters.");
    }
    return secret;
}

function getCookieOptions(includeMaxAge = true) {
    const isProd = process.env.NODE_ENV === "production";
    const options = {
        httpOnly: true,
        secure: isProd,
        sameSite: isProd ? "none" : "lax",
        path: "/",
    };
    if (includeMaxAge) {
        options.maxAge = 7 * 24 * 60 * 60 * 1000;
    }
    return options;
}

function setSession(res, user) {
    const secret = getJwtSecret();
    const token = jwt.sign({ role: user.role }, secret, {
        subject: user.id,
        expiresIn: "7d",
    });
    res.cookie("pdf_master_session", token, getCookieOptions(true));
}

function serializeUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        plan: user.plan,
        authProvider: user.authProvider,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
    };
}

authRouter.post("/register", async (req, res, next) => {
    try {
        const parsed = registerSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                error: "Enter a name, valid email, and password (10–128 characters).",
            });
        }

        const existing = await User.exists({ email: parsed.data.email });
        if (existing) {
            return res.status(409).json({ error: "An account with this email already exists." });
        }

        const passwordHash = await bcrypt.hash(parsed.data.password, 12);

        let user;
        try {
            user = await User.create({
                name: parsed.data.name,
                email: parsed.data.email,
                passwordHash,
                authProvider: "local",
            });
        } catch (error) {
            if (error && typeof error === "object" && error.code === 11000) {
                return res.status(409).json({ error: "An account with this email already exists." });
            }
            throw error;
        }

        setSession(res, user);
        return res.status(201).json({ user: serializeUser(user) });
    } catch (error) {
        return next(error);
    }
});

authRouter.post("/login", async (req, res, next) => {
    try {
        const parsed = credentialsSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ error: "Enter a valid email and password." });
        }

        const user = await User.findOne({ email: parsed.data.email }).select("+passwordHash");
        if (!user || !user.passwordHash) {
            return res.status(401).json({
                error: "Email or password is incorrect, or this account uses Google sign-in.",
            });
        }

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) {
            return res.status(401).json({ error: "Email or password is incorrect." });
        }

        setSession(res, user);
        return res.json({ user: serializeUser(user) });
    } catch (error) {
        return next(error);
    }
});

authRouter.post("/google", async (req, res, next) => {
    try {
        const parsed = googleAuthSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ error: "Google idToken is required." });
        }

        const { user, isNewUser } = await authenticateWithGoogleIdToken(parsed.data.idToken);
        setSession(res, user);

        return res.status(isNewUser ? 201 : 200).json({
            user: serializeUser(user),
            isNewUser,
        });
    } catch (error) {
        if (error && typeof error.statusCode === "number") {
            return res.status(error.statusCode).json({ error: error.message });
        }
        return next(error);
    }
});

authRouter.post("/logout", (_req, res) => {
    res.clearCookie("pdf_master_session", getCookieOptions(false));
    return res.status(204).end();
});

authRouter.get("/me", async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({ error: "Sign in to view your account." });
        }

        const user = await User.findById(req.user.id).select(
            "name email role plan authProvider avatarUrl createdAt"
        );
        if (!user) {
            return res.status(401).json({ error: "Account not found." });
        }

        return res.json({ user: serializeUser(user) });
    } catch (error) {
        return next(error);
    }
});