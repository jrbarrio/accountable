/** Whether any of a row's texts contains what was typed, ignoring case. */
export function matches(texts: string[], query: string) {
  const wanted = query.trim().toLocaleLowerCase()
  return !wanted || texts.some((text) => text.toLocaleLowerCase().includes(wanted))
}

/** Numbers by size, text alphabetically ignoring case, with "Phase 2" before "Phase 10". */
export function compare(a: string | number, b: string | number) {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'en', { sensitivity: 'base', numeric: true })
}
