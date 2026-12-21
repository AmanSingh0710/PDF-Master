import "dotenv/config";
import cluster from "node:cluster";
import os from "node:os";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { verifyOfficeConverter } from "./services/advancedTools.js";
import { connectRedis, closeRedis } from "./config/redis.js";

const port = Number(process.env.PORT ?? 4000);
const configuredWorkers = Number.parseInt(process.env.WORKERS ?? "", 10);
const workerCount =
    Number.isFinite(configuredWorkers) && configuredWorkers > 0
        ? Math.min(configuredWorkers, os.availableParallelism())
        : os.availableParallelism();

if (process.env.NODE_ENV === "production" && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
    throw new Error("Set JWT_SECRET to a random value of at least 32 characters.");
}

async function connectServices() {
    if (process.env.MONGODB_URI) {
        const readPreference = process.env.MONGO_READ_PREFERENCE || "primaryPreferred";
        const maxPoolSize = Number.parseInt(process.env.MONGO_MAX_POOL_SIZE ?? "50", 10) || 50;
        const minPoolSize = Number.parseInt(process.env.MONGO_MIN_POOL_SIZE ?? "10", 10) || 10;

        await mongoose.connect(process.env.MONGODB_URI, {
            maxPoolSize,
            minPoolSize,
            readPreference,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        });
        console.log(`[PID ${process.pid}] Connected to MongoDB (readPreference=${readPreference}).`);
    } else {
        console.warn(`[PID ${process.pid}] MONGODB_URI is not set; account routes are unavailable.`);
    }

    await connectRedis();
}

if (cluster.isPrimary) {
    console.log(
        `[Master PID ${process.pid}] Starting ${workerCount} workers on port ${port} (CPUs: ${os.availableParallelism()})`
    );

    let shuttingDown = false;
    const restartTimers = new Map();

    for (let i = 0; i < workerCount; i += 1) {
        cluster.fork();
    }

    cluster.on("online", (worker) => {
        console.log(`[Master] Worker PID ${worker.process.pid} is online.`);
    });

    cluster.on("exit", (worker, code, signal) => {
        console.error(
            `[Master] Worker PID ${worker.process.pid} exited (code=${code}, signal=${signal ?? "none"}).`
        );

        if (shuttingDown) {
            return;
        }

        // Brief delay prevents tight crash loops if startup fails repeatedly.
        const timer = setTimeout(() => {
            restartTimers.delete(worker.id);
            if (!shuttingDown) {
                console.log("[Master] Spawning replacement worker...");
                cluster.fork();
            }
        }, 1000);

        restartTimers.set(worker.id, timer);
    });



    function shutdownMaster(signal) {
        if (shuttingDown) return;
        shuttingDown = true;
        console.log(`[Master] Received ${signal}. Shutting down workers gracefully...`);

        for (const timer of restartTimers.values()) {
            clearTimeout(timer);
        }
        restartTimers.clear();

        for (const id in cluster.workers) {
            const worker = cluster.workers[id];
            if (worker) {
                worker.process.kill("SIGTERM");
            }
        }

        setTimeout(() => {
            process.exit(0);
        }, 10000).unref();
    }

    process.on("SIGTERM", () => shutdownMaster("SIGTERM"));
    process.on("SIGINT", () => shutdownMaster("SIGINT"));
} else {
    const app = createApp();
    let server;

    connectServices()
        .then(() => verifyOfficeConverter())
        .then(() => {
            server = app.listen(port, "0.0.0.0", () => {
                console.log(`[Worker PID ${process.pid}] Listening on 0.0.0.0:${port}`);
            });
            server.keepAliveTimeout = 65000;
            server.headersTimeout = 66000;
            server.requestTimeout =
                Number(process.env.TOOL_PROCESSING_TIMEOUT_MS ?? 120_000) + 30_000;
        })
        .catch((error) => {
            console.error(`[Worker PID ${process.pid}] Startup failed:`, error);
            process.exitCode = 1;
            process.exit(1);
        });

    function shutdownWorker(signal) {
        console.log(`[Worker PID ${process.pid}] Received ${signal}. Closing connections...`);
        if (server) {
            server.close(async () => {
                try {
                    await closeRedis();
                    await mongoose.connection.close(false);
                } catch (err) {
                    console.error(`[Worker PID ${process.pid}] Error closing MongoDB:`, err);
                }
                process.exit(0);
            });
        } else {
            process.exit(0);
        }

        setTimeout(() => process.exit(1), 8000).unref();
    }

    process.on("SIGTERM", () => shutdownWorker("SIGTERM"));
    process.on("SIGINT", () => shutdownWorker("SIGINT"));
}
