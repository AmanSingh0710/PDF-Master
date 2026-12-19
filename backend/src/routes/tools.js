import { Router } from "express";
import multer from "multer";
import JSZip from "jszip";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { processAdvancedTool, PDF_TOOLS, ToolError } from "../services/advancedTools.js";
import sharp from "sharp";
import { z } from "zod";

export const toolsRouter = Router();

// Keep per-process libvips threads low when running multiple cluster workers.
const sharpThreads = Number.parseInt(process.env.SHARP_CONCURRENCY ?? "1", 10);
if (Number.isFinite(sharpThreads) && sharpThreads > 0) {
    sharp.concurrency(sharpThreads);
}

const maxUploadMb = Number(process.env.MAX_UPLOAD_MB ?? 25);
const maxBytes = (Number.isFinite(maxUploadMb) && maxUploadMb > 0 ? maxUploadMb : 25) * 1024 * 1024;
const maxPixels = 40_000_000;
const processingTimeoutMs = Number(process.env.TOOL_PROCESSING_TIMEOUT_MS ?? 120_000);
const requestTimeoutMs =
    (Number.isFinite(processingTimeoutMs) && processingTimeoutMs > 0
        ? processingTimeoutMs
        : 120_000) + 30_000;
const maxTotalBytes = maxBytes * 10;

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: maxBytes,
        files: 10,
        fields: 12,
        fieldSize: 8_000,
    },
});

export const SUPPORTED_TOOLS = new Set([
    "merge",
    "split",
    "rotate",
    "delete-pages",
    "extract-pages",
    "watermark",
    "page-numbers",
    "repair",
    "jpg-to-pdf",
    ...PDF_TOOLS,
]);

function processingTimeout(req, res, next) {
    req.setTimeout(requestTimeoutMs);
    res.setTimeout(requestTimeoutMs);

    const timer = setTimeout(() => {
        req.processingTimedOut = true;
        req.processingAbortController?.abort();
        if (!res.headersSent && !res.writableEnded) {
            res.status(504).json({
                error: "Processing timed out. Try fewer pages or a smaller file.",
            });
        }
    }, requestTimeoutMs);

    res.once("finish", () => clearTimeout(timer));
    res.once("close", () => clearTimeout(timer));
    next();
}

class ClientInputError extends Error {
    constructor(message, statusCode = 400) {
        super(message);
        this.name = "ClientInputError";
        this.statusCode = statusCode;
    }
}

const pagesRangeSchema = z.string().trim().min(1).max(500);
const rotateAngleSchema = z.coerce
    .number()
    .int()
    .refine((value) => [90, 180, 270].includes(value), {
        message: "Rotation angle must be 90, 180, or 270 degrees.",
    });
const watermarkTextSchema = z.string().trim().min(1).max(100);

function parsePages(value, pageCount) {
    const text = pagesRangeSchema.parse(value);
    const pages = new Set();

    for (const token of text.split(",")) {
        const match = /^(\d+)(?:-(\d+))?$/.exec(token.trim());
        if (!match) {
            throw new ClientInputError("Page selection must look like 1,3-5.");
        }

        const start = Number(match[1]);
        const end = Number(match[2] ?? match[1]);
        if (start < 1 || end < start || end > pageCount) {
            throw new ClientInputError(`Page numbers must be between 1 and ${pageCount}.`);
        }

        for (let page = start; page <= end; page += 1) {
            pages.add(page - 1);
        }
    }

    return [...pages].sort((a, b) => a - b);
}

function assertPdfFile(file) {
    const hasPdfExt = file.originalname.toLowerCase().endsWith(".pdf");
    const hasPdfHeader = file.buffer.subarray(0, 1024).includes(Buffer.from("%PDF-"));
    if (!hasPdfExt || !hasPdfHeader) {
        throw new ClientInputError("Upload a valid PDF file.");
    }
}

function isSupportedImageBuffer(file) {
    const isJpeg =
        /\.(jpe?g)$/i.test(file.originalname) &&
        file.buffer.length >= 3 &&
        file.buffer[0] === 0xff &&
        file.buffer[1] === 0xd8 &&
        file.buffer[2] === 0xff;

    const isPng =
        /\.png$/i.test(file.originalname) &&
        file.buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

    return isJpeg || isPng;
}

function buildDownloadName(value) {
    return value.replace(/[^\w.-]+/g, "_").replace(/^\.+/, "").slice(0, 100) || "document";
}

function throwIfAborted(signal) {
    if (signal?.aborted) {
        const error = new Error("Processing was cancelled.");
        error.name = "AbortError";
        throw error;
    }
}

function reportProgress(onProgress, message) {
    if (typeof onProgress === "function") onProgress(message);
}

async function convertImagesToPdf(files, { signal, onProgress } = {}) {
    const output = await PDFDocument.create();

    for (const [index, file] of files.entries()) {
        throwIfAborted(signal);
        if (!isSupportedImageBuffer(file)) {
            throw new ClientInputError("Image to PDF accepts JPEG and PNG files only.");
        }

        let metadata;
        try {
            metadata = await sharp(file.buffer, { limitInputPixels: maxPixels }).metadata();
        } catch {
            throw new ClientInputError("Image file is invalid or unsupported.");
        }

        if (
            !metadata.width ||
            !metadata.height ||
            metadata.width * metadata.height > maxPixels
        ) {
            throw new ClientInputError("Images must be smaller than 40 megapixels.");
        }

        let imageBytes;
        try {
            imageBytes = await sharp(file.buffer, { limitInputPixels: maxPixels })
                .rotate()
                .flatten({ background: "#ffffff" })
                .jpeg({ quality: 90 })
                .toBuffer();
        } catch {
            throw new ClientInputError("Image file is invalid or unsupported.");
        }

        const image = await output.embedJpg(imageBytes);
        const page = output.addPage([image.width, image.height]);
        page.drawImage(image, {
            x: 0,
            y: 0,
            width: image.width,
            height: image.height,
        });
        reportProgress(onProgress, `Converted image ${index + 1} of ${files.length}.`);
    }

    throwIfAborted(signal);
    return Buffer.from(await output.save());
}

async function mergePdfs(files, { signal, onProgress } = {}) {
    if (files.length < 2) {
        throw new ClientInputError("Choose at least two PDF files to merge.");
    }

    const output = await PDFDocument.create();
    for (const [index, file] of files.entries()) {
        throwIfAborted(signal);
        const input = await PDFDocument.load(file.buffer);
        const copied = await output.copyPages(input, input.getPageIndices());
        for (const page of copied) {
            throwIfAborted(signal);
            output.addPage(page);
        }
        reportProgress(onProgress, `Merged document ${index + 1} of ${files.length}.`);
    }

    throwIfAborted(signal);
    return Buffer.from(await output.save());
}

async function processTool(tool, files, body, options = {}) {
    const { signal, onProgress } = options;
    throwIfAborted(signal);
    const baseName = buildDownloadName(files[0].originalname.replace(/\.[^.]+$/, ""));

    if (tool === "jpg-to-pdf") {
        return {
            buffer: await convertImagesToPdf(files, options),
            contentType: "application/pdf",
            filename: `${baseName}.pdf`,
        };
    }

    if (PDF_TOOLS.has(tool)) {
        return processAdvancedTool(tool, files, body, options);
    }

    for (const file of files) assertPdfFile(file);
    if (tool === "merge") {
        return {
            buffer: await mergePdfs(files, options),
            contentType: "application/pdf",
            filename: "merged.pdf",
        };
    }
    if (files.length !== 1) {
        throw new ClientInputError("This operation accepts exactly one PDF file.");
    }

    const input = await PDFDocument.load(files[0].buffer);
    throwIfAborted(signal);
    const pages = input.getPages();
    const count = pages.length;
    if (!count) throw new ClientInputError("This PDF has no pages.");

    if (tool === "split" || tool === "extract-pages") {
        const selected = parsePages(body.pages, count);
        if (!selected.length) throw new ClientInputError("Select at least one page.");

        if (tool === "extract-pages") {
            const output = await PDFDocument.create();
            const copied = await output.copyPages(input, selected);
            for (const [index, page] of copied.entries()) {
                throwIfAborted(signal);
                output.addPage(page);
                reportProgress(onProgress, `Extracted page ${index + 1} of ${copied.length}.`);
            }
            return {
                buffer: Buffer.from(await output.save()),
                contentType: "application/pdf",
                filename: `${baseName}-pages.pdf`,
            };
        }

        const archive = new JSZip();
        for (const [index, pageIndex] of selected.entries()) {
            throwIfAborted(signal);
            const output = await PDFDocument.create();
            const [page] = await output.copyPages(input, [pageIndex]);
            output.addPage(page);
            archive.file(`page-${pageIndex + 1}.pdf`, Buffer.from(await output.save()));
            reportProgress(onProgress, `Split page ${index + 1} of ${selected.length}.`);
        }
        throwIfAborted(signal);
        const zip = await archive.generateAsync({
            type: "nodebuffer",
            compression: "DEFLATE",
        });
        return {
            buffer: zip,
            contentType: "application/zip",
            filename: `${baseName}-split.zip`,
        };
    }

    if (tool === "delete-pages") {
        const remove = new Set(parsePages(body.pages, count));
        if (remove.size === count) {
            throw new ClientInputError("You cannot remove every page from the document.");
        }
        for (const pageIndex of [...remove].sort((a, b) => b - a)) {
            throwIfAborted(signal);
            input.removePage(pageIndex);
            reportProgress(onProgress, `Removed page ${pageIndex + 1}.`);
        }
    } else if (tool === "rotate") {
        const angle = rotateAngleSchema.parse(body.angle);
        const selected = body.pages ? new Set(parsePages(body.pages, count)) : null;
        for (const [index, page] of pages.entries()) {
            throwIfAborted(signal);
            if (!selected || selected.has(index)) {
                page.setRotation(degrees((page.getRotation().angle + angle) % 360));
            }
            reportProgress(onProgress, `Processed page ${index + 1} of ${count}.`);
        }
    } else if (tool === "watermark" || tool === "page-numbers") {
        const font = await input.embedFont(StandardFonts.Helvetica);
        const watermarkText =
            tool === "watermark" ? watermarkTextSchema.parse(body.text) : "";

        for (const [index, page] of pages.entries()) {
            throwIfAborted(signal);
            const { width, height } = page.getSize();
            const label = tool === "watermark" ? watermarkText : `${index + 1}`;
            page.drawText(label, {
                x: tool === "watermark" ? Math.max(24, width * 0.18) : width / 2,
                y: tool === "watermark" ? height / 2 : 24,
                size: tool === "watermark" ? Math.min(42, Math.max(20, width / 14)) : 11,
                font,
                color: rgb(0.25, 0.3, 0.5),
                opacity: tool === "watermark" ? 0.24 : 0.85,
                rotate: tool === "watermark" ? degrees(-30) : undefined,
            });
            reportProgress(onProgress, `Updated page ${index + 1} of ${count}.`);
        }
    } else if (tool !== "repair") {
        throw new ClientInputError("Unsupported operation.");
    }

    throwIfAborted(signal);
    return {
        buffer: Buffer.from(await input.save({ useObjectStreams: true })),
        contentType: "application/pdf",
        filename: `${baseName}-${tool}.pdf`,
    };
}

function attachProcessingSignal(req, res, next) {
    const controller = new AbortController();
    req.processingAbortController = controller;
    req.once("aborted", () => controller.abort());
    res.once("close", () => {
        if (!res.writableEnded) controller.abort();
    });
    next();
}

function sendProgressEvent(res, event) {
    if (res.destroyed || res.writableEnded) return false;
    return res.write(`${JSON.stringify(event)}\n`);
}

async function validateToolRequest(req, res) {
    const { tool } = req.params;
    if (!SUPPORTED_TOOLS.has(tool)) {
        res.status(404).json({ error: "This tool is not available yet." });
        return null;
    }
    const files = Array.isArray(req.files) ? req.files : [];
    if (!files.length) {
        res.status(400).json({ error: "Choose at least one file to continue." });
        return null;
    }
    const totalBytes = files.reduce((total, file) => total + file.size, 0);
    if (totalBytes > maxTotalBytes) {
        res.status(413).json({
            error: `The combined upload is too large. Maximum total size is ${Math.round(maxTotalBytes / 1024 / 1024)} MB.`,
        });
        return null;
    }
    return { tool, files, body: req.body ?? {} };
}

toolsRouter.post("/:tool", attachProcessingSignal, processingTimeout, upload.array("files", 10), async (req, res, next) => {
    try {
        res.setHeader("Cache-Control", "no-store");
        const request = await validateToolRequest(req, res);
        if (!request) return;
        const output = await processTool(request.tool, request.files, request.body, {
            signal: req.processingAbortController.signal,
        });
        if (output.warnings?.length) {
            res.setHeader("X-PaperPilot-Warnings", output.warnings.join(" | "));
            res.setHeader("Access-Control-Expose-Headers", "X-PaperPilot-Warnings");
        }
        return res
            .type(output.contentType)
            .attachment(output.filename)
            .send(output.buffer);
    } catch (error) {
        if (res.destroyed || res.headersSent || res.writableEnded) return;
        if (error instanceof ToolError) {
            return res
                .status(error.status || 400)
                .json({ error: error.message });
        }
        if (error instanceof ClientInputError) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: "Check the selected pages and options." });
        }
        return next(error);
    }
});

toolsRouter.post("/:tool/stream", attachProcessingSignal, processingTimeout, upload.array("files", 10), async (req, res, next) => {
    try {
        const request = await validateToolRequest(req, res);
        if (!request) return;

        res.status(200);
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("Content-Type", "application/vnd.paperpilot.progress-stream");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.flushHeaders();
        sendProgressEvent(res, {
            type: "state",
            state: "Processing",
            message: "Upload complete. Validating the request.",
        });

        try {
            const output = await processTool(
                request.tool,
                request.files,
                request.body,
                {
                    signal: req.processingAbortController.signal,
                    onProgress: (message) =>
                        sendProgressEvent(res, {
                            type: "state",
                            state: "Processing",
                            message,
                        }),
                }
            );
            if (req.processingAbortController.signal.aborted) {
                if (req.processingTimedOut) {
                    sendProgressEvent(res, {
                        type: "error",
                        message: "Processing timed out. Try fewer pages or a smaller file.",
                    });
                    res.end();
                }
                return;
            }
            sendProgressEvent(res, {
                type: "result",
                state: "Completed",
                filename: output.filename,
                contentType: output.contentType,
                length: output.buffer.length,
                warnings: output.warnings ?? [],
            });
            res.end(output.buffer);
        } catch (error) {
            if (res.destroyed) return;
            if (req.processingTimedOut) {
                sendProgressEvent(res, {
                    type: "error",
                    message: "Processing timed out. Try fewer pages or a smaller file.",
                });
            } else if (req.processingAbortController.signal.aborted) {
                return;
            } else if (error instanceof ToolError || error instanceof ClientInputError) {
                sendProgressEvent(res, { type: "error", message: error.message });
            } else if (error instanceof z.ZodError) {
                sendProgressEvent(res, {
                    type: "error",
                    message: "Check the selected pages and options.",
                });
            } else {
                console.error("Streaming PDF tool failed:", error);
                sendProgressEvent(res, {
                    type: "error",
                    message: "Processing failed. Please try again.",
                });
            }
            res.end();
        }
    } catch (error) {
        if (res.destroyed || res.headersSent || res.writableEnded) return;
        if (error instanceof ToolError) {
            return res.status(error.status || 400).json({ error: error.message });
        }
        if (error instanceof ClientInputError) {
            return res.status(error.statusCode).json({ error: error.message });
        }
        if (error instanceof z.ZodError) {
            return res.status(400).json({ error: "Check the selected pages and options." });
        }
        return next(error);
    }
});