import { describe, expect, it } from "vitest";
import { checkLogoBytes, isStoredLogo, LOGO_MAX_BYTES } from "./organization-logo";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

describe("checkLogoBytes", () => {
  it("reconnaît PNG, JPEG et WebP par leurs premiers octets", () => {
    expect(checkLogoBytes(png)).toEqual({ ok: true, type: "image/png" });
    expect(checkLogoBytes(jpeg)).toEqual({ ok: true, type: "image/jpeg" });
    expect(checkLogoBytes(webp)).toEqual({ ok: true, type: "image/webp" });
  });

  it("refuse un fichier vide ou qui n'est pas une image acceptée", () => {
    expect(checkLogoBytes(new Uint8Array())).toEqual({ ok: false, reason: "invalid" });
    expect(checkLogoBytes(new TextEncoder().encode("<svg onload=alert(1)>"))).toEqual({ ok: false, reason: "invalid" });
    expect(checkLogoBytes(new TextEncoder().encode("GIF89a"))).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuse une image trop lourde", () => {
    const big = new Uint8Array(LOGO_MAX_BYTES + 1);
    big.set(png);
    expect(checkLogoBytes(big)).toEqual({ ok: false, reason: "tooLarge" });
  });
});

describe("isStoredLogo", () => {
  it("ne vise que les images de notre magasin Vercel Blob", () => {
    expect(isStoredLogo("https://abc.public.blob.vercel-storage.com/organizations/x/avatar-1.webp")).toBe(true);
    expect(isStoredLogo("http://abc.public.blob.vercel-storage.com/a.webp")).toBe(false);
    expect(isStoredLogo("https://exemple.fr/logo.png")).toBe(false);
    expect(isStoredLogo("https://public.blob.vercel-storage.com.exemple.fr/a.png")).toBe(false);
    expect(isStoredLogo(null)).toBe(false);
    expect(isStoredLogo("pas une adresse")).toBe(false);
  });
});
