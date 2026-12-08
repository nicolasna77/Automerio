// Historique des appels et des conversations (tableau de bord) : « Afficher
// plus » agrandit la liste par paliers, et l'actualisation automatique la
// recharge à la même taille. Partagé entre les routes et les écrans (pas de
// Prisma ici).

export const LIST_STEP = 50;
export const LIST_MAX = 500;

// Taille demandée par l'écran (?limit=) : jamais sous la taille de base,
// jamais au-dessus de LIST_MAX ; une valeur illisible vaut la taille de base.
export function readListLimit(value: string | null, base: number): number {
  const requested = Number(value);
  if (!Number.isInteger(requested) || requested <= base) return base;
  return Math.min(requested, LIST_MAX);
}

export const MAX_SEARCH_LENGTH = 100;

// Recherche d'un appel : le texte saisi, borné, et les chiffres d'un numéro
// écrit sous n'importe quelle forme (« 06 12 34 56 78 », « +33 6 12… »),
// ramenés à ce qui figure dans le numéro enregistré (+33612345678). Moins de
// trois chiffres : pas de recherche par numéro.
export function readCallSearch(value: string | null): { text: string; digits: string | null } | null {
  const text = (value ?? "").trim().slice(0, MAX_SEARCH_LENGTH);
  if (text === "") return null;
  let digits = text.replace(/\D/g, "");
  if (digits.startsWith("0033")) digits = digits.slice(4);
  else if (digits.startsWith("33") && digits.length > 9) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  return { text, digits: digits.length >= 3 ? digits : null };
}
