import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { authRouter } from "./routes/auth.js";
import { adminRouter } from "./routes/admin.js";
import { toolsRouter } from "./routes/tools.js";
import { optionalAuth } from "./middleware/auth.js";
import { RedisStore } from "rate-limit-redis";
import { getRedisClient } from "./config/redis.js";

export function createApp() {
    const app = express();
    const configuredOrigins = (process.env.FRONTEND_ORIGIN ?? "http://localhost:3000")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
    const corsOrigin = configuredOrigins.length === 1
        ? configuredOrigins[0]
        : (origin, callback) => {
            callback(null, !origin || configuredOrigins.includes(origin));
        };

    // Trust reverse proxy headers (Nginx, Cloudflare, ALB) so req.ip and secure cookies work accurately.
    if (process.env.TRUST_PROXY === "true" || process.env.NODE_ENV === "production") {
        app.set("trust proxy", 1);
    }

    app.disable("x-powered-by");
    app.use(helmet());
    app.use(cors({ origin: corsOrigin, credentials: true }));
    app.use(express.json({ limit: "16kb" }));
    app.use(cookieParser());

    function buildLimiterStore(prefix) {
        const client = getRedisClient();
        if (!client?.isReady) {
            return undefined;
        }
        return new RedisStore({
            prefix: `rl:${prefix}:`,
            sendCommand: (...args) => client.sendCommand(args),
        });
    }

    const authLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 60,
        store: buildLimiterStore("auth"),
        standardHeaders: "draft-7",
        legacyHeaders: false,
    });

    const toolsLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 120,
        store: buildLimiterStore("tools"),
        standardHeaders: "draft-7",
        legacyHeaders: false,
    });

    const adminLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 240,
        store: buildLimiterStore("admin"),
        standardHeaders: "draft-7",
        legacyHeaders: false,
    });

    app.use("/api/auth", authLimiter);
    app.use("/api/tools", toolsLimiter);
    app.use("/api/admin", adminLimiter);

    app.use(optionalAuth);

    app.get("/api/health", (_req, res) => {
        res.json({
            status: "ok",
            pid: process.pid,
            uptime: Math.floor(process.uptime()),
        });
    });

    app.use("/api/auth", authRouter);
    app.use("/api/admin", adminRouter);
    app.use("/api/tools", toolsRouter);

    app.use((_req, res) => {
        res.status(404).json({ error: "Route not found." });
    });

    app.use((error, _req, res, _next) => {
        if (error instanceof Error && error.name === "MulterError") {
            return res.status(413).json({
                error: "Upload limit exceeded. Use files under the configured size limit.",
            });
        }
        console.error(`[PID ${process.pid}] Request failed:`, error);
        return res.status(500).json({
            error: "The request could not be completed. Check that the PDF is valid and try again.",
        });
    });

    return app;
}