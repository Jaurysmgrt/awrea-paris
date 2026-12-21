/**
 * Dépôt d'une photo depuis l'Atelier, envoyée à /api/media qui la prépare (portrait 2:3, grande taille
 * nette et copie légère : `lib/commerce/photos-pieces.ts`) et renvoie son identifiant. Partagé par la
 * nouvelle pièce et les photos d'une pièce.
 *
 * Qualité d'abord (21/12 : « dans une bonne qualité surtout ») : la photo d'origine part telle quelle
 * quand elle est assez légère ; sinon le navigateur en fait une copie de 3 000 px au plus, très peu
 * compressée, que le serveur finit de préparer. Avant, chaque photo était réduite à 1 600 px.
 */
const ORIGINE_MAX = 2_700_000; // octets : la photo encodée doit rester sous la limite d'envoi
const COTE_COPIE = 3000;

const lireBase64 = (blob: Blob) =>
  new Promise<string>((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] ?? "");
    r.onerror = () => ko(r.error);
    r.readAsDataURL(blob);
  });

async function preparer(file: File): Promise<{ data: string; mediaType: "image/jpeg" | "image/png" | "image/webp"; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  const type = file.type === "image/png" || file.type === "image/webp" ? file.type : file.type === "image/jpeg" ? "image/jpeg" : null;
  if (type && file.size <= ORIGINE_MAX && Math.max(width, height) <= 8000) {
    bitmap.close();
    return { data: await lireBase64(file), mediaType: type, width, height };
  }
  const k = Math.min(1, COTE_COPIE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * k);
  canvas.height = Math.round(height * k);
  const ctx = canvas.getContext("2d")!;
  // une photo transparente garde un fond blanc, comme au serveur (ce n’est pas une couleur du site)
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let data = "";
  for (const qualite of [0.93, 0.88, 0.82]) {
    data = canvas.toDataURL("image/jpeg", qualite).split(",")[1];
    if (data.length <= 3_700_000) break;
  }
  return { data, mediaType: "image/jpeg", width: canvas.width, height: canvas.height };
}

/** La photo déposée, ou null si elle n'a pas pu être lue ou envoyée. */
export async function deposerPhoto(urlMedia: string, file: File): Promise<{ id: string; url: string } | null> {
  try {
    const { data, mediaType, width, height } = await preparer(file);
    const res = await fetch(urlMedia, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: file.name.slice(0, 120), mediaType, data, width, height }) });
    const j = await res.json().catch(() => ({}));
    return res.ok && j.id ? { id: String(j.id), url: String(j.url) } : null;
  } catch {
    return null;
  }
}
