import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Document, Packer, Paragraph, TextRun } from "docx";
import * as XLSX from "xlsx";
import PptxGenJS from "pptxgenjs";
import { PDFDocument } from "pdf-lib";

const execFileAsync = promisify(execFile);
const soffice = process.env.SOFFICE_PATH || "/usr/bin/soffice";
const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "paperpilot-lo-test-"));
const commands = [
    [soffice, ["--version"], "LibreOffice"],
    ["gs", ["--version"], "Ghostscript"],
    ["qpdf", ["--version"], "QPDF"],
    ["pdftoppm", ["-v"], "Poppler pdftoppm"],
    ["tesseract", ["--version"], "Tesseract"],
];

try {
    for (const [command, args, label] of commands) {
        const { stdout, stderr } = await execFileAsync(command, args, {
            timeout: 15000,
            maxBuffer: 1024 * 1024,
        });
        assert.ok(`${stdout}${stderr}`.trim(), `${label} did not report its version`);
        console.log(`${label}: ${(stdout || stderr).trim().split(/\r?\n/)[0]}`);
    }

    const docx = await Packer.toBuffer(new Document({
        sections: [{
            children: [new Paragraph({
                children: [new TextRun("PaperPilot DOCX conversion verification")],
            })],
        }],
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.aoa_to_sheet([["Title", "Value"], ["PaperPilot", 42]]),
        "Verification"
    );
    const xlsx = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
    const presentation = new PptxGenJS();
    presentation.addSlide().addText("PaperPilot PPTX conversion verification", {
        x: 1,
        y: 1,
        w: 8,
        h: 1,
    });
    const pptx = await presentation.write({ outputType: "nodebuffer" });
    const documents = [
        ["test.docx", docx],
        ["test.xlsx", xlsx],
        ["test.pptx", pptx],
    ];

    for (const [filename, contents] of documents) {
        const profileDir = path.join(workDir, `profile-${path.extname(filename).slice(1)}`);
        const input = path.join(workDir, filename);
        const output = path.join(workDir, `${path.basename(filename, path.extname(filename))}.pdf`);
        await fs.mkdir(profileDir, { recursive: true, mode: 0o700 });
        await fs.writeFile(input, contents, { mode: 0o600 });
        const { stdout, stderr } = await execFileAsync(soffice, [
            `-env:UserInstallation=file://${profileDir}`,
            "--headless",
            "--nologo",
            "--nofirststartwizard",
            "--nodefault",
            "--nolockcheck",
            "--norestore",
            "--convert-to",
            "pdf",
            "--outdir",
            workDir,
            input,
        ], {
            timeout: Number(process.env.LIBREOFFICE_TIMEOUT_MS ?? 120000),
            maxBuffer: 1024 * 1024,
            env: {
                ...process.env,
                HOME: workDir,
                TMPDIR: workDir,
                XDG_CACHE_HOME: process.env.XDG_CACHE_HOME || path.join(workDir, "cache"),
            },
        });
        const pdf = await fs.readFile(output);
        assert.ok(pdf.length > 100, `${filename} conversion produced an empty PDF`);
        assert.equal(
            pdf.subarray(0, 5).toString("ascii"),
            "%PDF-",
            `${filename} conversion output is not a PDF`
        );
        const parsed = await PDFDocument.load(pdf);
        assert.ok(parsed.getPageCount() > 0, `${filename} PDF has no pages`);
        console.log(
            `${filename} -> PDF passed (${parsed.getPageCount()} page(s), ${pdf.length} bytes).`
        );
        if (stdout) process.stdout.write(stdout);
        if (stderr) process.stderr.write(stderr);
    }
} finally {
    await fs.rm(workDir, { recursive: true, force: true });
}
