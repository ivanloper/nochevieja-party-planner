/** La dirección web que hay en un texto pegado desde el móvil, o null si no hay ninguna. */
export function webUrl(text: string): string | null {
  const t = text.trim(),
    found = t.match(/https?:\/\/\S+/i)?.[0] ?? (/^[^\s:/]+\.[a-z]{2,}(\/\S*)?$/i.test(t) ? 'https://' + t : null)
  if (!found || found.length > 500) return null
  try {
    return new URL(found).hostname.includes('.') ? found : null
  } catch {
    return null
  }
}
