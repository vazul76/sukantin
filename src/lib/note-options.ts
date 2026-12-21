export const FOOD_NOTE_OPTIONS = ["Pedas", "Tidak pedas", "Sambal dipisah"];

export const DRINK_NOTE_OPTIONS = ["es", "panas"];

export const SAUCE_NOTE_OPTIONS = ["Saus pedas", "Saus tomat", "Saus keju"];

export function getNoteOptions(categoryName?: string): string[] {
  const name = (categoryName || "").toLowerCase();
  if (name.includes("minuman")) return DRINK_NOTE_OPTIONS;
  if (name.includes("camilan")) return SAUCE_NOTE_OPTIONS;
  return FOOD_NOTE_OPTIONS;
}