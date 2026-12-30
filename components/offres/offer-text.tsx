import type { ReactNode } from "react"

const BULLET = /^\s*(?:[•●▪◦■►➤➢✓✔✅👉\-–—*]|\uFE0F)+\s*/u
const SYMBOLS = /^[-•*\p{Extended_Pictographic}\uFE0F\u200D\s]+/u

/** Texte d'une offre : les titres (« Missions : ») et les listes à puces sont rendus comme tels. */
export function OfferText({ text }: { text: string }) {
  const out: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (!list.length) return
    out.push(
      <ul key={out.length} className="list-disc space-y-1.5 pl-5 marker:text-amber-700">
        {list.map((l, i) => <li key={i} className="pl-1">{l}</li>)}
      </ul>,
    )
    list = []
  }
  for (const raw of text.split(/\n+/)) {
    const line = raw.replace(SYMBOLS, "").trim()
    if (!line) continue
    if (/^.{2,90}\s?:$/.test(line)) {
      flush()
      out.push(<h3 key={out.length} className="pt-3 text-[1.02rem] font-semibold av-ink first:pt-0">{line.replace(/\s*:$/, "")}</h3>)
    } else if (BULLET.test(raw)) list.push(line)
    else {
      flush()
      out.push(<p key={out.length}>{line}</p>)
    }
  }
  flush()
  return <>{out}</>
}
