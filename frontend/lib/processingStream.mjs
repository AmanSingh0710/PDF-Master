export async function readProcessingStream(response, onState) {
    if (!response.body) {
        throw new Error("The server did not return a processing stream.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const outputChunks = [];
    let headerBytes = new Uint8Array(0);
    let metadata = null;
    let outputLength = 0;

    function consumeEvent(line) {
        if (!line) return;
        const event = JSON.parse(line);
        if (event.type === "state") {
            onState(event.state, event.message);
        } else if (event.type === "error") {
            throw new Error(event.message || "Processing failed.");
        } else if (event.type === "result") {
            if (
                typeof event.filename !== "string" ||
                typeof event.contentType !== "string" ||
                !Number.isSafeInteger(event.length) ||
                event.length < 1
            ) {
                throw new Error("The server returned invalid output metadata.");
            }
            metadata = event;
        } else {
            throw new Error("The server returned an unknown processing event.");
        }
    }

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (metadata) {
                outputChunks.push(value);
                outputLength += value.length;
                onState(
                    "Processing",
                    `Downloading result: ${outputLength} of ${metadata.length} bytes.`
                );
                continue;
            }

            const combined = new Uint8Array(headerBytes.length + value.length);
            combined.set(headerBytes);
            combined.set(value, headerBytes.length);
            let lineStart = 0;
            let newlineIndex;
            while (
                !metadata &&
                (newlineIndex = combined.indexOf(10, lineStart)) !== -1
            ) {
                const line = decoder.decode(combined.subarray(lineStart, newlineIndex));
                consumeEvent(line);
                lineStart = newlineIndex + 1;
            }
            if (metadata) {
                onState("Processing", "Downloading the generated file.");
                const remainder = combined.subarray(lineStart);
                if (remainder.length) {
                    outputChunks.push(remainder);
                    outputLength += remainder.length;
                }
                headerBytes = new Uint8Array(0);
            } else {
                headerBytes = combined.subarray(lineStart);
                if (headerBytes.length > 64 * 1024) {
                    throw new Error("The processing stream header is too large.");
                }
            }
            if (metadata && outputLength > metadata.length) {
                throw new Error("The server returned more data than declared.");
            }
        }
    } catch (error) {
        await reader.cancel(error).catch((cancelError) => {
            console.error("Processing stream cleanup failed:", cancelError);
        });
        throw error;
    }

    if (!metadata || outputLength !== metadata.length) {
        throw new Error("The output download was incomplete. Please retry.");
    }
    return { metadata, outputChunks };
}
