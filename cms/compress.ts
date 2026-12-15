import { Bytes } from "firebase/firestore";
const max = 500000;
function validHeader(bytes: Uint8Array, mime: string) {
  const tag = (start: number, size: number) =>
    String.fromCharCode(...bytes.subarray(start, start + size));
  if (mime === "image/jpeg")
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (mime === "image/png")
    return (
      bytes[0] === 137 &&
      tag(1, 3) === "PNG" &&
      !tag(0, Math.min(512, bytes.length)).includes("acTL")
    );
  if (mime === "image/webp")
    return (
      tag(0, 4) === "RIFF" &&
      tag(8, 4) === "WEBP" &&
      !(tag(12, 4) === "VP8X" && bytes[20] & 2)
    );
  return false;
}
export async function compress(file: File) {
  if (
    !file.size ||
    file.size > 8388608 ||
    !validHeader(
      new Uint8Array(await file.slice(0, 512).arrayBuffer()),
      file.type,
    )
  )
    throw Error("Choose a still JPEG, PNG or WebP up to 8 MiB.");
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  try {
    const { width, height } = bitmap;
    if (Math.min(width, height) < 100 || width * height > 24000000)
      throw Error("Use at least 100 px per side and at most 24 megapixels.");
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, 1600 / Math.max(width, height));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("This browser does not support image compression.");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.72, 0.62, 0.5]) {
      const blob = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, "image/webp", quality),
      );
      if (!blob || blob.type !== "image/webp")
        throw Error("Use a browser with WebP encoding support.");
      if (blob.size <= max)
        return Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer()));
    }
    throw Error(
      "Compressed image exceeds 500 KB. Reduce its dimensions and retry.",
    );
  } finally {
    bitmap.close();
  }
}
