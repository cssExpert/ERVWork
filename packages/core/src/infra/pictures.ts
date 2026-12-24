import sharp from "sharp";

/** Large enough to read a screenshot inside a description, on a sharp screen too. */
export interface Picture { type: string; width: number; height: number; preview: Buffer }

/** The kinds browsers show without running anything. SVG can hold scripts, so it counts as an ordinary file. */
function kindOf(body: Buffer): string | null {
  const ascii = (from: number, to: number) => body.toString("latin1", from, to);
  if (body.length < 16) return null;
  if (body.readUInt32BE(0) === 0x89504e47) return "image/png";
  if (body.readUIntBE(0, 3) === 0xffd8ff) return "image/jpeg";
  if (ascii(0, 4) === "GIF8") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(4, 12) === "ftypavif") return "image/avif";
  return null;
}

/** Decides from the contents, never from the name. Null if it is not a picture that can be decoded. */
export async function readPicture(body: Buffer): Promise<Picture | null> {
  const type = kindOf(body);
  if (!type) return null;
  try {
    const image = sharp(body, { limitInputPixels: 60_000_000 });
    const { autoOrient } = await image.metadata();
    const preview = await image.rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    return { type, width: autoOrient.width, height: autoOrient.height, preview };
  } catch {
    return null;
  }
}
