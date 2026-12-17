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

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: maxBytes,
        files: 10,
        fields: 12,
        fieldSize: 8_000,
    },
});

const SUPPORTED_TOOLS = new Set([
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

async function convertImagesToPdf(files) {
    const output = await PDFDocument.create();

    for (const file of files) {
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
    }

    return Buffer.from(await output.save());
}

async function mergePdfs(files) {
    if (files.length < 2) {
        throw new ClientInputError("Choose at least two PDF files to merge.");
    }

    const output = await PDFDocument.create();
    for (const file of files) {
        const input = await PDFDocument.load(file.buffer);
        const copied = await output.copyPages(input, input.getPageIndices());
        for (const page of copied) {
            output.addPage(page);
        }
    }

    return Buffer.from(await output.save());
}

toolsRouter.post("/:tool", upload.array("files", 10), async (req, res, next) => {
    try {
        const { tool } = req.params;
        if (!SUPPORTED_TOOLS.has(tool)) {
            return res.status(404).json({ error: "This tool is not available yet." });
        }

        res.setHeader("Cache-Control", "no-store");

        const files = Array.isArray(req.files) ? req.files : [];
        if (!files.length) {
            return res.status(400).json({ error: "Choose at least one file to continue." });
        }

        const body = req.body ?? {};
        const baseName = buildDownloadName(files[0].originalname.replace(/\.[^.]+$/, ""));

        if (tool === "jpg-to-pdf") {
            const pdfBuffer = await convertImagesToPdf(files);
            return res.type("application/pdf").attachment(`${baseName}.pdf`).send(pdfBuffer);
        }

        if (PDF_TOOLS.has(tool)) {
            const output = await processAdvancedTool(tool, files, body);

            return res
                .type(output.contentType)
                .attachment(output.filename)
                .send(output.buffer);
        }

        for (const file of files) {
            assertPdfFile(file);
        }

        if (tool === "merge") {
            const mergedBuffer = await mergePdfs(files);
            return res.type("application/pdf").attachment("merged.pdf").send(mergedBuffer);
        }

        if (files.length !== 1) {
            throw new ClientInputError("This operation accepts exactly one PDF file.");
        }

        const input = await PDFDocument.load(files[0].buffer);
        const pages = input.getPages();
        const count = pages.length;
        if (!count) {
            throw new ClientInputError("This PDF has no pages.");
        }

        if (tool === "split" || tool === "extract-pages") {
            const selected = parsePages(body.pages, count);
            if (!selected.length) {
                throw new ClientInputError("Select at least one page.");
            }

            if (tool === "extract-pages") {
                const output = await PDFDocument.create();
                const copied = await output.copyPages(input, selected);
                for (const page of copied) {
                    output.addPage(page);
                }
                const extractedBytes = await output.save();
                return res
                    .type("application/pdf")
                    .attachment(`${baseName}-pages.pdf`)
                    .send(Buffer.from(extractedBytes));
            }

            const archive = new JSZip();
            for (const pageIndex of selected) {
                const output = await PDFDocument.create();
                const [page] = await output.copyPages(input, [pageIndex]);
                output.addPage(page);
                archive.file(`page-${pageIndex + 1}.pdf`, Buffer.from(await output.save()));
            }

            const zip = await archive.generateAsync({
                type: "nodebuffer",
                compression: "DEFLATE",
            });
            return res.type("application/zip").attachment(`${baseName}-split.zip`).send(zip);
        }

        if (tool === "delete-pages") {
            const remove = new Set(parsePages(body.pages, count));
            if (remove.size === count) {
                throw new ClientInputError("You cannot remove every page from the document.");
            }
            for (const pageIndex of [...remove].sort((a, b) => b - a)) {
                input.removePage(pageIndex);
            }
        } else if (tool === "rotate") {
            const angle = rotateAngleSchema.parse(body.angle);
            const selected = body.pages ? new Set(parsePages(body.pages, count)) : null;
            pages.forEach((page, index) => {
                if (!selected || selected.has(index)) {
                    page.setRotation(degrees((page.getRotation().angle + angle) % 360));
                }
            });
        } else if (tool === "watermark" || tool === "page-numbers") {
            const font = await input.embedFont(StandardFonts.Helvetica);
            const watermarkText =
                tool === "watermark" ? watermarkTextSchema.parse(body.text) : "";

            pages.forEach((page, index) => {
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
            });
        } else if (tool !== "repair") {
            return res.status(400).json({ error: "Unsupported operation." });
        }

        const bytes = await input.save({ useObjectStreams: true });
        return res
            .type("application/pdf")
            .attachment(`${baseName}-${tool}.pdf`)
            .send(Buffer.from(bytes));
    } catch (error) {
        if (res.headersSent) {
            return next(error);
        }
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