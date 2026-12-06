import { useMemo } from 'react'
import { splitByMatches } from '../lib/highlight'

/** Renders `text` with every `terms` match wrapped in <mark>. */
export function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  const parts = useMemo(() => splitByMatches(text, terms), [text, terms])
  return (
    <>
      {parts.map((part, i) => (part.hit ? <mark key={i}>{part.text}</mark> : <span key={i}>{part.text}</span>))}
    </>
  )
}
