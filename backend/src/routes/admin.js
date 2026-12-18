import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { User } from "../models/User.js";
import { requireAdmin } from "../middleware/auth.js";
import { getRedisClient } from "../config/redis.js";

export const adminRouter = Router();

adminRouter.use(requireAdmin);
const ADMIN_STATS_CACHE_KEY = "admin:stats:v1";

const updateUserSchema = z.object({
    plan: z.enum(["free", "premium"]).optional(),
    role: z.enum(["user", "admin"]).optional(),
});

function isValidObjectId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

adminRouter.get("/stats", async (_req, res, next) => {
    try {
        const redis = getRedisClient();
        if (redis?.isReady) {
            const cached = await redis.get(ADMIN_STATS_CACHE_KEY).catch(() => null);
            if (cached) {
                return res.json(JSON.parse(cached));
            }
        }

        const [totalUsers, premiumUsers, adminUsers, recentUsers] = await Promise.all([
            User.countDocuments(),
            User.countDocuments({ plan: "premium" }),
            User.countDocuments({ role: "admin" }),
            User.find()
                .sort({ createdAt: -1 })
                .limit(5)
                .select("name email role plan createdAt"),
        ]);

        const payload = {
            stats: {
                totalUsers,
                freeUsers: totalUsers - premiumUsers,
                premiumUsers,
                adminUsers,
            },
            recentUsers,
        };

        if (redis?.isReady) {
            await redis.set(ADMIN_STATS_CACHE_KEY, JSON.stringify(payload), { EX: 30 }).catch(() => { });
        }

        return res.json(payload);
    } catch (error) {
        return next(error);
    }
});

adminRouter.get("/users", async (req, res, next) => {
    try {
        const page = Math.max(1, Number.parseInt(String(req.query.page ?? "1"), 10) || 1);
        const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit ?? "20"), 10) || 20));
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

        const filter = {};
        if (search) {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(escaped, "i");
            filter.$or = [{ name: regex }, { email: regex }];
        }

        const [users, total] = await Promise.all([
            User.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .select("name email role plan createdAt"),
            User.countDocuments(filter),
        ]);

        return res.json({
            users,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
        });
    } catch (error) {
        return next(error);
    }
});

adminRouter.patch("/users/:id", async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: "Invalid user ID." });
        }

        const parsed = updateUserSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ error: "Invalid plan or role value." });
        }

        const updates = {};
        if (parsed.data.plan !== undefined) updates.plan = parsed.data.plan;
        if (parsed.data.role !== undefined) updates.role = parsed.data.role;

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: "Provide a plan or role to update." });
        }

        if (req.user.id === id && updates.role && updates.role !== "admin") {
            return res.status(400).json({ error: "You cannot remove your own admin role." });
        }

        const updated = await User.findByIdAndUpdate(
            id,
            { $set: updates },
            { returnDocument: "after", runValidators: true }
        ).select("name email role plan createdAt");

        if (!updated) {
            return res.status(404).json({ error: "User not found." });
        }

        await getRedisClient()?.del(ADMIN_STATS_CACHE_KEY).catch(() => { });
        return res.json({ user: updated });
    } catch (error) {
        return next(error);
    }
});

adminRouter.delete("/users/:id", async (req, res, next) => {
    try {
        const { id } = req.params;
        if (!isValidObjectId(id)) {
            return res.status(400).json({ error: "Invalid user ID." });
        }

        if (req.user.id === id) {
            return res.status(400).json({ error: "You cannot delete your own account." });
        }

        const deleted = await User.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({ error: "User not found." });
        }

        await getRedisClient()?.del(ADMIN_STATS_CACHE_KEY).catch(() => { });
        return res.status(204).end();
    } catch (error) {
        return next(error);
    }
});