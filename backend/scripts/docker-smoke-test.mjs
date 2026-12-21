import assert from "node:assert/strict";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const image = `pdf-master-api:verify-${randomUUID().slice(0, 8)}`;
const container = `paperpilot-smoke-${randomUUID().slice(0, 8)}`;
const jwtSecret = randomUUID() + randomUUID();
let containerStarted = false;
let imageBuilt = false;

function run(command, args, cwd, env = process.env) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, { cwd, env, stdio: "inherit" });
        child.once("error", reject);
        child.once("exit", (code, signal) => {
            if (code === 0) resolve();
            else reject(new Error(`${command} exited with ${code ?? signal}.`));
        });
    });
}

async function stopContainer() {
    if (!containerStarted) return;
    await execFileAsync("docker", ["stop", container], { timeout: 30000 }).catch((error) => {
        console.error("Could not stop the temporary smoke-test container:", error.message);
    });
    containerStarted = false;
}

try {
    await run("docker", ["build", "--tag", image, "--file", "Dockerfile", "."], backendDir);
    imageBuilt = true;
    await execFileAsync("docker", [
        "run",
        "--detach",
        "--rm",
        "--name",
        container,
        "--publish",
        "127.0.0.1::10000",
        "--env",
        `JWT_SECRET=${jwtSecret}`,
        "--env",
        "WORKERS=1",
        image,
    ]);
    containerStarted = true;

    const { stdout: portOutput } = await execFileAsync(
        "docker",
        ["port", container, "10000/tcp"],
        { timeout: 10000 }
    );
    const port = Number(portOutput.trim().split(":").at(-1));
    assert.ok(Number.isInteger(port) && port > 0, "Docker did not publish the API port");
    const apiUrl = `http://127.0.0.1:${port}`;

    let healthy = false;
    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
        try {
            const response = await fetch(`${apiUrl}/api/health`, {
                signal: AbortSignal.timeout(3000),
            });
            if (response.ok) {
                healthy = true;
                break;
            }
        } catch {
            await new Promise((resolve) => setTimeout(resolve, 1000));
        }
    }
    assert.ok(healthy, "Dockerized API did not become healthy within 120 seconds");
    console.log("Dockerized API health check passed.");

    await run("npm", ["run", "test:smoke"], backendDir, {
        ...process.env,
        API_URL: apiUrl,
    });
} finally {
    await stopContainer();
    if (imageBuilt) {
        for (let attempt = 0; attempt < 5; attempt += 1) {
            try {
                await execFileAsync("docker", ["image", "rm", image], { timeout: 30000 });
                break;
            } catch (error) {
                if (attempt === 4) {
                    console.error("Could not remove the temporary smoke-test image:", error.message);
                } else {
                    await new Promise((resolve) => setTimeout(resolve, 1000));
                }
            }
        }
    }
}
