/** A stored enum value as readable text: "NOT_CHECKED" becomes "Not checked". */
export function enumLabel(value: string): string {
  const words = value.replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
