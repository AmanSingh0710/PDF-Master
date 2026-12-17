import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import JSZip from "jszip";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Document, Paragraph, TextRun, Packer } from "docx";
import * as XLSX from "xlsx";

const execFileAsync = promisify(execFile);

export const PDF_TOOLS = new Set([
    "compress", "pdf-to-word", "word-to-pdf", "pdf-to-excel",
    "excel-to-pdf", "pdf-to-powerpoint", "powerpoint-to-pdf",
    "pdf-to-jpg", "organize", "protect", "unlock", "ocr",
    "pdf-to-text", "edit", "sign",
]);
export class ToolError extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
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
        values.length !== count ||
        values.some((n) => !Number.isInteger(n) || n < 1 || n > count) ||
        new Set(values).size !== count
    ) {
        throw new ToolError(`Enter every page exactly once, from 1 to ${count}.`);
    }
    return values.map((n) => n - 1);
}
async function withTempDir(callback) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "paperpilot-"));
    try {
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
async function loadPdfJs() {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const canvas = await import("@napi-rs/canvas");
    if (!globalThis.DOMMatrix) globalThis.DOMMatrix = canvas.DOMMatrix;
    if (!globalThis.ImageData) globalThis.ImageData = canvas.ImageData;
    if (!globalThis.Path2D) globalThis.Path2D = canvas.Path2D;
    return { pdfjs, canvas };
}
async function extractPdfPages(buffer) {
    const { pdfjs } = await loadPdfJs();
    const task = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        useSystemFonts: true,
        isEvalSupported: false,
    });
    let destroyed = false;
    let ocrWorker = null;
    const destroy = async () => {
        if (destroyed) return;
        destroyed = true;
        if (ocrWorker) {
            await ocrWorker.terminate().catch(() => {});
        }
        await task.destroy().catch((error) => {
            console.error("PDF.js destroy failed:", error);
        });
    };
    try {
        const doc = await task.promise;
        if (doc.numPages > 100) {
            throw new ToolError(
                "This tool supports PDFs up to 100 pages per request."
            );
        }
        const pages = [];
        for (let n = 1; n <= doc.numPages; n++) {
            const page = await doc.getPage(n);
            const content = await page.getTextContent();
            const items = content.items.filter(
                (item) =>
                    typeof item.str === "string" &&
                    item.str.trim().length > 0
            );
            const lines = [];
            let current = "";
            let currentY = null;
            let previousRight = null;
            const flushLine = () => {
                if (current.trim()) {
                    lines.push(current.trim());
                }
                current = "";
                currentY = null;
                previousRight = null;
            };
            for (const item of items) {
                const x = Number(item.transform?.[4] || 0);
                const y = Number(item.transform?.[5] || 0);
                const width = Number(item.width || 0);
                if (
                    currentY !== null &&
                    Math.abs(y - currentY) > 3
                ) {
                    flushLine();
                }
                if (
                    previousRight !== null &&
                    x - previousRight > 18
                ) {
                    current += "\t";
                } else if (current && !current.endsWith("\t")) {
                    current += " ";
                }
                current += item.str;
                currentY = y;
                previousRight = x + width;
                if (item.hasEOL) {
                    flushLine();
                }
            }
            flushLine();
            let text = lines.join("\n").trim();
            // OCR fallback for scanned/image-based PDF pages
            if (!text) {
                try {
                    if (!ocrWorker) {
                        const { createWorker } = await import("tesseract.js");
                        ocrWorker = await createWorker("eng");
                    }
                    const rendered = await renderPage(page, 2);
                    const result = await ocrWorker.recognize(
                        rendered.buffer
                    );
                    text = String(result.data.text || "").trim();
                    console.log(
                        `OCR completed for PDF page ${n}`
                    );
                } catch (ocrError) {
                    console.error(
                        `OCR failed on page ${n}:`,
                        ocrError.message
                    );
                }
            }
            pages.push({
                page,
                text,
                lines: text
                    ? text.split(/\r?\n/).filter(Boolean)
                    : [],
            });
        }
        return { doc, pages, destroy };
    } catch (error) {
        await destroy();
        throw error;
    }
}


async function renderPage(page, scale = 1.5) {
    const { canvas } = await loadPdfJs();
    const viewport = page.getViewport({ scale });
    const output = canvas.createCanvas(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height)
    );
    const context = output.getContext("2d");
    await page.render({
        canvasContext: context,
        viewport,
    }).promise;
    return {
        buffer: output.toBuffer("image/jpeg", 85),
        width: output.width,
        height: output.height,
    };
}
async function officeToPdf(file) {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = [
        ".doc", ".docx", ".odt", ".rtf",
        ".xls", ".xlsx", ".ods",
        ".ppt", ".pptx", ".odp",
    ];
    if (!allowed.includes(ext)) {
        throw new ToolError("Upload a supported Office document.");
    }
    return withTempDir(async (dir) => {
        const input = path.join(dir, `input${ext}`);
        await fs.writeFile(input, file.buffer, { mode: 0o600 });
        await runCommand("soffice", [
            `-env:UserInstallation=file://${path.join(dir, "lo-profile")}`,
            "--headless",
            "--convert-to",
            "pdf",
            "--outdir",
            dir,
            input,
        ]);
        const output = path.join(dir, "input.pdf");
        const data = await fs.readFile(output).catch(() => null);
        if (!data?.length) {
            throw new ToolError("Office conversion failed. Check that the file is valid.");
        }
        return data;
    });
}
async function pdfToWord(buffer) {
    const { doc, pages, destroy } = await extractPdfPages(buffer);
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
async function pdfToExcel(buffer) {
    const { pages, destroy } = await extractPdfPages(buffer);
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

async function pdfToPowerPoint(buffer) {
    const pptxgen = (await import("pptxgenjs")).default;
    const pptx = new pptxgen();
    pptx.layout = "LAYOUT_WIDE";
    pptx.author = "PaperPilot";
    pptx.subject = "PDF to PowerPoint conversion";
    pptx.title = "Converted PDF";
    pptx.company = "PaperPilot";
    const { pages, destroy } = await extractPdfPages(buffer);
    try {
        pages.forEach((page, index) => {
            const slide = pptx.addSlide();
            slide.background = {
                color: "FFFFFF",
            };
            slide.addText(`Page ${index + 1}`, {
                x: 0.45,
                y: 0.2,
                w: 12,
                h: 0.35,
                fontSize: 10,
                color: "777777",
                margin: 0,
            });
            const text = (page.text || "No readable text found")
                .replace(/\t/g, "    ");
            slide.addText(text, {
                x: 0.6,
                y: 0.8,
                w: 12.1,
                h: 6.1,
                fontFace: "Aptos",
                fontSize: 16,
                color: "222222",
                valign: "top",
                margin: 0.12,
                breakLine: false,
                paraSpaceAfterPt: 8,
                fit: "shrink",
                isTextBox: true,
            });
        });
        return await pptx.write({
            outputType: "nodebuffer",
        });
    } finally {
        await destroy();
    }
}

async function pdfToJpg(buffer) {
    const { doc, pages, destroy } = await extractPdfPages(buffer);
    try {
        const zip = new JSZip();
        for (let i = 0; i < pages.length; i++) {
            const rendered = await renderPage(pages[i].page, 1.7);
            zip.file(
                `page-${String(i + 1).padStart(3, "0")}.jpg`,
                rendered.buffer
            );
        }
        return await zip.generateAsync({
            type: "nodebuffer",
            compression: "DEFLATE",
        });
    } finally {
        await destroy();
    }
}
async function ocrPdf(buffer) {
    const { createWorker } = await import("tesseract.js");
    const { doc, pages, destroy } = await extractPdfPages(buffer);
    const output = await PDFDocument.create();
    const worker = await createWorker("eng");
    try {
        for (const entry of pages) {
            const rendered = await renderPage(entry.page, 1.5);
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
        }
        return Buffer.from(await output.save());
    } finally {
        await worker.terminate();
        await destroy();
    }
}
export async function processAdvancedTool(tool, files, body = {}) {
    if (!PDF_TOOLS.has(tool)) return null;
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
    const result = (buffer, contentType, filename) => ({
        buffer,
        contentType,
        filename,
    });
    const officeTools = {
        "word-to-pdf": [".doc", ".docx", ".odt", ".rtf"],
        "excel-to-pdf": [".xls", ".xlsx", ".ods"],
        "powerpoint-to-pdf": [".ppt", ".pptx", ".odp"],
    };
    if (officeTools[tool]) {
        const ext = path.extname(first.originalname).toLowerCase();
        if (!officeTools[tool].includes(ext)) {
            throw new ToolError(
                `This tool accepts: ${officeTools[tool].join(", ")}.`
            );
        }
        const buffer = await officeToPdf(first);
        return result(buffer, "application/pdf", `${base}.pdf`);
    }
    const input = pdf();
    if (tool === "compress") {
        return withTempDir(async (dir) => {
            const src = path.join(dir, "source.pdf");
            const dest = path.join(dir, "compressed.pdf");
            await fs.writeFile(src, input, { mode: 0o600 });
            await runCommand("gs", [
                "-sDEVICE=pdfwrite",
                "-dCompatibilityLevel=1.4",
                "-dPDFSETTINGS=/ebook",
                "-dNOPAUSE",
                "-dQUIET",
                "-dBATCH",
                `-sOutputFile=${dest}`,
                src,
            ]);
            return result(
                await fs.readFile(dest),
                "application/pdf",
                `${base}-compressed.pdf`
            );
        });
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
                await runCommand("qpdf", [
                    "--encrypt",
                    password,
                    ownerPassword,
                    "256",
                    "--",
                    src,
                    dest,
                ]);
            } else {
                await runCommand("qpdf", [
                    `--password=${password}`,
                    "--decrypt",
                    src,
                    dest,
                ]);
            }
            return result(
                await fs.readFile(dest),
                "application/pdf",
                `${base}-${tool}.pdf`
            );
        });
    }
    if (tool === "pdf-to-word") {
        return result(
            await pdfToWord(input),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            `${base}.docx`
        );
    }
    if (tool === "pdf-to-excel") {
        return result(
            await pdfToExcel(input),
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            `${base}.xlsx`
        );
    }
    if (tool === "pdf-to-powerpoint") {
        return result(
            await pdfToPowerPoint(input),
            "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            `${base}.pptx`
        );
    }
    if (tool === "pdf-to-jpg") {
        return result(
            await pdfToJpg(input),
            "application/zip",
            `${base}-images.zip`
        );
    }
   if (tool === "pdf-to-text") {
    const { pages, destroy } = await extractPdfPages(input);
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
            await ocrPdf(input),
            "application/pdf",
            `${base}-searchable.pdf`
        );
    }
    if (tool === "organize") {
        const source = await PDFDocument.load(input);
        const order = parsePageOrder(body.pages, source.getPageCount());
        const output = await PDFDocument.create();
        const copied = await output.copyPages(source, order);
        copied.forEach((page) => output.addPage(page));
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
                ? StandardFonts.TimesItalic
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
