// Poke KBT · src/lib/image-client.ts
// Recorta la foto en cuadrado y la comprime EN EL NAVEGADOR antes de subirla.
const SMALL = { size: 128, maxBytes: 9 * 1024 };
const LARGE = { size: 512, maxBytes: 90 * 1024 };

const bytesOf = (dataUrl: string) => Math.floor(((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4);

async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function encode(img: HTMLImageElement, size: number, maxBytes: number): string {
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - side) / 2;
  const sy = (img.naturalHeight - side) / 2;
  let target = Math.min(size, side);
  for (let attempt = 0; attempt < 4; attempt++) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = target;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
    for (const type of ["image/webp", "image/jpeg"]) {
      for (let q = 0.85; q >= 0.4; q -= 0.15) {
        const url = canvas.toDataURL(type, q);
        if (url.startsWith(`data:${type}`) && bytesOf(url) <= maxBytes) return url;
      }
    }
    target = Math.round(target * 0.75); // si aún pesa mucho, más pequeña
  }
  throw new Error("No se pudo comprimir la imagen. Prueba con otra.");
}

export async function prepareAvatar(file: File): Promise<{ small: string; large: string }> {
  if (!/^image\//.test(file.type)) throw new Error("Elige un archivo de imagen.");
  if (file.size > 15 * 1024 * 1024) throw new Error("La imagen pesa demasiado (máximo 15 MB).");
  const img = await loadImage(file);
  return { small: encode(img, SMALL.size, SMALL.maxBytes), large: encode(img, LARGE.size, LARGE.maxBytes) };
}
