import { describe, expect, it } from "vitest";
import { LIST_MAX, readCallSearch, readListLimit } from "./list-limit";

describe("readListLimit", () => {
  it("garde la taille de base sans demande, ou pour une demande illisible ou plus petite", () => {
    for (const value of [null, "", "abc", "12.5", "-3", "10"]) {
      expect(readListLimit(value, 15)).toBe(15);
    }
  });

  it("agrandit la liste sans dépasser le maximum", () => {
    expect(readListLimit("65", 15)).toBe(65);
    expect(readListLimit("100000", 15)).toBe(LIST_MAX);
  });
});

describe("readCallSearch", () => {
  it("ignore une recherche vide", () => {
    expect(readCallSearch(null)).toBeNull();
    expect(readCallSearch("   ")).toBeNull();
  });

  it("ramène un numéro sous toute écriture aux chiffres du numéro enregistré", () => {
    for (const written of ["06 12 34 56 78", "+33 6 12 34 56 78", "0033612345678", "06.12.34.56.78"]) {
      expect(readCallSearch(written)?.digits).toBe("612345678");
    }
    expect(readCallSearch("5678")?.digits).toBe("5678");
  });

  it("cherche un nom sans chiffres, borne la longueur", () => {
    expect(readCallSearch(" Martin ")).toEqual({ text: "Martin", digits: null });
    expect(readCallSearch("x".repeat(300))?.text).toHaveLength(100);
  });
});
