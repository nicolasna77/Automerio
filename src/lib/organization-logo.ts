import { del, put } from "@vercel/blob";

// Avatar d'une organisation, stocké sur Vercel Blob (magasin public) : le
// navigateur envoie une image déjà carrée et réduite (256 px) ; le serveur
// revérifie le format par ses premiers octets, sans se fier au type annoncé.

export const LOGO_MAX_BYTES = 512 * 1024;

const SIGNATURES: { type: LogoType; matches: (b: Uint8Array) => boolean }[] = [
  { type: "image/png", matches: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { type: "image/jpeg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    type: "image/webp",
    // « RIFF » … « WEBP »
    matches: (b) =>
      b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
      b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
];

export type LogoType = "image/png" | "image/jpeg" | "image/webp";

export type LogoCheck =
  | { ok: true; type: LogoType }
  | { ok: false; reason: "invalid" | "tooLarge" };

export function checkLogoBytes(bytes: Uint8Array): LogoCheck {
  if (bytes.byteLength === 0) return { ok: false, reason: "invalid" };
  if (bytes.byteLength > LOGO_MAX_BYTES) return { ok: false, reason: "tooLarge" };
  const match = SIGNATURES.find((signature) => signature.matches(bytes));
  return match ? { ok: true, type: match.type } : { ok: false, reason: "invalid" };
}

export function isLogoStorageConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

const EXTENSIONS: Record<LogoType, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export async function storeOrganizationLogo(
  organizationId: string,
  bytes: Uint8Array,
  type: LogoType
): Promise<string> {
  // Suffixe aléatoire : l'adresse change à chaque image, aucun cache ne sert
  // l'ancienne, et l'adresse ne se devine pas.
  const blob = await put(`organizations/${organizationId}/avatar.${EXTENSIONS[type]}`, Buffer.from(bytes), {
    access: "public",
    addRandomSuffix: true,
    contentType: type,
  });
  return blob.url;
}

// N'efface que ce qui vient de notre magasin : une ancienne valeur saisie
// ailleurs (better-auth accepte une adresse libre) n'est jamais visée.
export function isStoredLogo(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" && hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

// Effacement au mieux : une image orpheline ne doit jamais faire échouer
// l'action (retrait, remplacement, suppression de l'organisation).
export async function deleteStoredLogos(urls: (string | null | undefined)[]): Promise<void> {
  const stored = urls.filter(isStoredLogo);
  if (stored.length === 0 || !isLogoStorageConfigured()) return;
  try {
    await del(stored);
  } catch (err) {
    console.error("[organization-logo] effacement impossible", err);
  }
}
