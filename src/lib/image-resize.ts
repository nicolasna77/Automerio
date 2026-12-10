// Réduction d'une image dans le navigateur, avant tout envoi : la photo de
// profil et l'avatar d'organisation ne partent jamais en pleine taille.
// Messages d'erreur internes : l'appelant affiche son propre message.

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("invalid-image"));
    };
    img.src = url;
  });
}

function drawOnCanvas(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas-unavailable");
  draw(ctx);
  return canvas;
}

// Côté le plus long ramené à `dimension`, proportions gardées (photo de profil).
export async function resizeImageToDataUrl(file: File, dimension: number): Promise<string> {
  const img = await loadImage(file);
  const scale = Math.min(1, dimension / Math.max(img.width, img.height));
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);
  return drawOnCanvas(width, height, (ctx) => ctx.drawImage(img, 0, 0, width, height)).toDataURL("image/jpeg", 0.85);
}

// Carré centré de `dimension` px (avatar) : le centre de l'image est gardé,
// les bords qui dépassent sont coupés. WebP, ou PNG si le navigateur ne sait
// pas l'encoder (le serveur accepte les deux).
export async function squareImageBlob(file: File, dimension: number): Promise<Blob> {
  const img = await loadImage(file);
  const side = Math.min(img.width, img.height);
  const size = Math.min(dimension, side);
  const canvas = drawOnCanvas(size, size, (ctx) =>
    ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size)
  );
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode-failed"))), "image/webp", 0.85);
  });
}
