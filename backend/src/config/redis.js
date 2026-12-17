import { createClient } from "redis";

let redisClient = null;
let connectPromise = null;

export function getRedisClient() {
    return redisClient;
}

export async function connectRedis() {
    if (!process.env.REDIS_URL) {
        return null;
    }

    if (redisClient?.isReady) {
        return redisClient;
    }

    if (connectPromise) {
        return connectPromise;
    }

    const client = createClient({
        url: process.env.REDIS_URL,
        socket: {
            connectTimeout: 5000,
            reconnectStrategy: (retries) => Math.min(retries * 100, 3000),
        },
    });

    client.on("error", (err) => {
        console.error(`[PID ${process.pid}] Redis client error:`, err);
    });

    connectPromise = client
        .connect()
        .then(() => {
            redisClient = client;
            console.log(`[PID ${process.pid}] Connected to Redis.`);
            return redisClient;
        })
        .catch((err) => {
            console.warn(`[PID ${process.pid}] Redis unavailable, falling back to memory:`, err.message);
            return null;
        })
        .finally(() => {
            connectPromise = null;
        });

    return connectPromise;
}

export async function closeRedis() {
    if (redisClient) {
        try {
            await redisClient.quit();
        } catch {
            redisClient.destroy();
        } finally {
            redisClient = null;
        }
    }
}