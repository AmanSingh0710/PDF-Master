import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import JSZip from "jszip";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { Document, Paragraph, TextRun, Packer } from "docx";
import * as XLSX from "xlsx";
import sharp from "sharp";

const execFileAsync = promisify(execFile);
const sofficePath = process.env.SOFFICE_PATH || "soffice";

export const PDF_TOOLS = new Set([
    "compress", "pdf-to-word", "word-to-pdf", "pdf-to-excel",
    "excel-to-pdf", "pdf-to-powerpoint", "powerpoint-to-pdf",
    "pdf-to-jpg", "organize", "protect", "unlock", "ocr",
    "pdf-to-text", "edit", "sign", "redact",
]);
export class ToolError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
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
function safeName(name = "document") {
    return name
        .replace(/\.[^.]+$/, "")
        .replace(/[^\w.-]+/g, "_")
        .replace(/^\.+/, "")
        .slice(0, 80) || "document";
}
function parsePageOrder(value, count) {
    if (typeof value !== "string" || !value.trim()) {
        throw new ToolError("Enter page order, for example 3,1,2.");
    }
    const values = value.split(",").map((part) => Number(part.trim()));
    if (
        values.length < 1 ||
        values.length > count ||
        values.some((n) => !Number.isInteger(n) || n < 1 || n > count) ||
        new Set(values).size !== values.length
    ) {
        throw new ToolError(`Enter unique page numbers between 1 and ${count}.`);
    }
    return values.map((n) => n - 1);
}
function parsePageRotations(value, count) {
    if (value == null || value === "") return Array(count).fill(0);
    const rotations = String(value).split(",").map((part) => Number(part.trim()));
    if (
        rotations.length !== count ||
        rotations.some((angle) => ![0, 90, 180, 270].includes(angle))
    ) {
        throw new ToolError("Page rotations must be 0, 90, 180, or 270 degrees for each source page.");
    }
    return rotations;
}
async function withTempDir(callback, signal) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "paperpilot-"));
    try {
        throwIfAborted(signal);
        return await callback(dir);
    } finally {
        await fs.rm(dir, { recursive: true, force: true });
    }
}
async function runCommand(command, args, options = {}) {
    try {
        return await execFileAsync(command, args, {
            timeout: 120000,
            maxBuffer: 20 * 1024 * 1024,
            ...options,
        });
    } catch (error) {
        if (error.code === "ENOENT") {
            throw new ToolError(`${command} is not installed on the server.`, 503);
        }
        const detail = String(error.stderr || error.message || "").slice(0, 500);
        throw new ToolError(detail || `${command} operation failed.`);
    }
}

export async function verifyOfficeConverter() {
    try {
        const { stdout, stderr } = await execFileAsync(sofficePath, ["--version"], {
            timeout: 10000,
            maxBuffer: 1024 * 1024,
        });
        const version = String(stdout || stderr).trim();
        if (!version) {
            throw new Error("LibreOffice did not report a version.");
        }
        console.info(`[PID ${process.pid}] LibreOffice ready: ${version} (${sofficePath}).`);
        return version;
    } catch (error) {
        const detail =
            error.code === "ENOENT"
                ? `Executable not found at ${sofficePath}.`
                : String(error.stderr || error.message || "Unknown verification error.").trim();
        const message = `LibreOffice startup verification failed: ${detail}`;
        if (process.env.NODE_ENV === "production") {
            throw new Error(message, { cause: error });
        }
        console.warn(`[PID ${process.pid}] ${message}`);
        return null;
    }
}

async function loadPdfJs() {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const canvas = await import("@napi-rs/canvas");
    if (!globalThis.DOMMatrix) globalThis.DOMMatrix = canvas.DOMMatrix;
    if (!globalThis.ImageData) globalThis.ImageData = canvas.ImageData;
    if (!globalThis.Path2D) globalThis.Path2D = canvas.Path2D;
    return { pdfjs, canvas };
}
async function extractPdfPages(buffer, { signal, onProgress } = {}) {
    throwIfAborted(signal);
    const { pdfjs } = await loadPdfJs();
    const task = pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: true, isEvalSupported: false });
    let ocrWorker = null;
    let destroyPromise;
    const destroy = () => {
        if (!destroyPromise) {
            signal?.removeEventListener("abort", abortDocument);
            destroyPromise = (async () => {
                if (ocrWorker) {
                    await ocrWorker.terminate().catch((error) => {
                        console.error("OCR worker cleanup failed:", error);
                    });
                    ocrWorker = null;
                }
                await task.destroy().catch((error) => {
                    console.error("PDF.js destroy failed:", error);
                });
            })();
        }
        return destroyPromise;
    };
    const abortDocument = () => {
        void destroy();
    };
    signal?.addEventListener("abort", abortDocument, { once: true });
    try {
        const doc = await task.promise;
        throwIfAborted(signal);
        if (doc.numPages > 100) throw new ToolError("This tool supports PDFs up to 100 pages per request.");
        const pages = [];
        for (let n = 1; n <= doc.numPages; n++) {
            throwIfAborted(signal);
            const page = await doc.getPage(n);
            console.log(`[PDF] Extracting page ${n}/${doc.numPages}`);
            const content = await page.getTextContent();
            throwIfAborted(signal);
            const items = content.items.filter(item => typeof item.str === "string" && item.str.trim().length > 0);
            const lines = [];
            let current = "", currentY = null, previousRight = null;
            const flushLine = () => {
                if (current.trim()) lines.push(current.trim());
                current = ""; currentY = null; previousRight = null;
            };
            for (const item of items) {
                const x = Number(item.transform?.[4] || 0), y = Number(item.transform?.[5] || 0), width = Number(item.width || 0);
                if (currentY !== null && Math.abs(y - currentY) > 3) flushLine();
                if (previousRight !== null && x - previousRight > 18) current += "\t";
                else if (current && !current.endsWith("\t")) current += " ";
                current += item.str; currentY = y; previousRight = x + width;
                if (item.hasEOL) flushLine();
            }
            flushLine();
            let text = lines.join("\n").trim();
            console.log(`[PDF] Page ${n}: extracted ${text.length} characters`);
            if (text.replace(/\s/g, "").length < 30) {
                try {
                    console.log(`[OCR] Starting OCR on page ${n}`);
                    if (!ocrWorker) {
                        const { createWorker } = await import("tesseract.js");
                        ocrWorker = await createWorker("eng");
                    }
                    throwIfAborted(signal);
                    const rendered = await renderPage(page, 2, signal);
                    const result = await ocrWorker.recognize(rendered.buffer);
                    throwIfAborted(signal);
                    const ocrText = String(result.data.text || "").trim();
                    console.log(`[OCR] Page ${n}: recognized ${ocrText.length} characters`);
                    if (ocrText.replace(/\s/g, "").length > text.replace(/\s/g, "").length) text = ocrText;
                } catch (ocrError) {
                    console.error(`[OCR] Page ${n} failed:`, ocrError);
                    throw new ToolError(`OCR failed on page ${n}: ${ocrError.message}`, 500);
                }
            }
            pages.push({ page, text, lines: text ? text.split(/\r?\n/).filter(line => line.trim()) : [] });
            reportProgress(onProgress, `Extracted page ${n} of ${doc.numPages}.`);
        }
        const totalCharacters = pages.reduce((total, page) => total + page.text.replace(/\s/g, "").length, 0);
        console.log(`[PDF] Extraction completed. Pages: ${pages.length}, Characters: ${totalCharacters}`);
        if (totalCharacters === 0) throw new ToolError("No readable text found. The PDF may contain unsupported images or handwriting.");
        return { doc, pages, destroy };
    } catch (error) {
        await destroy();
        throw error;
    }
}

async function renderPage(page, scale = 1.5, signal) {
    throwIfAborted(signal);
    const { canvas } = await loadPdfJs();
    const viewport = page.getViewport({ scale });
    const output = canvas.createCanvas(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height)
    );
    const context = output.getContext("2d");
    const renderTask = page.render({
        canvasContext: context,
        viewport,
    });
    const cancelRender = () => renderTask.cancel();
    signal?.addEventListener("abort", cancelRender, { once: true });
    try {
        await renderTask.promise;
        throwIfAborted(signal);
    } finally {
        signal?.removeEventListener("abort", cancelRender);
    }
    return {
        buffer: output.toBuffer("image/jpeg", 85),
        width: output.width,
        height: output.height,
    };
}
async function renderPagePng(page, scale, signal) {
    throwIfAborted(signal);
    const { canvas } = await loadPdfJs();
    const viewport = page.getViewport({ scale });
    const output = canvas.createCanvas(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height)
    );
    const context = output.getContext("2d");
    const renderTask = page.render({
        canvasContext: context,
        viewport,
    });
    const cancelRender = () => renderTask.cancel();
    signal?.addEventListener("abort", cancelRender, { once: true });
    try {
        await renderTask.promise;
        throwIfAborted(signal);
    } finally {
        signal?.removeEventListener("abort", cancelRender);
    }
    return output.toBuffer("image/png");
}
async function officeToPdf(file, { signal, onProgress } = {}) {
    throwIfAborted(signal);
    reportProgress(onProgress, "Preparing Office document conversion.");
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = [
        ".doc", ".docx", ".odt", ".rtf",
        ".xls", ".xlsx", ".ods",
        ".ppt", ".pptx", ".odp",
    ];
    if (!allowed.includes(ext)) {
        throw new ToolError("Upload a supported Office document.");
    }
    if (ext === ".xlsx") {
        if (
            file.buffer.length < 4 ||
            file.buffer.subarray(0, 2).toString("hex") !== "504b"
        ) {
            throw new ToolError("Upload a valid XLSX workbook.");
        }
        try {
            const workbook = XLSX.read(file.buffer, {
                type: "buffer",
                cellText: false,
            });
            if (!Array.isArray(workbook.SheetNames)) {
                throw new Error("Invalid workbook structure.");
            }
        } catch {
            throw new ToolError("Upload a valid XLSX workbook.");
        }
    }

    return withTempDir(async (dir) => {
        const input = path.join(dir, `input${ext}`);
        const profile = path.join(dir, "lo-profile");
        const sofficePath = process.env.SOFFICE_PATH || "soffice";

        await fs.writeFile(input, file.buffer, { mode: 0o600 });
        await fs.mkdir(profile, { recursive: true, mode: 0o700 });

        console.log(`[Office] Using LibreOffice binary: ${sofficePath}`);

        await runCommand(sofficePath, [
            `-env:UserInstallation=file://${profile}`,
            "--headless",
            "--nologo",
            "--nofirststartwizard",
            "--nodefault",
            "--nolockcheck",
            "--norestore",
            "--convert-to",
            "pdf",
            "--outdir",
            dir,
            input,
        ], {
            signal,
            timeout: Number(process.env.LIBREOFFICE_TIMEOUT_MS ?? 120000),
            env: {
                ...process.env,
                HOME: dir,
                TMPDIR: dir,
                USERPROFILE: dir,
            },
        });

        throwIfAborted(signal);
        const output = path.join(dir, "input.pdf");
        const data = await fs.readFile(output).catch(() => null);
        if (!data?.length) {
            throw new ToolError("Office conversion failed. Check that the file is valid.");
        }
        return data;
    }, signal);
}
async function pdfToWord(buffer, options = {}) {
    const { doc, pages, destroy } = await extractPdfPages(buffer, options);
    try {
        const children = [];
        pages.forEach((page, index) => {
            if (index) {
                children.push(new Paragraph({
                    children: [new TextRun({ text: "", break: 1 })],
                }));
            }
            for (const line of (page.text || "[No selectable text on this page]").split("\n")) {
                children.push(new Paragraph({
                    children: [new TextRun(line)],
                }));
            }
        });
        return await Packer.toBuffer(
            new Document({ sections: [{ children }] })
        );
    } finally {
        await destroy();
    }
}
async function pdfToExcel(buffer, options = {}) {
    const { pages, destroy } = await extractPdfPages(buffer, options);
    try {
        const rows = [
            ["Source Page", "Column 1", "Column 2", "Column 3", "Column 4"],
        ];
        for (const [index, page] of pages.entries()) {
            const lines = page.lines || [];
            if (!lines.length) {
                rows.push([
                    `Page ${index + 1}`,
                    "No readable text found",
                ]);
                continue;
            }
            for (const line of lines) {
                const cells = line
                    .split("\t")
                    .map((cell) => cell.trim())
                    .filter(Boolean);
                if (!cells.length) continue;
                rows.push([
                    `Page ${index + 1}`,
                    ...cells,
                ]);
            }
        }
        const sheet = XLSX.utils.aoa_to_sheet(rows);
        sheet["!cols"] = [
            { wch: 15 },
            { wch: 30 },
            { wch: 25 },
            { wch: 25 },
            { wch: 25 },
        ];
        const book = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(
            book,
            sheet,
            "Extracted Data"
        );
        return XLSX.write(book, {
            type: "buffer",
            bookType: "xlsx",
        });
    } finally {
        await destroy();
    }
}

async function openPowerPointPdf(buffer, { signal, onProgress } = {}) {
    throwIfAborted(signal);
    const { pdfjs } = await loadPdfJs();
    const task = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true,
        isEvalSupported: false,
    });
    let destroyPromise;
    const destroy = () => {
        if (!destroyPromise) {
            signal?.removeEventListener("abort", abortDocument);
            destroyPromise = task.destroy().catch((error) => {
                console.error("PDF.js destroy failed:", error);
            });
        }
        return destroyPromise;
    };
    const abortDocument = () => {
        void destroy();
    };
    signal?.addEventListener("abort", abortDocument, { once: true });

    try {
        const document = await task.promise;
        throwIfAborted(signal);
        if (!document.numPages) {
            throw new ToolError("This PDF has no pages.");
        }
        if (document.numPages > 100) {
            throw new ToolError("This tool supports PDFs up to 100 pages per request.");
        }

        const pages = [];
        let totalPageArea = 0;
        let largestPageArea = 0;
        let maximumWidth = 0;
        let maximumHeight = 0;
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
            throwIfAborted(signal);
            const page = await document.getPage(pageNumber);
            const viewport = page.getViewport({ scale: 1 });
            if (
                !Number.isFinite(viewport.width) ||
                !Number.isFinite(viewport.height) ||
                viewport.width <= 0 ||
                viewport.height <= 0
            ) {
                throw new ToolError(`PDF page ${pageNumber} has invalid dimensions.`);
            }
            if (viewport.width > 56 * 72 || viewport.height > 56 * 72) {
                throw new ToolError(
                    `PDF page ${pageNumber} exceeds PowerPoint's 56-inch slide limit.`
                );
            }

            const area = viewport.width * viewport.height;
            totalPageArea += area;
            largestPageArea = Math.max(largestPageArea, area);
            maximumWidth = Math.max(maximumWidth, viewport.width);
            maximumHeight = Math.max(maximumHeight, viewport.height);
            pages.push({ page, width: viewport.width, height: viewport.height });
            reportProgress(onProgress, `Prepared page ${pageNumber} of ${document.numPages}.`);
        }

        const maxTotalRenderPixels = 100_000_000;
        const maxPageRenderPixels = 25_000_000;
        const renderScale = Math.min(
            3,
            Math.sqrt(maxTotalRenderPixels / totalPageArea),
            Math.sqrt(maxPageRenderPixels / largestPageArea)
        );
        if (renderScale < 1) {
            throw new ToolError(
                "This PDF is too large to render safely at 72 DPI. Try fewer or smaller pages."
            );
        }

        return {
            pdfjs,
            pages,
            maximumWidth,
            maximumHeight,
            renderScale,
            destroy,
        };
    } catch (error) {
        await destroy();
        throw error;
    }
}

function transformPoint(matrix, x, y) {
    return [
        matrix[0] * x + matrix[2] * y + matrix[4],
        matrix[1] * x + matrix[3] * y + matrix[5],
    ];
}

function imagePlacement(pdfjs, viewport, transform, offsetX, offsetY) {
    const matrix = pdfjs.Util.transform(viewport.transform, transform);
    const corners = [
        transformPoint(matrix, 0, 0),
        transformPoint(matrix, 1, 0),
        transformPoint(matrix, 0, 1),
        transformPoint(matrix, 1, 1),
    ];
    const centerX = corners.reduce((sum, point) => sum + point[0], 0) / 4;
    const centerY = corners.reduce((sum, point) => sum + point[1], 0) / 4;
    const width = Math.hypot(matrix[0], matrix[1]);
    const height = Math.hypot(matrix[2], matrix[3]);
    const skew = Math.abs(matrix[0] * matrix[2] + matrix[1] * matrix[3]);
    const rotation = (Math.atan2(matrix[1], matrix[0]) * 180) / Math.PI;
    return {
        x: (offsetX + centerX - width / 2) / 72,
        y: (offsetY + centerY - height / 2) / 72,
        w: width / 72,
        h: height / 72,
        rotate: (rotation + 360) % 360,
        hasSkew: skew > Math.max(1, width * height) * 0.001,
    };
}

async function imageObjectToPng(imageData, pdfjs) {
    const channels =
        imageData?.kind === pdfjs.ImageKind.RGB_24BPP
            ? 3
            : imageData?.kind === pdfjs.ImageKind.RGBA_32BPP
                ? 4
                : 0;
    if (
        !channels ||
        !Number.isInteger(imageData.width) ||
        !Number.isInteger(imageData.height) ||
        imageData.width < 1 ||
        imageData.height < 1 ||
        !ArrayBuffer.isView(imageData.data)
    ) {
        return null;
    }
    const pixels = Buffer.from(
        imageData.data.buffer,
        imageData.data.byteOffset,
        imageData.data.byteLength
    );
    if (pixels.length !== imageData.width * imageData.height * channels) {
        return null;
    }
    return sharp(pixels, {
        raw: { width: imageData.width, height: imageData.height, channels },
    })
        .png()
        .toBuffer();
}

function fillColorFromOperation(pdfjs, operation, args, current) {
    if (operation === pdfjs.OPS.setFillRGBColor && typeof args?.[0] === "string") {
        return args[0].replace(/^#/, "").toUpperCase();
    }
    if (operation === pdfjs.OPS.setFillGray && Number.isFinite(args?.[0])) {
        const gray = Math.round(Math.max(0, Math.min(1, args[0])) * 255)
            .toString(16)
            .padStart(2, "0");
        return gray.repeat(3).toUpperCase();
    }
    if (operation === pdfjs.OPS.setFillCMYKColor && args?.length >= 4) {
        const [cyan, magenta, yellow, black] = args;
        return [cyan, magenta, yellow]
            .map((component) =>
                Math.round(255 * (1 - Math.min(1, component * (1 - black) + black)))
                    .toString(16)
                    .padStart(2, "0")
            )
            .join("")
            .toUpperCase();
    }
    return current;
}

function supportedEditableOperations(pdfjs) {
    return new Set(
        [
            "save",
            "restore",
            "transform",
            "dependency",
            "beginText",
            "endText",
            "setFont",
            "setLeading",
            "setTextMatrix",
            "moveText",
            "setTextRise",
            "setCharSpacing",
            "setWordSpacing",
            "setHScale",
            "setTextRenderingMode",
            "setRenderingIntent",
            "nextLine",
            "nextLineShowText",
            "nextLineSetSpacingShowText",
            "showText",
            "showSpacedText",
            "setFillRGBColor",
            "setFillGray",
            "setFillCMYKColor",
            "setStrokeRGBColor",
            "setStrokeGray",
            "setStrokeCMYKColor",
            "setLineWidth",
            "setLineCap",
            "setLineJoin",
            "setMiterLimit",
            "setDash",
            "setGState",
            "paintImageXObject",
            "paintInlineImageXObject",
        ].map((name) => pdfjs.OPS[name]).filter(Number.isInteger)
    );
}

async function addEditablePage(
    slide,
    pdfjs,
    pageEntry,
    renderScale,
    maximumWidth,
    maximumHeight,
    warnings,
    signal
) {
    throwIfAborted(signal);
    const { page, width, height } = pageEntry;
    const viewport = page.getViewport({ scale: 1 });
    const offsetX = (maximumWidth - width) / 2;
    const offsetY = (maximumHeight - height) / 2;
    const [textContent, operatorList] = await Promise.all([
        page.getTextContent(),
        page.getOperatorList(),
    ]);
    throwIfAborted(signal);
    const textItems = textContent.items.filter(
        (item) => typeof item.str === "string" && item.str.trim()
    );
    const textOperations = [];
    const imageElements = [];
    const stack = [];
    let transform = [1, 0, 0, 1, 0, 0];
    let fillColor = "000000";
    let needsRasterFallback = false;
    const supportedOperations = supportedEditableOperations(pdfjs);

    for (let index = 0; index < operatorList.fnArray.length; index += 1) {
        if (index % 100 === 0) throwIfAborted(signal);
        const operation = operatorList.fnArray[index];
        const args = operatorList.argsArray[index];
        if (operation === pdfjs.OPS.save) {
            stack.push(transform);
            continue;
        }
        if (operation === pdfjs.OPS.restore) {
            transform = stack.pop() ?? [1, 0, 0, 1, 0, 0];
            continue;
        }
        if (operation === pdfjs.OPS.transform && args?.length === 6) {
            transform = pdfjs.Util.transform(transform, args);
            continue;
        }
        fillColor = fillColorFromOperation(pdfjs, operation, args, fillColor);
        if (
            operation === pdfjs.OPS.showText ||
            operation === pdfjs.OPS.showSpacedText ||
            operation === pdfjs.OPS.nextLineShowText ||
            operation === pdfjs.OPS.nextLineSetSpacingShowText
        ) {
            textOperations.push({ order: index, color: fillColor });
            continue;
        }
        if (
            operation === pdfjs.OPS.paintImageXObject ||
            operation === pdfjs.OPS.paintInlineImageXObject
        ) {
            const imageArgument = args?.[0];
            const imageData =
                typeof imageArgument === "string"
                    ? page.objs.has(imageArgument)
                        ? page.objs.get(imageArgument)
                        : page.commonObjs.has(imageArgument)
                            ? page.commonObjs.get(imageArgument)
                            : null
                    : imageArgument;
            const png = await imageObjectToPng(imageData, pdfjs);
            if (!png) {
                needsRasterFallback = true;
                warnings.add("Some PDF images could not be extracted as editable elements.");
                continue;
            }
            const { hasSkew, ...placement } = imagePlacement(
                pdfjs,
                viewport,
                transform,
                offsetX,
                offsetY
            );
            if (hasSkew) {
                needsRasterFallback = true;
                warnings.add("Some rotated or skewed elements are approximated.");
            }
            imageElements.push({
                kind: "image",
                order: index,
                png,
                placement,
            });
            continue;
        }
        if (!supportedOperations.has(operation)) {
            needsRasterFallback = true;
        }
    }

    const elements = [];
    for (const [index, item] of textItems.entries()) {
        const matrix = pdfjs.Util.transform(viewport.transform, item.transform);
        const fontSize = Math.max(1, Math.min(200, Number(item.height) || 12));
        const heightInPoints = Math.max(fontSize, Number(item.height) || 0);
        const widthInPoints = Math.max(Number(item.width) || 0, fontSize * 0.1);
        const style = textContent.styles?.[item.fontName] ?? {};
        const fontFace = typeof style.fontFamily === "string" && style.fontFamily
            ? style.fontFamily
            : "Arial";
        const rotation = (Math.atan2(matrix[1], matrix[0]) * 180) / Math.PI;
        if (Math.abs(rotation) > 0.5) {
            warnings.add("Some text rotation or alignment is approximated.");
        }
        elements.push({
            kind: "text",
            order: textOperations[index]?.order ?? Number.MAX_SAFE_INTEGER - textItems.length + index,
            text: item.str,
            placement: {
                x: (offsetX + matrix[4]) / 72,
                y: (offsetY + matrix[5] - heightInPoints) / 72,
                w: widthInPoints / 72,
                h: heightInPoints / 72,
                rotate: (rotation + 360) % 360,
            },
            fontFace,
            fontSize,
            bold: /bold|heavy|black/i.test(fontFace) || Number(style.fontWeight) >= 600,
            italic: style.italic === true || /italic|oblique/i.test(fontFace),
            color: textOperations[index]?.color ?? "000000",
            direction: item.dir,
        });
    }
    elements.push(...imageElements);

    if (needsRasterFallback) {
        warnings.add(
            "Unsupported vector and advanced graphics remain in a raster reference layer; supported text and images are separate editable elements."
        );
        const reference = await renderPagePng(page, renderScale, signal);
        slide.addImage({
            data: `data:image/png;base64,${reference.toString("base64")}`,
            x: offsetX / 72,
            y: offsetY / 72,
            w: width / 72,
            h: height / 72,
        });
    }

    elements.sort((left, right) => left.order - right.order);
    for (const element of elements) {
        const { x, y, w, h, rotate } = element.placement;
        if (needsRasterFallback) {
            slide.addShape("rect", {
                x,
                y,
                w: w + 0.02,
                h: h + 0.02,
                fill: { color: "FFFFFF" },
                line: { color: "FFFFFF", transparency: 100 },
            });
        }
        if (element.kind === "image") {
            slide.addImage({
                data: `data:image/png;base64,${element.png.toString("base64")}`,
                ...element.placement,
            });
        } else {
            slide.addText(element.text, {
                ...element.placement,
                fontFace: element.fontFace,
                fontSize: element.fontSize,
                bold: element.bold,
                italic: element.italic,
                color: element.color,
                margin: 0,
                breakLine: false,
                fit: "shrink",
                valign: "top",
                rtlMode: element.direction === "rtl",
            });
        }
    }
}

async function pdfToPowerPoint(buffer, mode = "exact", options = {}) {
    if (!["exact", "editable"].includes(mode)) {
        throw new ToolError("Choose Exact Page Mode or Editable Mode.");
    }

    const { pdfjs, pages, maximumWidth, maximumHeight, renderScale, destroy } =
        await openPowerPointPdf(buffer, options);
    const warnings = new Set();
    try {
        const pptxgen = (await import("pptxgenjs")).default;
        const pptx = new pptxgen();
        pptx.defineLayout({
            name: "PDF_PAGE_CANVAS",
            width: maximumWidth / 72,
            height: maximumHeight / 72,
        });
        pptx.layout = "PDF_PAGE_CANVAS";
        pptx.author = "PaperPilot";
        pptx.subject = `PDF to PowerPoint conversion - ${mode === "exact" ? "Exact Page" : "Editable"} Mode`;
        pptx.title = "Converted PDF";
        pptx.company = "PaperPilot";

        for (const [index, pageEntry] of pages.entries()) {
            throwIfAborted(options.signal);
            const slide = pptx.addSlide();
            slide.background = { color: "FFFFFF" };
            if (mode === "exact") {
                const image = await renderPagePng(pageEntry.page, renderScale, options.signal);
                slide.addImage({
                    data: `data:image/png;base64,${image.toString("base64")}`,
                    x: (maximumWidth - pageEntry.width) / 144,
                    y: (maximumHeight - pageEntry.height) / 144,
                    w: pageEntry.width / 72,
                    h: pageEntry.height / 72,
                });
            } else {
                await addEditablePage(
                    slide,
                    pdfjs,
                    pageEntry,
                    renderScale,
                    maximumWidth,
                    maximumHeight,
                    warnings,
                    options.signal
                );
            }
            reportProgress(options.onProgress, `Converted page ${index + 1} of ${pages.length}.`);
        }

        throwIfAborted(options.signal);
        return {
            buffer: await pptx.write({ outputType: "nodebuffer" }),
            warnings: [...warnings],
        };
    } finally {
        await destroy();
    }
}

function parseRedactionTerms(value) {
    const terms = String(value ?? "")
        .split(/\r?\n/)
        .map((term) => term.trim())
        .filter(Boolean);
    if (!terms.length || terms.length > 50 || terms.some((term) => term.length > 200)) {
        throw new ToolError("Enter 1 to 50 redaction terms, no longer than 200 characters each.");
    }
    return [...new Set(terms)];
}

function parseRedactionAreas(value, pages) {
    if (typeof value !== "string" || !value.trim()) {
        throw new ToolError(
            "Enter one area per line as page,x,y,width,height using PDF points from the top-left."
        );
    }
    const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!lines.length || lines.length > 100) {
        throw new ToolError("Enter between 1 and 100 redaction areas.");
    }
    return lines.map((line) => {
        const values = line.split(",").map((part) => Number(part.trim()));
        if (
            values.length !== 5 ||
            values.some((number) => !Number.isFinite(number)) ||
            !Number.isInteger(values[0]) ||
            values[0] < 1 ||
            values[0] > pages.length
        ) {
            throw new ToolError(
                "Each redaction area must be page,x,y,width,height with a valid page number."
            );
        }
        const [pageNumber, x, y, width, height] = values;
        const page = pages[pageNumber - 1];
        if (
            x < 0 ||
            y < 0 ||
            width <= 0 ||
            height <= 0 ||
            x + width > page.width ||
            y + height > page.height
        ) {
            throw new ToolError(
                `Redaction area on page ${pageNumber} must fit inside the page bounds.`
            );
        }
        return { pageNumber: pageNumber - 1, x, y, width, height };
    });
}

function redactTextItemBounds(pdfjs, viewport, item) {
    const matrix = pdfjs.Util.transform(viewport.transform, item.transform);
    const baselineLength = Math.hypot(matrix[0], matrix[1]);
    const verticalLength = Math.hypot(matrix[2], matrix[3]);
    const width = Number(item.width) * viewport.scale;
    const height = Number(item.height || verticalLength / viewport.scale) * viewport.scale;
    if (
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0 ||
        baselineLength === 0 ||
        verticalLength === 0
    ) {
        return null;
    }
    const horizontal = [matrix[0] / baselineLength, matrix[1] / baselineLength];
    const vertical = [matrix[2] / verticalLength, matrix[3] / verticalLength];
    const corners = [
        [matrix[4], matrix[5]],
        [matrix[4] + horizontal[0] * width, matrix[5] + horizontal[1] * width],
        [matrix[4] + vertical[0] * height, matrix[5] + vertical[1] * height],
        [
            matrix[4] + horizontal[0] * width + vertical[0] * height,
            matrix[5] + horizontal[1] * width + vertical[1] * height,
        ],
    ];
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    return {
        x: Math.min(...xs),
        y: Math.min(...ys),
        width: Math.max(...xs) - Math.min(...xs),
        height: Math.max(...ys) - Math.min(...ys),
    };
}

function textItemsForTerm(items, term) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    const selected = new Set();
    for (const separator of ["", " "]) {
        let text = "";
        const spans = [];
        for (const [index, item] of items.entries()) {
            if (index) text += separator;
            const start = text.length;
            text += item.str;
            spans.push({ index, start, end: text.length });
        }
        const matcher = new RegExp(escaped, "giu");
        for (const match of text.matchAll(matcher)) {
            const start = match.index;
            const end = start + match[0].length;
            for (const span of spans) {
                if (span.start < end && span.end > start) selected.add(span.index);
            }
        }
    }
    return selected;
}

function paddedRedactionRect(rectangle, pageWidth, pageHeight, padding = 3) {
    const x = Math.max(0, rectangle.x - padding);
    const y = Math.max(0, rectangle.y - padding);
    const right = Math.min(pageWidth, rectangle.x + rectangle.width + padding);
    const bottom = Math.min(pageHeight, rectangle.y + rectangle.height + padding);
    if (right <= x || bottom <= y) {
        throw new ToolError("A redaction area could not be mapped safely to the page.");
    }
    return { x, y, width: right - x, height: bottom - y };
}

async function verifyRedactedPdf(buffer, expectedPageCount, regionsByPage, options = {}) {
    throwIfAborted(options.signal);
    const { pdfjs, canvas } = await loadPdfJs();
    const task = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true,
        isEvalSupported: false,
    });
    const abortTask = () => {
        void task.destroy().catch((error) => {
            console.error("PDF.js redaction verification abort failed:", error);
        });
    };
    options.signal?.addEventListener("abort", abortTask, { once: true });
    try {
        const document = await task.promise;
        throwIfAborted(options.signal);
        if (document.numPages !== expectedPageCount) {
            throw new ToolError("Redaction verification failed: page count changed.");
        }
        const attachments = await document.getAttachments();
        if (attachments && Object.keys(attachments).length) {
            throw new ToolError("Redaction verification failed: embedded files remain.");
        }
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
            throwIfAborted(options.signal);
            const page = await document.getPage(pageNumber);
            const content = await page.getTextContent();
            if (content.items.some((item) => typeof item.str === "string" && item.str.trim())) {
                throw new ToolError("Redaction verification failed: searchable text remains.");
            }
            const viewport = page.getViewport({ scale: 1 });
            const output = canvas.createCanvas(
                Math.ceil(viewport.width),
                Math.ceil(viewport.height)
            );
            const context = output.getContext("2d");
            const renderTask = page.render({ canvasContext: context, viewport });
            const cancelRender = () => renderTask.cancel();
            options.signal?.addEventListener("abort", cancelRender, { once: true });
            try {
                await renderTask.promise;
                throwIfAborted(options.signal);
            } finally {
                options.signal?.removeEventListener("abort", cancelRender);
            }
            for (const rectangle of regionsByPage[pageNumber - 1]) {
                const centerX = Math.floor(rectangle.x + rectangle.width / 2);
                const centerY = Math.floor(rectangle.y + rectangle.height / 2);
                const pixel = context.getImageData(centerX, centerY, 1, 1).data;
                if (pixel[0] > 4 || pixel[1] > 4 || pixel[2] > 4) {
                    throw new ToolError("Redaction verification failed: a redacted region is not opaque black.");
                }
            }
            reportProgress(options.onProgress, `Verified redaction output page ${pageNumber} of ${document.numPages}.`);
        }
    } finally {
        options.signal?.removeEventListener("abort", abortTask);
        await task.destroy().catch((error) => {
            console.error("PDF.js redaction verification cleanup failed:", error);
        });
    }

    const structure = buffer.toString("latin1");
    if (/\/(EmbeddedFiles|Filespec|JavaScript|OpenAction|Metadata|AcroForm)\b/.test(structure)) {
        throw new ToolError("Redaction verification failed: hidden document content remains.");
    }
    return buffer;
}

async function redactPdf(buffer, body, options = {}) {
    throwIfAborted(options.signal);
    const mode = String(body.redactionMode ?? "");
    if (mode !== "text" && mode !== "area") {
        throw new ToolError("Choose text redaction or area redaction.");
    }
    const terms = mode === "text" ? parseRedactionTerms(body.terms) : [];
    const { pdfjs, canvas } = await loadPdfJs();
    const task = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true,
        isEvalSupported: false,
    });
    let destroyPromise;
    const destroy = () => {
        if (!destroyPromise) {
            options.signal?.removeEventListener("abort", abortTask);
            destroyPromise = task.destroy().catch((error) => {
                console.error("PDF.js redaction cleanup failed:", error);
            });
        }
        return destroyPromise;
    };
    const abortTask = () => {
        void destroy();
    };
    options.signal?.addEventListener("abort", abortTask, { once: true });

    try {
        const document = await task.promise;
        throwIfAborted(options.signal);
        if (!document.numPages || document.numPages > 100) {
            throw new ToolError("Redaction supports PDFs with 1 to 100 pages.");
        }
        const pages = [];
        let totalArea = 0;
        let largestArea = 0;
        for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
            throwIfAborted(options.signal);
            const page = await document.getPage(pageNumber);
            const viewport = page.getViewport({ scale: 1 });
            if (
                !Number.isFinite(viewport.width) ||
                !Number.isFinite(viewport.height) ||
                viewport.width <= 0 ||
                viewport.height <= 0 ||
                viewport.width > 56 * 72 ||
                viewport.height > 56 * 72
            ) {
                throw new ToolError(`PDF page ${pageNumber} has unsupported dimensions.`);
            }
            const area = viewport.width * viewport.height;
            totalArea += area;
            largestArea = Math.max(largestArea, area);
            pages.push({ page, width: viewport.width, height: viewport.height });
        }
        const areas = mode === "area" ? parseRedactionAreas(body.areas, pages) : [];
        const scale = Math.min(
            3,
            Math.sqrt(100_000_000 / totalArea),
            Math.sqrt(25_000_000 / largestArea)
        );
        if (scale < 1) {
            throw new ToolError(
                "This PDF is too large to redact safely at 72 DPI. Try fewer or smaller pages."
            );
        }

        const regionsByPage = pages.map(() => []);
        const foundTerms = new Set();
        if (mode === "text") {
            for (const [pageIndex, entry] of pages.entries()) {
                const viewport = entry.page.getViewport({ scale: 1 });
                const textContent = await entry.page.getTextContent();
                const items = textContent.items.filter(
                    (item) => typeof item.str === "string" && item.str.length > 0
                );
                for (const term of terms) {
                    const selected = textItemsForTerm(items, term);
                    if (selected.size) foundTerms.add(term);
                    for (const index of selected) {
                        const rectangle = redactTextItemBounds(pdfjs, viewport, items[index]);
                        if (!rectangle) {
                            throw new ToolError(
                                "A requested text match could not be mapped safely; no redacted file was created."
                            );
                        }
                        regionsByPage[pageIndex].push(
                            paddedRedactionRect(
                                rectangle,
                                entry.width,
                                entry.height,
                                4
                            )
                        );
                    }
                }
            }
            if (foundTerms.size !== terms.length) {
                throw new ToolError(
                    "One or more requested text terms were not found. No redacted file was created."
                );
            }
        } else {
            for (const area of areas) {
                regionsByPage[area.pageNumber].push(
                    paddedRedactionRect(
                        area,
                        pages[area.pageNumber].width,
                        pages[area.pageNumber].height
                    )
                );
            }
        }

        if (!regionsByPage.some((regions) => regions.length)) {
            throw new ToolError("Select at least one redaction region.");
        }

        const output = await PDFDocument.create();
        for (const [pageIndex, entry] of pages.entries()) {
            const viewport = entry.page.getViewport({ scale });
            const rendered = canvas.createCanvas(
                Math.ceil(viewport.width),
                Math.ceil(viewport.height)
            );
            const context = rendered.getContext("2d");
            const renderTask = entry.page.render({
                canvasContext: context,
                viewport,
            });
            const cancelRender = () => renderTask.cancel();
            options.signal?.addEventListener("abort", cancelRender, { once: true });
            try {
                await renderTask.promise;
                throwIfAborted(options.signal);
            } finally {
                options.signal?.removeEventListener("abort", cancelRender);
            }
            context.fillStyle = "#000000";
            for (const rectangle of regionsByPage[pageIndex]) {
                context.fillRect(
                    Math.floor(rectangle.x * scale),
                    Math.floor(rectangle.y * scale),
                    Math.ceil(rectangle.width * scale),
                    Math.ceil(rectangle.height * scale)
                );
            }
            const image = await output.embedPng(rendered.toBuffer("image/png"));
            const outputPage = output.addPage([entry.width, entry.height]);
            outputPage.drawImage(image, {
                x: 0,
                y: 0,
                width: entry.width,
                height: entry.height,
            });
            rendered.width = 0;
            rendered.height = 0;
            reportProgress(options.onProgress, `Redacted page ${pageIndex + 1} of ${pages.length}.`);
        }

        throwIfAborted(options.signal);
        const redactedBytes = Buffer.from(await output.save());
        await destroy();
        return await verifyRedactedPdf(
            redactedBytes,
            pages.length,
            regionsByPage,
            options
        );
    } finally {
        await destroy();
    }
}

async function pdfToJpg(buffer, options = {}) {
    const { doc, pages, destroy } = await extractPdfPages(buffer, options);
    try {
        const zip = new JSZip();
        for (let i = 0; i < pages.length; i++) {
            throwIfAborted(options.signal);
            const rendered = await renderPage(pages[i].page, 1.7, options.signal);
            zip.file(
                `page-${String(i + 1).padStart(3, "0")}.jpg`,
                rendered.buffer
            );
            reportProgress(options.onProgress, `Rendered image ${i + 1} of ${pages.length}.`);
        }
        throwIfAborted(options.signal);
        return await zip.generateAsync({
            type: "nodebuffer",
            compression: "DEFLATE",
        });
    } finally {
        await destroy();
    }
}
async function ocrPdf(buffer, options = {}) {
    const { createWorker } = await import("tesseract.js");
    const { doc, pages, destroy } = await extractPdfPages(buffer, options);
    const output = await PDFDocument.create();
    const worker = await createWorker("eng");
    let workerTermination;
    const terminateWorker = () => {
        if (!workerTermination) {
            workerTermination = worker.terminate().catch((error) => {
                if (!options.signal?.aborted) throw error;
                console.error("OCR worker cancellation failed:", error);
            });
        }
        return workerTermination;
    };
    const abortWorker = () => {
        void terminateWorker().catch((error) => {
            console.error("OCR worker termination failed:", error);
        });
    };
    options.signal?.addEventListener("abort", abortWorker, { once: true });
    try {
        throwIfAborted(options.signal);
        for (const [index, entry] of pages.entries()) {
            throwIfAborted(options.signal);
            const rendered = await renderPage(entry.page, 1.5, options.signal);
            const image = await output.embedJpg(rendered.buffer);
            const pdfPage = output.addPage([
                image.width,
                image.height,
            ]);
            pdfPage.drawImage(image, {
                x: 0,
                y: 0,
                width: image.width,
                height: image.height,
            });
            const result = await worker.recognize(rendered.buffer);
            throwIfAborted(options.signal);
            for (const word of result.data.words || []) {
                const value = String(word.text || "").trim();
                if (!value) continue;
                const box = word.bbox;
                const fontSize = Math.max(
                    5,
                    Math.min(18, box.y1 - box.y0)
                );
                pdfPage.drawText(value, {
                    x: Math.max(0, box.x0),
                    y: Math.max(0, image.height - box.y1),
                    size: fontSize,
                    color: rgb(0, 0, 0),
                    opacity: 0.001,
                    maxWidth: Math.max(10, box.x1 - box.x0 + 3),
                });
            }
            reportProgress(options.onProgress, `Recognized page ${index + 1} of ${pages.length}.`);
        }
        throwIfAborted(options.signal);
        return Buffer.from(await output.save());
    } finally {
        options.signal?.removeEventListener("abort", abortWorker);
        await terminateWorker();
        await destroy();
    }
}
export async function processAdvancedTool(tool, files, body = {}, options = {}) {
    if (!PDF_TOOLS.has(tool)) return null;
    throwIfAborted(options.signal);
    reportProgress(options.onProgress, "Validating the uploaded document.");
    if (!files?.length) {
        throw new ToolError("Choose a file before starting.");
    }
    const first = files[0];
    const base = safeName(first.originalname);
    const pdf = () => {
        if (
            !first.originalname.toLowerCase().endsWith(".pdf") ||
            !first.buffer.subarray(0, 1024).includes(Buffer.from("%PDF-"))
        ) {
            throw new ToolError("Upload a valid PDF file.");
        }
        if (files.length !== 1) {
            throw new ToolError("This operation accepts exactly one PDF file.");
        }
        return first.buffer;
    };
    const result = (buffer, contentType, filename, warnings = []) => ({
        buffer,
        contentType,
        filename,
        warnings,
    });
    const officeTools = {
        "word-to-pdf": [".doc", ".docx", ".odt", ".rtf"],
        "excel-to-pdf": [".xls", ".xlsx", ".ods"],
        "powerpoint-to-pdf": [".ppt", ".pptx", ".odp"],
    };
    if (officeTools[tool]) {
        if (files.length !== 1) {
        throw new ToolError(
            "This operation accepts exactly one Office document."
        );
    }
        const ext = path.extname(first.originalname).toLowerCase();
        if (!officeTools[tool].includes(ext)) {
            throw new ToolError(
                `This tool accepts: ${officeTools[tool].join(", ")}.`
            );
        }
        const buffer = await officeToPdf(first, options);
        return result(buffer, "application/pdf", `${base}.pdf`);
    }
    const input = pdf();
    if (tool === "compress") {
        return withTempDir(async (dir) => {
            const src = path.join(dir, "source.pdf");
            const dest = path.join(dir, "compressed.pdf");
            await fs.writeFile(src, input, { mode: 0o600 });
            reportProgress(options.onProgress, "Compressing PDF with Ghostscript.");
            await runCommand("gs", [
                "-sDEVICE=pdfwrite",
                "-dCompatibilityLevel=1.4",
                "-dPDFSETTINGS=/ebook",
                "-dNOPAUSE",
                "-dQUIET",
                "-dBATCH",
                `-sOutputFile=${dest}`,
                src,
            ], { signal: options.signal });
            throwIfAborted(options.signal);
            return result(
                await fs.readFile(dest),
                "application/pdf",
                `${base}-compressed.pdf`
            );
        }, options.signal);
    }
    if (tool === "protect" || tool === "unlock") {
        const password = String(body.password || "");
        if (
            password.length < (tool === "protect" ? 8 : 1) ||
            password.length > 128
        ) {
            throw new ToolError(
                tool === "protect"
                    ? "Set a password with at least 8 characters."
                    : "Enter the PDF password."
            );
        }
        return withTempDir(async (dir) => {
            const src = path.join(dir, "source.pdf");
            const dest = path.join(dir, "result.pdf");
            await fs.writeFile(src, input, { mode: 0o600 });
            if (tool === "protect") {
                const ownerPassword = randomBytes(32).toString("hex");
                reportProgress(options.onProgress, "Encrypting the PDF.");
                await runCommand("qpdf", [
                    "--encrypt",
                    password,
                    ownerPassword,
                    "256",
                    "--",
                    src,
                    dest,
                ], { signal: options.signal });
            } else {
                reportProgress(options.onProgress, "Unlocking the authorized PDF.");
                await runCommand("qpdf", [
                    `--password=${password}`,
                    "--decrypt",
                    src,
                    dest,
                ], { signal: options.signal });
            }
            throwIfAborted(options.signal);
            return result(
                await fs.readFile(dest),
                "application/pdf",
                `${base}-${tool}.pdf`
            );
        }, options.signal);
    }
    if (tool === "pdf-to-word") {
        return result(
            await pdfToWord(input, options),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            `${base}.docx`
        );
    }
    if (tool === "pdf-to-excel") {
        return result(
            await pdfToExcel(input, options),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            `${base}.xlsx`
        );
    }
    if (tool === "pdf-to-powerpoint") {
        const converted = await pdfToPowerPoint(
            input,
            String(body.mode || "exact"),
            options
        );
        return result(
            converted.buffer,
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            `${base}.pptx`,
            converted.warnings
        );
    }
    if (tool === "redact") {
        return result(
            await redactPdf(input, body, options),
            "application/pdf",
            `${base}-redacted.pdf`
        );
    }
    if (tool === "pdf-to-jpg") {
        return result(
            await pdfToJpg(input, options),
            "application/zip",
            `${base}-images.zip`
        );
    }
   if (tool === "pdf-to-text") {
    const { pages, destroy } = await extractPdfPages(input, options);
    try {
        const text = pages
            .map((page, index) => `--- Page ${index + 1} ---\n${page.text || ""}`)
            .join("\n\n");
        return result(Buffer.from(text, "utf8"), "text/plain; charset=utf-8", `${base}.txt`);
    } finally {
        await destroy();
    }
   }

    if (tool === "ocr") {
        return result(
            await ocrPdf(input, options),
            "application/pdf",
            `${base}-searchable.pdf`
        );
    }
    if (tool === "organize") {
        const source = await PDFDocument.load(input);
        throwIfAborted(options.signal);
        const sourcePageCount = source.getPageCount();
        const order = parsePageOrder(body.pages, sourcePageCount);
        const rotations = parsePageRotations(body.rotations, sourcePageCount);
        const output = await PDFDocument.create();
        const copied = await output.copyPages(source, order);
        copied.forEach((page, index) => {
            throwIfAborted(options.signal);
            const rotation = rotations[order[index]];
            if (rotation) {
                page.setRotation(degrees((page.getRotation().angle + rotation) % 360));
            }
            output.addPage(page);
            reportProgress(options.onProgress, `Organized page ${index + 1} of ${order.length}.`);
        });
        return result(
            Buffer.from(await output.save()),
            "application/pdf",
            `${base}-organized.pdf`
        );
    }
    if (tool === "edit" || tool === "sign") {
        const value = String(body.text || "").trim();
        if (!value || value.length > 300) {
            throw new ToolError("Enter text (maximum 300 characters).");
        }
        const source = await PDFDocument.load(input);
        const pageNumber = Number(body.page || 1);
        if (
            !Number.isInteger(pageNumber) ||
            pageNumber < 1 ||
            pageNumber > source.getPageCount()
        ) {
            throw new ToolError("Enter a valid page number.");
        }
        const page = source.getPage(pageNumber - 1);
        const font = await source.embedFont(
            tool === "sign"
                ? StandardFonts.TimesRomanItalic
                : StandardFonts.Helvetica
        );
        const { width, height } = page.getSize();
        page.drawText(value, {
            x: Math.max(24, Math.min(width - 250, Number(body.x) || 48)),
            y: Math.max(24, Math.min(height - 40, Number(body.y) || 72)),
            size: tool === "sign" ? 22 : 12,
            font,
            color: rgb(0.08, 0.08, 0.12),
            maxWidth: width - 48,
        });
        return result(
            Buffer.from(await source.save()),
            "application/pdf",
            `${base}-${tool === "sign" ? "signed" : "edited"}.pdf`
        );
    }
    return null;
}
