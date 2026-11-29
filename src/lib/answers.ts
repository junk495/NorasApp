const ARTICLE_PREFIXES = ['der ', 'die ', 'das ']

/** Lowercase and transliterate German umlauts / ß so typing without them still matches. */
function foldGerman(value: string): string {
  return value
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
}

function stripArticle(value: string): string {
  for (const prefix of ARTICLE_PREFIXES) {
    if (value.startsWith(prefix)) return value.slice(prefix.length)
  }
  return value
}

/** Normalizes a typed or stored answer for a forgiving comparison. */
export function normalizeAnswer(value: string): string {
  let s = foldGerman(value)
  s = s.replace(/[()]/g, '')
  s = s.replace(/-/g, '')
  s = s.replace(/\s+/g, ' ').trim()
  s = s.replace(/[.,;:!?]+$/, '').trim()
  return stripArticle(s)
}

/**
 * Expands parenthetical groups into all variants where each group is either
 * kept or dropped. E.g. "(sich) fürchten (vor)" yields "sich fürchten vor",
 * "fürchten vor", "sich fürchten" and "fürchten".
 */
function expandParentheses(value: string): string[] {
  const groups = [...value.matchAll(/\(([^)]*)\)/g)]
  if (groups.length === 0) return [value]

  const variants: string[] = []
  const total = 2 ** groups.length
  for (let mask = 0; mask < total; mask++) {
    let out = ''
    let cursor = 0
    groups.forEach((match, i) => {
      const start = match.index ?? 0
      const end = start + match[0].length
      out += value.slice(cursor, start)
      if (mask & (1 << i)) out += match[1]
      cursor = end
    })
    out += value.slice(cursor)
    variants.push(out)
  }
  return variants
}

/**
 * Returns true when the typed answer matches the stored answer.
 * The stored answer may contain several alternatives separated by `,`, `;`, `/` or `|`,
 * parenthetical parts (`(...)`) are treated as optional, and a trailing "to"
 * (e.g. "was allowed to") is also accepted without it.
 */
export function answersMatch(typed: string, correct: string): boolean {
  const typedNorm = normalizeAnswer(typed)
  if (!typedNorm) return false

  const alternatives = correct
    .split(/[,;/|]/)
    .flatMap((a) => expandParentheses(a))
    .flatMap((a) => {
      const withoutTo = a.replace(/\s+to$/i, '')
      return withoutTo === a ? [a] : [a, withoutTo]
    })
    .map((a) => normalizeAnswer(a))
    .filter(Boolean)

  return alternatives.some((alt) => alt === typedNorm)
}

/** Replaces the first (case-insensitive) occurrence of `blank` in `german` with a gap, or null if not found. */
export function maskBlank(german: string, blank: string): string | null {
  const needle = blank.trim()
  if (!needle) return null
  const idx = german.toLowerCase().indexOf(needle.toLowerCase())
  if (idx < 0) return null
  return german.slice(0, idx) + '___' + german.slice(idx + needle.length)
}
