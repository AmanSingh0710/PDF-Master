import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import sharp from "sharp";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import * as canvas from "@napi-rs/canvas";
import * as XLSX from "xlsx";
import { Document, Packer, Paragraph, TextRun } from "docx";
import PptxGenJS from "pptxgenjs";
import { SUPPORTED_TOOLS } from "../src/routes/tools.js";

const api = process.env.API_URL ?? "http://127.0.0.1:4000";
if (!globalThis.DOMMatrix) globalThis.DOMMatrix = canvas.DOMMatrix;
if (!globalThis.ImageData) globalThis.ImageData = canvas.ImageData;
if (!globalThis.Path2D) globalThis.Path2D = canvas.Path2D;

function pdfDocument(bytes, filename = "fixture.pdf") {
  return { bytes, filename, type: "application/pdf" };
}

async function assertToolRouteContracts() {
  const toolConfig = await readFile(
    new URL("../../frontend/lib/tools.js", import.meta.url),
    "utf8"
  );
  const configuredTools = [
    ...toolConfig.matchAll(/slug:\s*"([^"]+)"[^\n]*enabled:\s*(true|false)/g),
  ];
  assert.ok(configuredTools.length > 0, "frontend tool registry entries");
  const enabledSlugs = configuredTools
    .filter((match) => match[2] === "true")
    .map((match) => match[1])
    .sort();
  assert.deepEqual(
    enabledSlugs.filter((slug) => !SUPPORTED_TOOLS.has(slug)),
    [],
    "every frontend-enabled tool has a matching backend processing route"
  );

  for (const suffix of ["", "/stream"]) {
    const response = await fetch(`${api}/api/tools/merge${suffix}`, {
      method: "POST",
    });
    assert.equal(response.status, 400, `merge${suffix} missing-file status`);
    const payload = await response.json();
    assert.match(payload.error, /file/i, `merge${suffix} missing-file error`);
  }

  const unknownBody = new FormData();
  unknownBody.append(
    "files",
    new Blob([await makePdf(1)], { type: "application/pdf" }),
    "unknown-tool.pdf"
  );
  const unknownResponse = await fetch(`${api}/api/tools/not-a-tool`, {
    method: "POST",
    body: unknownBody,
  });
  assert.equal(unknownResponse.status, 404, "unknown legacy tool status");
  assert.ok((await unknownResponse.json()).error, "unknown legacy tool error");

  const unknownStreamBody = new FormData();
  unknownStreamBody.append(
    "files",
    new Blob([await makePdf(1)], { type: "application/pdf" }),
    "unknown-tool.pdf"
  );
  const unknownStream = await fetch(`${api}/api/tools/not-a-tool/stream`, {
    method: "POST",
    body: unknownStreamBody,
  });
  assert.equal(unknownStream.status, 404, "unknown streamed tool status");
  assert.ok(
    (await unknownStream.json()).error,
    "unknown streamed tool JSON error before stream starts"
  );
}

async function makePdf(pageCount = 2) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < pageCount; index += 1) {
    const page = document.addPage(index % 2 ? [792, 612] : [612, 792]);
    page.drawText(`PaperPilot reliability fixture page ${index + 1}`, {
      x: 48,
      y: page.getHeight() - 72,
      size: 18,
      font,
      color: rgb(0.1, 0.1, 0.2),
    });
  }
  return Buffer.from(await document.save());
}

async function runTool(name, documents, fields = {}) {
  const body = new FormData();
  for (const [index, document] of documents.entries()) {
    body.append(
      "files",
      new Blob([document.bytes], { type: document.type }),
      document.filename ?? `test-${index + 1}.bin`
    );
  }
  for (const [key, value] of Object.entries(fields)) {
    body.append(key, String(value));
  }

  const response = await fetch(`${api}/api/tools/${name}`, {
    method: "POST",
    body,
  });
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!response.ok) {
    throw new Error(`${name} returned ${response.status}: ${bytes.toString("utf8")}`);
  }
  assert.ok(bytes.length > 0, `${name} returned an empty file`);
  assert.match(
    response.headers.get("content-disposition") ?? "",
    /attachment;\s*filename=/i,
    `${name} legacy download filename`
  );
  return {
    type: response.headers.get("content-type") ?? "",
    filename: response.headers.get("content-disposition") ?? "",
    warnings: response.headers.get("x-paperpilot-warnings") ?? "",
    bytes,
  };
}

async function runStreamTool(name, documents, fields = {}) {
  const body = new FormData();
  for (const [index, document] of documents.entries()) {
    body.append(
      "files",
      new Blob([document.bytes], { type: document.type }),
      document.filename ?? `stream-test-${index + 1}.bin`
    );
  }
  for (const [key, value] of Object.entries(fields)) {
    body.append(key, String(value));
  }
  const response = await fetch(`${api}/api/tools/${name}/stream`, {
    method: "POST",
    body,
  });
  if (!response.ok) {
    throw new Error(
      `${name} stream returned ${response.status}: ${await response.text()}`
    );
  }
  assert.match(
    response.headers.get("content-type") ?? "",
    /application\/vnd\.paperpilot\.progress-stream/i,
    `${name} stream protocol content type`
  );
  const bytes = Buffer.from(await response.arrayBuffer());
  const events = [];
  let offset = 0;
  let metadata = null;
  while (offset < bytes.length) {
    const newline = bytes.indexOf(10, offset);
    assert.notEqual(newline, -1, `${name} stream event line`);
    const event = JSON.parse(bytes.subarray(offset, newline).toString("utf8"));
    offset = newline + 1;
    if (event.type === "result") {
      metadata = event;
      break;
    }
    if (event.type === "error") {
      throw new Error(`${name} stream error: ${event.message}`);
    }
    events.push(event);
  }
  assert.ok(metadata, `${name} stream output metadata`);
  const output = bytes.subarray(offset);
  assert.equal(output.length, metadata.length, `${name} stream output length`);
  return {
    bytes: output,
    type: metadata.contentType,
    filename: metadata.filename,
    warnings: metadata.warnings ?? [],
    events,
  };
}

async function assertStreamError(name, documents, fields, expectedMessage) {
  const body = new FormData();
  for (const [index, document] of documents.entries()) {
    body.append(
      "files",
      new Blob([document.bytes], { type: document.type }),
      document.filename ?? `stream-error-${index + 1}.bin`
    );
  }
  for (const [key, value] of Object.entries(fields)) {
    body.append(key, String(value));
  }
  const response = await fetch(`${api}/api/tools/${name}/stream`, {
    method: "POST",
    body,
  });
  assert.equal(response.status, 200, `${name} stream error transport`);
  const events = (await response.text())
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  const failure = events.find((event) => event.type === "error");
  assert.ok(failure, `${name} stream exposes a failure event`);
  assert.ok(
    failure.message.includes(expectedMessage),
    `${name} stream error message`
  );
  assert.ok(!events.some((event) => event.type === "result"));
}

async function assertStreamCancellation(sourceBytes) {
  const body = new FormData();
  body.append(
    "files",
    new Blob([sourceBytes], { type: "application/pdf" }),
    "cancel-test.pdf"
  );
  const controller = new AbortController();
  const response = await fetch(`${api}/api/tools/pdf-to-powerpoint/stream`, {
    method: "POST",
    body,
    signal: controller.signal,
  });
  assert.equal(response.status, 200, "cancellable stream status");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let observedProgress = "";
  while (!observedProgress.includes("Prepared page")) {
    const chunk = await reader.read();
    assert.ok(!chunk.done, "conversion should still be processing before cancellation");
    observedProgress += decoder.decode(chunk.value, { stream: true });
    if (observedProgress.includes('"type":"result"')) {
      assert.fail("conversion completed before cancellation could be tested");
    }
  }
  controller.abort();
  await reader.cancel().catch(() => {});
}

async function assertPdf(name, documents, expectedPages, fields = {}) {
  const result = await runTool(name, documents, fields);
  assert.match(result.type, /application\/pdf/, `${name} content type`);
  assert.ok(result.bytes.subarray(0, 5).equals(Buffer.from("%PDF-")), `${name} PDF signature`);
  const output = await PDFDocument.load(result.bytes);
  assert.equal(output.getPageCount(), expectedPages, `${name} page count`);
  return result;
}

async function assertOrganizedPdf(sourceBytes, order, rotations = []) {
  const rotationByPage = Array.from({ length: Math.max(...order) }, (_, index) =>
    rotations[index] ?? 0
  );
  const result = await runTool("organize", [pdfDocument(sourceBytes)], {
    pages: order.join(","),
    rotations: rotationByPage.join(","),
  });
  assert.match(result.type, /application\/pdf/, "organize content type");
  const source = await PDFDocument.load(sourceBytes);
  const output = await PDFDocument.load(result.bytes);
  assert.equal(output.getPageCount(), order.length, "organize page count");
  for (const [index, sourcePageNumber] of order.entries()) {
    const sourcePage = source.getPage(sourcePageNumber - 1);
    const outputPage = output.getPage(index);
    assert.deepEqual(outputPage.getSize(), sourcePage.getSize(), "organize preserves page size");
    assert.equal(
      outputPage.getRotation().angle,
      (sourcePage.getRotation().angle + rotationByPage[sourcePageNumber - 1]) % 360,
      "organize preserves/updates page rotation"
    );
  }

  const task = pdfjs.getDocument({
    data: new Uint8Array(result.bytes),
    useSystemFonts: true,
    isEvalSupported: false,
  });
  try {
    const document = await task.promise;
    for (const [index, sourcePageNumber] of order.entries()) {
      const page = await document.getPage(index + 1);
      const content = await page.getTextContent();
      assert.ok(
        content.items.some((item) =>
          item.str.includes(`page ${sourcePageNumber}`)
        ),
        `organize output page ${index + 1} has source page ${sourcePageNumber} content`
      );
    }
  } finally {
    await task.destroy();
  }
  return result;
}

async function assertPdfMinimumPages(name, documents, minimumPages, fields = {}) {
  const result = await runTool(name, documents, fields);
  assert.match(result.type, /application\/pdf/, `${name} content type`);
  assert.ok(result.bytes.subarray(0, 5).equals(Buffer.from("%PDF-")), `${name} PDF signature`);
  const output = await PDFDocument.load(result.bytes);
  assert.ok(output.getPageCount() >= minimumPages, `${name} should have at least ${minimumPages} pages`);
  return result;
}

async function assertZip(name, documents, fields = {}) {
  const result = await runTool(name, documents, fields);
  assert.equal(result.bytes.subarray(0, 2).toString("ascii"), "PK", `${name} ZIP signature`);
  const zip = await JSZip.loadAsync(result.bytes);
  assert.ok(Object.keys(zip.files).length > 0, `${name} ZIP has no entries`);
  return { result, zip };
}

async function assertOfficeZip(name, documents, fields = {}) {
  const { result, zip } = await assertZip(name, documents, fields);
  assert.ok(result.filename || result.type, `${name} output metadata`);
  return { result, zip };
}

async function assertExactPowerPoint(name, pdfBytes, pageSizes, canvasSize) {
  const { result, zip } = await assertOfficeZip(
    "pdf-to-powerpoint",
    [pdfDocument(pdfBytes)],
    {
      mode: "exact",
    }
  );
  const presentationXml = await zip.file("ppt/presentation.xml")?.async("string");
  assert.ok(presentationXml, `${name} presentation XML`);
  assert.equal(
    (presentationXml.match(/<p:sldId\b/g) ?? []).length,
    pageSizes.length,
    `${name} slide count`
  );
  const size = presentationXml.match(/<p:sldSz cx="(\d+)" cy="(\d+)"\/>/);
  assert.ok(size, `${name} presentation dimensions`);
  assert.deepEqual(
    [Number(size[1]), Number(size[2])],
    [Math.round(canvasSize[0] * 12700), Math.round(canvasSize[1] * 12700)],
    `${name} shared canvas dimensions`
  );

  for (const [index, [pageWidth, pageHeight]] of pageSizes.entries()) {
    const slideNumber = index + 1;
    const slideXml = await zip.file(`ppt/slides/slide${slideNumber}.xml`)?.async("string");
    const relationships = await zip
      .file(`ppt/slides/_rels/slide${slideNumber}.xml.rels`)
      ?.async("string");
    assert.ok(slideXml?.includes("<p:pic>"), `${name} slide ${slideNumber} page image`);
    const target = relationships?.match(/Target="\.\.\/media\/([^"]+\.png)"/)?.[1];
    assert.ok(target, `${name} slide ${slideNumber} image relationship`);
    const imageBytes = await zip.file(`ppt/media/${target}`)?.async("nodebuffer");
    assert.ok(imageBytes?.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])));
    const imageMetadata = await sharp(imageBytes).metadata();
    assert.ok(
      Math.abs(imageMetadata.width / imageMetadata.height - pageWidth / pageHeight) < 0.002,
      `${name} slide ${slideNumber} rendered page aspect ratio`
    );

    const transform = slideXml.match(
      /<p:pic>[\s\S]*?<p:spPr>\s*<a:xfrm>\s*<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/
    );
    assert.ok(transform, `${name} slide ${slideNumber} image transform`);
    assert.deepEqual(
      [Number(transform[3]), Number(transform[4])],
      [Math.round(pageWidth * 12700), Math.round(pageHeight * 12700)],
      `${name} slide ${slideNumber} page dimensions`
    );
    assert.deepEqual(
      [Number(transform[1]), Number(transform[2])],
      [
        Math.round(((canvasSize[0] - pageWidth) / 2) * 12700),
        Math.round(((canvasSize[1] - pageHeight) / 2) * 12700),
      ],
      `${name} slide ${slideNumber} page placement`
    );
  }
  return result;
}

async function assertEditablePowerPoint(pdfBytes, expectedPageImages) {
  const expectedSlides = expectedPageImages.length;
  const result = await runTool(
    "pdf-to-powerpoint",
    [pdfDocument(pdfBytes)],
    { mode: "editable" }
  );
  assert.match(result.type, /presentationml\.presentation/);
  assert.ok(result.warnings.includes("raster reference"), "editable conversion warnings");
  const zip = await JSZip.loadAsync(result.bytes, { checkCRC32: true });
  const presentationXml = await zip.file("ppt/presentation.xml")?.async("string");
  assert.ok(presentationXml, "editable PPTX presentation XML");
  assert.equal(
    (presentationXml.match(/<p:sldId\b/g) ?? []).length,
    expectedSlides,
    "editable PPTX slide count"
  );

  for (let slideNumber = 1; slideNumber <= expectedSlides; slideNumber += 1) {
    const slideXml = await zip.file(`ppt/slides/slide${slideNumber}.xml`)?.async("string");
    assert.ok(
      slideXml?.includes(`Mixed page ${slideNumber}`),
      `editable slide ${slideNumber} text content`
    );
    assert.ok(
      (slideXml?.match(/<p:sp>/g) ?? []).length > 0,
      `editable slide ${slideNumber} should contain text or fallback shapes`
    );
    assert.ok(
      (slideXml?.match(/<p:pic>/g) ?? []).length >= 2,
      `editable slide ${slideNumber} should contain separately embedded images`
    );
    const pictures = slideXml.match(/<p:pic>[\s\S]*?<\/p:pic>/g) ?? [];
    const editablePictures = pictures.slice(-expectedPageImages[slideNumber - 1].length);
    for (const [imageIndex, expected] of expectedPageImages[slideNumber - 1].entries()) {
      const transform = editablePictures[imageIndex].match(
        /<p:spPr>\s*<a:xfrm>\s*<a:off x="(\d+)" y="(\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>/
      );
      assert.ok(transform, `editable slide ${slideNumber} image ${imageIndex + 1} placement`);
      assert.deepEqual(
        transform.slice(1).map((value) => Number(value) / 12700),
        [expected.x, expected.y, expected.w, expected.h],
        `editable slide ${slideNumber} image ${imageIndex + 1} geometry`
      );
    }
  }
  return result;
}

async function assertSecureRedaction(result, terms, expectedPages, samplePoint) {
  assert.match(result.type, /application\/pdf/);
  assert.ok(result.bytes.subarray(0, 5).equals(Buffer.from("%PDF-")));
  const parsed = await PDFDocument.load(result.bytes);
  assert.equal(parsed.getPageCount(), expectedPages, "redacted PDF page count");

  const rawPdf = result.bytes.toString("latin1");
  for (const term of terms) {
    assert.ok(
      !rawPdf.toLocaleLowerCase().includes(term.toLocaleLowerCase()),
      `redacted term ${term} must not appear in PDF objects`
    );
  }
  assert.doesNotMatch(
    rawPdf,
    /\/(EmbeddedFiles|Filespec|JavaScript|OpenAction|Metadata|AcroForm)\b/,
    "redacted PDF has no embedded or active document content"
  );

  const task = pdfjs.getDocument({
    data: new Uint8Array(result.bytes),
    useSystemFonts: true,
    isEvalSupported: false,
  });
  try {
    const document = await task.promise;
    const attachments = await document.getAttachments();
    assert.ok(!attachments || Object.keys(attachments).length === 0);
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const text = await page.getTextContent();
      assert.equal(
        text.items.filter((item) => typeof item.str === "string" && item.str.trim()).length,
        0,
        `redacted PDF page ${pageNumber} has no extractable text`
      );
      if (pageNumber === samplePoint.page) {
        const viewport = page.getViewport({ scale: 1 });
        const rendered = canvas.createCanvas(
          Math.ceil(viewport.width),
          Math.ceil(viewport.height)
        );
        const context = rendered.getContext("2d");
        await page.render({ canvasContext: context, viewport }).promise;
        const pixel = context
          .getImageData(samplePoint.x, samplePoint.y, 1, 1)
          .data;
        assert.ok(
          pixel[0] <= 4 && pixel[1] <= 4 && pixel[2] <= 4,
          "redacted region is permanently black in rendered output"
        );
      }
    }
  } finally {
    await task.destroy();
  }
}

async function assertInvalidPdf(name, fields = {}) {
  const body = new FormData();
  body.append("files", new Blob(["not a PDF"], { type: "application/pdf" }), "invalid.pdf");
  for (const [key, value] of Object.entries(fields)) body.append(key, String(value));
  const response = await fetch(`${api}/api/tools/${name}`, { method: "POST", body });
  assert.equal(response.status, 400, `${name} invalid PDF status`);
  const payload = await response.json();
  assert.ok(payload.error, `${name} invalid PDF error`);
}

const twoPages = await makePdf(2);
const threePages = await makePdf(3);

await assertToolRouteContracts();

// Existing PDF organization and edit operations.
await assertPdf("merge", [pdfDocument(twoPages), pdfDocument(threePages)], 5);
await assertPdf("rotate", [pdfDocument(twoPages)], 2, { angle: "90", pages: "1" });
await assertPdf("delete-pages", [pdfDocument(twoPages)], 1, { pages: "2" });
await assertPdf("extract-pages", [pdfDocument(twoPages)], 1, { pages: "2" });
await assertPdf("watermark", [pdfDocument(twoPages)], 2, { text: "PRIVATE" });
await assertPdf("page-numbers", [pdfDocument(twoPages)], 2);
await assertPdf("repair", [pdfDocument(twoPages)], 2);
await assertOrganizedPdf(twoPages, [2, 1]);
await assertOrganizedPdf(threePages, [3, 1], [90, 0, 0]);
await assertStreamError(
  "organize",
  [pdfDocument(threePages)],
  { pages: "3,3" },
  "unique page numbers"
);
const streamedOrganizer = await runStreamTool(
  "organize",
  [pdfDocument(threePages)],
  { pages: "3,1", rotations: "90,0,0" }
);
assert.match(streamedOrganizer.type, /application\/pdf/);
assert.ok(
  streamedOrganizer.events.some((event) =>
    event.message?.includes("Organized page 2 of 2")
  ),
  "stream reports completed organizer pages"
);
const streamedOrganizerPdf = await PDFDocument.load(streamedOrganizer.bytes);
assert.equal(streamedOrganizerPdf.getPageCount(), 2);
assert.equal(streamedOrganizerPdf.getPage(1).getRotation().angle, 90);
await assertStreamCancellation(await makePdf(100));
await assertPdf("edit", [pdfDocument(twoPages)], 2, { text: "Edited by PaperPilot", page: "1" });
await assertPdf("sign", [pdfDocument(twoPages)], 2, { text: "Signed: PaperPilot", page: "1" });

const split = await assertZip("split", [pdfDocument(twoPages)], { pages: "1-2" });
assert.equal(Object.keys(split.zip.files).filter((name) => name.endsWith(".pdf")).length, 2);

// Image to PDF and PDF to image/text conversions.
const imageBytes = await sharp({
  create: { width: 40, height: 30, channels: 3, background: { r: 255, g: 0, b: 0 } },
}).png().toBuffer();
await assertPdf(
  "jpg-to-pdf",
  [{ bytes: imageBytes, filename: "fixture.png", type: "image/png" }],
  1
);

const jpgZip = await assertZip("pdf-to-jpg", [pdfDocument(twoPages)]);
const jpgNames = Object.keys(jpgZip.zip.files).filter((name) => name.endsWith(".jpg"));
assert.equal(jpgNames.length, 2);
for (const name of jpgNames) {
  const bytes = await jpgZip.zip.file(name).async("nodebuffer");
  assert.equal(bytes.subarray(0, 3).toString("hex"), "ffd8ff");
}

const textResult = await runTool("pdf-to-text", [pdfDocument(twoPages)]);
assert.match(textResult.type, /text\/plain/);
assert.ok(textResult.bytes.length > 30);
assert.match(textResult.bytes.toString("utf8"), /Page 1/);

// Compression and Office/PowerPoint/Word/Excel conversions.
await assertPdf("compress", [pdfDocument(twoPages)], 2);

const wordBuffer = await Packer.toBuffer(
  new Document({
    sections: [{
      children: [
        new Paragraph({ children: [new TextRun("PaperPilot Word fixture")] }),
      ],
    }],
  })
);
await assertPdf("word-to-pdf", [{
  bytes: wordBuffer,
  filename: "fixture.docx",
  type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}], 1);
const concurrentWordConversions = await Promise.all(
  Array.from({ length: 2 }, async (_, index) => {
    const body = new FormData();
    body.append(
      "files",
      new Blob([wordBuffer], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
      `concurrent-fixture-${index + 1}.docx`
    );
    return fetch(`${api}/api/tools/word-to-pdf`, { method: "POST", body });
  })
);
for (const [index, response] of concurrentWordConversions.entries()) {
  assert.equal(response.status, 200, `concurrent Office conversion ${index + 1} status`);
  const converted = Buffer.from(await response.arrayBuffer());
  assert.ok(converted.subarray(0, 5).equals(Buffer.from("%PDF-")));
  assert.equal((await PDFDocument.load(converted)).getPageCount(), 1);
}
const multipleOfficeBody = new FormData();
for (let index = 0; index < 2; index += 1) {
  multipleOfficeBody.append(
    "files",
    new Blob([wordBuffer], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    }),
    `fixture-${index + 1}.docx`
  );
}
const multipleOfficeResponse = await fetch(`${api}/api/tools/word-to-pdf`, {
  method: "POST",
  body: multipleOfficeBody,
});
assert.equal(multipleOfficeResponse.status, 400, "multiple Office documents are rejected");
assert.match((await multipleOfficeResponse.json()).error, /exactly one/i);

const workbook = XLSX.utils.book_new();
const worksheet = XLSX.utils.aoa_to_sheet([
  ["Document", "Status"],
  ["PaperPilot fixture", "Ready"],
]);
XLSX.utils.book_append_sheet(workbook, worksheet, "Fixture");
const xlsxBytes = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
const parsedNormalWorkbook = XLSX.read(xlsxBytes, { type: "buffer" });
assert.deepEqual(parsedNormalWorkbook.SheetNames, ["Fixture"]);
assert.equal(
  parsedNormalWorkbook.Sheets.Fixture.A2?.v,
  "PaperPilot fixture",
  "normal XLSX fixture data"
);
await assertPdf("excel-to-pdf", [{
  bytes: xlsxBytes,
  filename: "fixture.xlsx",
  type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}], 1);

const multipleWorkbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(
  multipleWorkbook,
  XLSX.utils.aoa_to_sheet([["Worksheet", "Value"], ["One", 1]]),
  "First"
);
XLSX.utils.book_append_sheet(
  multipleWorkbook,
  XLSX.utils.aoa_to_sheet([["Worksheet", "Value"], ["Two", 2]]),
  "Second"
);
const multipleXlsxBytes = XLSX.write(multipleWorkbook, {
  type: "buffer",
  bookType: "xlsx",
});
await assertPdf("excel-to-pdf", [{
  bytes: multipleXlsxBytes,
  filename: "multiple-worksheets.xlsx",
  type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}], 2);

const emptyWorkbook = XLSX.utils.book_new();
const emptyWorksheet = XLSX.utils.aoa_to_sheet([]);
emptyWorksheet["!ref"] = "A1";
XLSX.utils.book_append_sheet(emptyWorkbook, emptyWorksheet, "Empty");
const emptyXlsxBytes = XLSX.write(emptyWorkbook, {
  type: "buffer",
  bookType: "xlsx",
});
await assertPdf("excel-to-pdf", [{
  bytes: emptyXlsxBytes,
  filename: "empty-worksheet.xlsx",
  type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}], 1);

const largeRows = [["Row", "Column A", "Column B"]];
for (let row = 1; row <= 5000; row += 1) {
  largeRows.push([row, `A${row}`, `B${row}`]);
}
const largeWorkbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(
  largeWorkbook,
  XLSX.utils.aoa_to_sheet(largeRows),
  "Large"
);
const largeXlsxBytes = XLSX.write(largeWorkbook, {
  type: "buffer",
  bookType: "xlsx",
});
assert.ok(largeXlsxBytes.length > 20_000, "large XLSX fixture must contain real output");
await assertPdfMinimumPages("excel-to-pdf", [{
  bytes: largeXlsxBytes,
  filename: "large-worksheet.xlsx",
  type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}], 1);

const malformedXlsxBody = new FormData();
malformedXlsxBody.append(
  "files",
  new Blob(["not an XLSX workbook"], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }),
  "malformed.xlsx"
);
const malformedXlsxResponse = await fetch(`${api}/api/tools/excel-to-pdf`, {
  method: "POST",
  body: malformedXlsxBody,
});
assert.equal(malformedXlsxResponse.status, 400, "malformed XLSX status");
const malformedPayload = await malformedXlsxResponse.json();
assert.ok(malformedPayload.error, "malformed XLSX error");

const pptx = new PptxGenJS();
pptx.addSlide().addText("PaperPilot PowerPoint fixture");
const pptxBytes = await pptx.write({ outputType: "nodebuffer" });
await assertPdf("powerpoint-to-pdf", [{
  bytes: pptxBytes,
  filename: "fixture.pptx",
  type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
}], 1);

await assertOfficeZip("pdf-to-word", [pdfDocument(twoPages)]);
const pdfToExcel = await assertOfficeZip("pdf-to-excel", [pdfDocument(twoPages)]);
const extractedWorkbook = XLSX.read(pdfToExcel.result.bytes, { type: "buffer" });
assert.ok(extractedWorkbook.SheetNames.length > 0, "PDF to Excel has no worksheet");
const singlePagePdf = await PDFDocument.create();
singlePagePdf.addPage([360, 504]).drawText("Single-page Exact Mode fixture", {
  x: 30,
  y: 440,
  size: 18,
  font: await singlePagePdf.embedFont(StandardFonts.Helvetica),
});
const singlePagePowerPoint = await assertExactPowerPoint(
  "pdf-to-powerpoint single page",
  Buffer.from(await singlePagePdf.save()),
  [[360, 504]],
  [360, 504]
);
const legacyDefaultPowerPoint = await runTool("pdf-to-powerpoint", [
  pdfDocument(Buffer.from(await singlePagePdf.save())),
]);
const legacyDefaultZip = await JSZip.loadAsync(legacyDefaultPowerPoint.bytes, {
  checkCRC32: true,
});
const legacyDefaultXml = await legacyDefaultZip.file("ppt/presentation.xml")?.async("string");
assert.equal(
  (legacyDefaultXml?.match(/<p:sldId\b/g) ?? []).length,
  1,
  "PDF-to-PowerPoint without a mode remains compatible"
);
await assertPdf(
  "powerpoint-to-pdf",
  [{
    bytes: singlePagePowerPoint.bytes,
    filename: "single-page-exact.pptx",
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  }],
  1
);

const mixedPagePdf = await PDFDocument.create();
const redImage = await mixedPagePdf.embedPng(imageBytes);
const blueImageBytes = await sharp({
  create: { width: 24, height: 18, channels: 3, background: { r: 0, g: 64, b: 255 } },
}).png().toBuffer();
const blueImage = await mixedPagePdf.embedPng(blueImageBytes);
const mixedPageSizes = [[612, 792], [792, 612], [450, 600]];
for (const [index, dimensions] of mixedPageSizes.entries()) {
  const page = mixedPagePdf.addPage(dimensions);
  page.drawText(`Mixed page ${index + 1}`, {
    x: 30,
    y: dimensions[1] - 50,
    size: 18,
    font: await mixedPagePdf.embedFont(StandardFonts.Helvetica),
  });
  if (index === 0) {
    page.drawRectangle({
      x: 220,
      y: 180,
      width: 140,
      height: 90,
      color: rgb(0.9, 0.9, 0.75),
      borderColor: rgb(0.2, 0.2, 0.2),
      borderWidth: 2,
    });
  }
  page.drawImage(redImage, { x: 36, y: 60, width: 120, height: 90 });
  page.drawImage(blueImage, { x: dimensions[0] - 150, y: 60, width: 96, height: 72 });
}
const mixedCanvas = [
  Math.max(...mixedPageSizes.map(([width]) => width)),
  Math.max(...mixedPageSizes.map(([, height]) => height)),
];
const mixedPowerPoint = await assertExactPowerPoint(
  "pdf-to-powerpoint mixed pages and multiple images",
  Buffer.from(await mixedPagePdf.save()),
  mixedPageSizes,
  mixedCanvas
);
await assertPdf(
  "powerpoint-to-pdf",
  [{
    bytes: mixedPowerPoint.bytes,
    filename: "mixed-pages-exact.pptx",
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  }],
  mixedPageSizes.length
);
const editablePowerPoint = await assertEditablePowerPoint(
  Buffer.from(await mixedPagePdf.save()),
  mixedPageSizes.map(([width, height]) => {
    const offsetX = (mixedCanvas[0] - width) / 2;
    const offsetY = (mixedCanvas[1] - height) / 2;
    return [
      { x: offsetX + 36, y: offsetY + height - 60 - 90, w: 120, h: 90 },
      {
        x: offsetX + width - 150,
        y: offsetY + height - 60 - 72,
        w: 96,
        h: 72,
      },
    ];
  })
);
const unsupportedModeForm = new FormData();
unsupportedModeForm.append(
  "files",
  new Blob([Buffer.from(await mixedPagePdf.save())], { type: "application/pdf" }),
  "unsupported-mode.pdf"
);
unsupportedModeForm.append("mode", "unknown");
const unsupportedModeResponse = await fetch(`${api}/api/tools/pdf-to-powerpoint`, {
  method: "POST",
  body: unsupportedModeForm,
});
assert.equal(unsupportedModeResponse.status, 400, "unsupported PowerPoint mode status");
assert.ok((await unsupportedModeResponse.json()).error, "unsupported mode error");
await assertPdf(
  "powerpoint-to-pdf",
  [{
    bytes: editablePowerPoint.bytes,
    filename: "editable-pages.pptx",
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  }],
  mixedPageSizes.length
);

const textRedactionSource = await PDFDocument.create();
textRedactionSource.setTitle("RedactionMetadataSecret");
const textRedactionPage = textRedactionSource.addPage([612, 792]);
const redactionFont = await textRedactionSource.embedFont(StandardFonts.Helvetica);
textRedactionPage.drawText("SensitiveTextToken", {
  x: 120,
  y: 500,
  size: 24,
  font: redactionFont,
});
textRedactionPage.drawText("Visible text remains a raster page image.", {
  x: 60,
  y: 100,
  size: 14,
  font: redactionFont,
});
await textRedactionSource.attach(Buffer.from("EmbeddedSecretPayload"), "secret.txt", {
  mimeType: "text/plain",
});
const textRedaction = await runTool(
  "redact",
  [pdfDocument(Buffer.from(await textRedactionSource.save()))],
  { redactionMode: "text", terms: "SensitiveTextToken" }
);
await assertSecureRedaction(
  textRedaction,
  ["SensitiveTextToken", "RedactionMetadataSecret", "EmbeddedSecretPayload"],
  1,
  { page: 1, x: 150, y: 280 }
);

const areaRedactionSource = await PDFDocument.create();
const areaRedactionPage = areaRedactionSource.addPage([612, 792]);
const areaFont = await areaRedactionSource.embedFont(StandardFonts.Helvetica);
areaRedactionPage.drawText("AreaSecretToken", {
  x: 150,
  y: 400,
  size: 24,
  font: areaFont,
});
const areaRedaction = await runTool(
  "redact",
  [pdfDocument(Buffer.from(await areaRedactionSource.save()))],
  { redactionMode: "area", areas: "1,145,350,240,70" }
);
await assertSecureRedaction(
  areaRedaction,
  ["AreaSecretToken"],
  1,
  { page: 1, x: 200, y: 400 }
);

for (const fields of [
  { redactionMode: "text", terms: "DefinitelyMissingSecret" },
  { redactionMode: "area", areas: "1,700,700,80,80" },
]) {
  const body = new FormData();
  body.append(
    "files",
    new Blob([Buffer.from(await textRedactionSource.save())], {
      type: "application/pdf",
    }),
    "failure-case.pdf"
  );
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  const response = await fetch(`${api}/api/tools/redact`, { method: "POST", body });
  assert.equal(response.status, 400, "redaction failure status");
  assert.ok((await response.json()).error, "redaction failure message");
}

// Searchable OCR output is a real PDF.
await assertPdf("ocr", [pdfDocument(twoPages)], 2);

// Password protection and authorized unlock.
const protectedResult = await runTool(
  "protect",
  [pdfDocument(twoPages)],
  { password: "PaperPilot123" }
);
assert.match(protectedResult.type, /application\/pdf/);
assert.ok(protectedResult.bytes.subarray(0, 5).equals(Buffer.from("%PDF-")));
assert.ok(protectedResult.bytes.includes(Buffer.from("/Encrypt")));

await assertPdf(
  "unlock",
  [{ ...pdfDocument(protectedResult.bytes), filename: "protected.pdf" }],
  2,
  { password: "PaperPilot123" }
);

await assertInvalidPdf("repair");
await assertInvalidPdf("rotate", { angle: "45" });
await assertInvalidPdf("jpg-to-pdf");

console.log(
  "PDF tool smoke tests passed: organization, editing, conversions, compression, OCR, protection, unlock, and invalid-input validation."
);
