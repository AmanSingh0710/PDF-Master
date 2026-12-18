import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import JSZip from "jszip";
import { imageSize } from "image-size";
import PptxGenJS from "pptxgenjs";
import sharp from "sharp";

async function createImage(format) {
  const image = sharp({
    create: {
      width: 31,
      height: 23,
      channels: 3,
      background: { r: 32, g: 96, b: 160 },
    },
  });
  return format === "png" ? image.png().toBuffer() : image.jpeg().toBuffer();
}

const png = await createImage("png");
const jpeg = await createImage("jpeg");
const presentation = new PptxGenJS();
presentation.addSlide().addText("PptxGenJS text compatibility");
presentation.addSlide().addImage({
  data: `data:image/png;base64,${png.toString("base64")}`,
  x: 1,
  y: 1,
  w: 2,
  h: 2,
});
presentation.addSlide().addImage({
  data: `data:image/jpeg;base64,${jpeg.toString("base64")}`,
  x: 1,
  y: 1,
  w: 2,
  h: 2,
});

const pptxBytes = Buffer.from(await presentation.write({ outputType: "nodebuffer" }));
const pptx = await JSZip.loadAsync(pptxBytes, { checkCRC32: true });
const presentationXml = await pptx.file("ppt/presentation.xml")?.async("string");
assert.ok(presentationXml, "PPTX presentation XML is missing");
assert.equal((presentationXml.match(/<p:sldId\b/g) ?? []).length, 3, "PPTX slide count");

for (const slideNumber of [2, 3]) {
  const slideXml = await pptx.file(`ppt/slides/slide${slideNumber}.xml`)?.async("string");
  const relationships = await pptx
    .file(`ppt/slides/_rels/slide${slideNumber}.xml.rels`)
    ?.async("string");
  assert.ok(slideXml?.includes("<a:blip"), `slide ${slideNumber} image element`);
  const target = relationships?.match(/Target="\.\.\/media\/([^"]+)"/)?.[1];
  assert.ok(target, `slide ${slideNumber} image relationship`);
  assert.ok(pptx.file(`ppt/media/${target}`), `slide ${slideNumber} media asset`);
}

const mediaFiles = Object.keys(pptx.files).filter(
  (name) => name.startsWith("ppt/media/") && !pptx.files[name].dir
);
assert.equal(mediaFiles.length, 2, "PPTX should contain PNG and JPEG media");
assert.ok(mediaFiles.some((name) => name.endsWith(".png")), "PPTX PNG media");
assert.ok(
  mediaFiles.some((name) => /\.(jpe?g)$/i.test(name)),
  "PPTX JPEG media"
);

for (const [name, bytes, expectedType] of [
  ["PNG", png, "png"],
  ["JPEG", jpeg, "jpg"],
]) {
  const dimensions = imageSize(bytes);
  assert.equal(dimensions.type, expectedType, `${name} type`);
  assert.equal(dimensions.width, 31, `${name} width`);
  assert.equal(dimensions.height, 23, `${name} height`);
}

function runMalformedParserCase(name, bytes, expectedError) {
  const script = `
    const { imageSize } = require("image-size");
    try {
      imageSize(Buffer.from(process.argv[1], "hex"));
      process.stdout.write("returned");
    } catch (error) {
      process.stdout.write(\`\${error.name}:\${error.message}\`);
    }
  `;
  const result = spawnSync(
    process.execPath,
    ["--input-type=commonjs", "-e", script, bytes.toString("hex")],
    { encoding: "utf8", timeout: 3000 }
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, `${name} parser subprocess exit`);
  assert.match(result.stdout, expectedError, `${name} malformed input handling`);
}

const malformedJxl = Buffer.alloc(32);
malformedJxl.writeUInt32BE(8, 0);
malformedJxl.write("JXL ", 4);
malformedJxl.writeUInt32BE(16, 8);
malformedJxl.write("ftyp", 12);
malformedJxl.write("jxl ", 16);
malformedJxl.writeUInt32BE(0, 24);
malformedJxl.write("jxlc", 28);
runMalformedParserCase("JXL", malformedJxl, /TypeError:Invalid JXL/);

const malformedHeif = Buffer.alloc(24);
malformedHeif.writeUInt32BE(16, 0);
malformedHeif.write("ftyp", 4);
malformedHeif.write("heic", 8);
malformedHeif.writeUInt32BE(0, 16);
malformedHeif.write("meta", 20);
runMalformedParserCase("HEIF", malformedHeif, /TypeError:Invalid HEIF/);

const malformedIcns = Buffer.alloc(16);
malformedIcns.write("icns", 0);
malformedIcns.writeUInt32BE(16, 4);
malformedIcns.write("icp4", 8);
malformedIcns.writeUInt32BE(0, 12);
runMalformedParserCase("ICNS", malformedIcns, /TypeError:Invalid ICNS/);

console.log("PptxGenJS/image-size compatibility checks passed.");
