import assert from "node:assert/strict";
import { readProcessingStream } from "../lib/processingStream.mjs";

function streamResponse(bytes, chunkSize = bytes.length) {
    return new Response(
        new ReadableStream({
            start(controller) {
                for (let offset = 0; offset < bytes.length; offset += chunkSize) {
                    controller.enqueue(bytes.subarray(offset, offset + chunkSize));
                }
                controller.close();
            },
        })
    );
}

const output = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x0a, 0xff]);
const protocol = Buffer.concat([
    Buffer.from(`${JSON.stringify({ type: "state", state: "Processing", message: "Converting page." })}\n`),
    Buffer.from(
        `${JSON.stringify({
            type: "result",
            state: "Completed",
            filename: "result.pdf",
            contentType: "application/pdf",
            length: output.length,
            warnings: [],
        })}\n`
    ),
    output,
]);
const states = [];
const result = await readProcessingStream(
    streamResponse(protocol, 3),
    (state, message) => states.push({ state, message })
);
assert.equal(result.metadata.filename, "result.pdf");
assert.deepEqual(
    Buffer.concat(result.outputChunks.map((chunk) => Buffer.from(chunk))),
    output,
    "stream parser preserves binary bytes across event and chunk boundaries"
);
assert.ok(states.some((event) => event.message === "Converting page."));
assert.ok(states.some((event) => event.message.includes("Downloading result:")));

const incomplete = Buffer.from(
    `${JSON.stringify({
        type: "result",
        filename: "missing.pdf",
        contentType: "application/pdf",
        length: 10,
    })}\n`
);
await assert.rejects(
    readProcessingStream(streamResponse(incomplete), () => {}),
    /download was incomplete/
);

const failed = Buffer.from(
    `${JSON.stringify({ type: "error", message: "Invalid page selection." })}\n`
);
await assert.rejects(
    readProcessingStream(streamResponse(failed), () => {}),
    /Invalid page selection/
);

console.log("Processing stream parser tests passed: chunk boundaries, binary integrity, incomplete output, and server errors.");
