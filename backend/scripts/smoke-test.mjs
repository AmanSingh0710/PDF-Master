import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";

const api = process.env.API_URL ?? "http://127.0.0.1:4000";

async function makePdf(pageCount) {
  const document = await PDFDocument.create();
  for (let index = 0; index < pageCount; index++) document.addPage([612, 792]);
  return Buffer.from(await document.save());
}

async function runTool(name, documents, fields = {}) {
  const body = new FormData();
  for (const [index, document] of documents.entries()) {
    body.append("files", new Blob([document], { type: "application/pdf" }), `test-${index + 1}.pdf`);
  }
  for (const [key, value] of Object.entries(fields)) body.append(key, value);
  const response = await fetch(`${api}/api/tools/${name}`, { method: "POST", body });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(`${name} returned ${response.status}: ${message}`);
  }
  return { type: response.headers.get("content-type") ?? "", bytes: Buffer.from(await response.arrayBuffer()) };
}

async function expectPageCount(name, documents, expected, fields = {}) {
  const result = await runTool(name, documents, fields);
  assert.match(result.type, /application\/pdf/);
  const output = await PDFDocument.load(result.bytes);
  assert.equal(output.getPageCount(), expected, `${name} output page count`);
}

const twoPages = await makePdf(2);
const onePage = await makePdf(1);
await expectPageCount("merge", [twoPages, onePage], 3);
await expectPageCount("rotate", [twoPages], 2, { angle: "90", pages: "1" });
await expectPageCount("delete-pages", [twoPages], 1, { pages: "2" });
await expectPageCount("extract-pages", [twoPages], 1, { pages: "2" });
await expectPageCount("watermark", [twoPages], 2, { text: "PRIVATE" });
await expectPageCount("page-numbers", [twoPages], 2);
await expectPageCount("repair", [twoPages], 2);

const split = await runTool("split", [twoPages], { pages: "1-2" });
assert.match(split.type, /application\/zip/);
assert.equal(split.bytes.subarray(0, 2).toString("ascii"), "PK");

const imageBytes = await sharp({
  create: { width: 1, height: 1, channels: 3, background: { r: 255, g: 0, b: 0 } },
}).png().toBuffer();
const imageForm = new FormData();
imageForm.append("files", new Blob([imageBytes], { type: "image/png" }), "pixel.png");
const imageResponse = await fetch(`${api}/api/tools/jpg-to-pdf`, { method: "POST", body: imageForm });
assert.equal(imageResponse.status, 200, `jpg-to-pdf returned ${imageResponse.status}`);
assert.equal((await PDFDocument.load(Buffer.from(await imageResponse.arrayBuffer()))).getPageCount(), 1);

const invalidFileForm = new FormData();
invalidFileForm.append("files", new Blob(["not a PDF"], { type: "application/pdf" }), "invalid.pdf");
const invalidFileResponse = await fetch(`${api}/api/tools/repair`, { method: "POST", body: invalidFileForm });
assert.equal(invalidFileResponse.status, 400, "invalid PDF signature should be rejected");

const invalidOptions = new FormData();
invalidOptions.append("files", new Blob([twoPages], { type: "application/pdf" }), "pages.pdf");
invalidOptions.append("angle", "45");
const invalidOptionsResponse = await fetch(`${api}/api/tools/rotate`, { method: "POST", body: invalidOptions });
assert.equal(invalidOptionsResponse.status, 400, "unsupported rotation should be rejected");

const invalidImageForm = new FormData();
invalidImageForm.append("files", new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: "image/png" }), "invalid.png");
const invalidImageResponse = await fetch(`${api}/api/tools/jpg-to-pdf`, { method: "POST", body: invalidImageForm });
assert.equal(invalidImageResponse.status, 400, "invalid image content should be rejected");

console.log("PDF tool smoke tests passed: merge, split, rotate, delete, extract, watermark, page numbers, repair, and image-to-PDF.");
