import assert from "node:assert/strict";

process.env.NODE_ENV = "production";
process.env.TRUST_PROXY = "false";
process.env.REDIS_URL = "redis://127.0.0.1:1";

const { connectRedis, getRedisClient } = await import("../src/config/redis.js");
const { createApp } = await import("../src/app.js");

await connectRedis();
assert.equal(getRedisClient(), null, "unavailable Redis should select the in-memory limiter");

const productionApp = createApp();
assert.equal(productionApp.get("trust proxy"), 1, "production should trust only the Render proxy hop");

const server = productionApp.listen(0, "127.0.0.1");
await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
});

const baseUrl = `http://127.0.0.1:${server.address().port}`;
const loggedErrors = [];
const originalConsoleError = console.error;
console.error = (...args) => {
    loggedErrors.push(args.join(" "));
    originalConsoleError(...args);
};

async function request(path, { method = "GET", headers = {}, body } = {}) {
    return fetch(`${baseUrl}${path}`, { method, headers, body });
}

async function assertLimit(path, limit, method, baseIp, withSpoofedPrefix = false) {
    for (let index = 0; index < limit; index += 1) {
        const forwardedFor = withSpoofedPrefix
            ? `192.0.2.${(index % 250) + 1}, ${baseIp}`
            : baseIp;
        const response = await request(path, {
            method,
            headers: { "X-Forwarded-For": forwardedFor },
        });
        assert.notEqual(response.status, 429, `${path} was rate-limited before ${limit} requests`);
        await response.arrayBuffer();
    }

    const response = await request(path, {
        method,
        headers: { "X-Forwarded-For": withSpoofedPrefix ? `192.0.2.251, ${baseIp}` : baseIp },
    });
    assert.equal(response.status, 429, `${path} should return 429 after ${limit} requests`);
    await response.arrayBuffer();
}

try {
    const health = await request("/api/health");
    assert.equal(health.status, 200);
    assert.equal((await health.json()).status, "ok");

    await assertLimit("/api/auth/login", 60, "POST", "198.51.100.40", true);
    const otherAuthIp = await request("/api/auth/login", {
        method: "POST",
        headers: { "X-Forwarded-For": "198.51.100.41" },
    });
    assert.equal(otherAuthIp.status, 400, "different forwarded client IP should have an independent limit");
    await otherAuthIp.arrayBuffer();

    await assertLimit("/api/tools/merge", 120, "POST", "198.51.100.50");
    await assertLimit("/api/admin/users", 240, "GET", "198.51.100.60");

    process.env.NODE_ENV = "development";
    const developmentApp = createApp();
    assert.equal(developmentApp.get("trust proxy"), false, "local development must not trust forwarded headers");
    assert.ok(
        loggedErrors.every((message) => !message.includes("ERR_ERL_UNEXPECTED_X_FORWARDED_FOR")),
        "production forwarded headers must not trigger express-rate-limit proxy validation"
    );
    console.log("Proxy and rate-limit checks passed (production proxy trust, distinct IPs, spoofed XFF, and Redis fallback).");
} finally {
    console.error = originalConsoleError;
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}
