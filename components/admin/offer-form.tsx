"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { AlertTriangle, Bell, Check, CheckCircle2, CircleDashed, Loader2, RotateCcw, Sparkles, Undo2, Wand2, XCircle } from "lucide-react"
import countries from "@/data/countries_full.json"
import sectors from "@/data/sectors.json"
import { checkAiFields, mergeAi } from "@/lib/offer-ai"
import { extractOffer, norm, type Extraction, type OfferField } from "@/lib/offer-extract"
import { CONTRACT_TYPES } from "@/lib/offer-lexicon"
import { reviewOffer, type ExistingOffer, type ReviewItem, type Verdict } from "@/lib/offer-review"
import { cn } from "@/lib/utils"
import { adminFetch, useNotice } from "./admin-shell"

/** expire : AAAA-MM-JJ ; requirements : une exigence par ligne. */
export type OfferFormValues = Record<OfferField, string>

export const EMPTY_OFFER: OfferFormValues = {
  title: "", company: "", location: "", countryId: "ci", salary: "", type: "", sector: "", expire: "", mail: "", link: "", description: "", requirements: "",
}
const FIELDS = Object.keys(EMPTY_OFFER) as OfferField[]
const NAMES: Record<OfferField, string> = {
  title: "Intitulé", company: "Entreprise", location: "Ville", countryId: "Pays", salary: "Rémunération", type: "Contrat",
  sector: "Secteur", expire: "Date limite", mail: "E-mail", link: "Lien", description: "Description", requirements: "Profil",
}

/** Offre enregistrée → valeurs du formulaire (exigences en texte ou en tableau JSON selon l'ancienneté). */
export function toFormValues(offer: Record<string, unknown>): OfferFormValues {
  const s = (k: string) => (typeof offer[k] === "string" ? (offer[k] as string) : "")
  let requirements = s("requirements")
  try {
    const parsed = JSON.parse(requirements)
    if (Array.isArray(parsed)) requirements = parsed.map(String).join("\n")
  } catch {}
  return {
    title: s("title"), company: s("company"), location: s("location"), countryId: s("countryId"), salary: s("salary"),
    type: s("type") === "Non precisé" ? "" : s("type"), sector: s("sector"), expire: s("expire").slice(0, 10),
    mail: s("mail"), link: s("link"), description: s("description"), requirements,
  }
}

/** Origine de la valeur d'un champ. « kept » : saisie conservée, autre lecture proposée ; « missing » : absent du texte. */
type Meta = { status: "sure" | "probable" | "guess" | "kept" | "missing"; source: string; alt?: string }
type Metas = Partial<Record<OfferField, Meta>>
type Snapshot = { v: OfferFormValues; metas: Metas; touched: Set<OfferField>; notes: string[] }

const DRAFT = "artivisio-admin-brouillon"
const AI_PREF = "artivisio-admin-ia"

const input =
  "h-11 w-full rounded-xl border border-[#e7dccf] bg-white px-3.5 text-[0.95rem] focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"

const display = (k: OfferField, value: string) =>
  k === "countryId" ? countries.find((c) => c.id === value)?.label ?? value
  : k === "sector" ? sectors.find((s) => s.id === value)?.label ?? value
  : k === "expire" && value ? new Date(`${value}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
  : value

export default function OfferForm({ mode, id, initial }: { mode: "create" | "edit"; id?: number; initial: OfferFormValues }) {
  const router = useRouter()
  const notify = useNotice()
  const [v, setV] = useState<OfferFormValues>(initial)
  const [metas, setMetas] = useState<Metas>({})
  const [notes, setNotes] = useState<string[]>([])
  const [raw, setRaw] = useState("")
  const [useAi, setUseAi] = useState(false)
  const [ai, setAi] = useState<{ state: "idle" | "reading" | "done" | "failed"; text?: string }>({ state: "idle" })
  const [analysed, setAnalysed] = useState(false)
  const [undo, setUndo] = useState<Snapshot | null>(null)
  const [draft, setDraft] = useState<OfferFormValues | null>(null)
  const [existing, setExisting] = useState<ExistingOffer[]>([])
  const [saving, setSaving] = useState<null | "leave" | "next">(null)
  const [notifySubscribers, setNotifySubscribers] = useState(true)
  const [tried, setTried] = useState(false)
  const [ackFor, setAckFor] = useState("")

  // Champs saisis ou confirmés à la main : une analyse ne les remplace jamais.
  const startTouched = () => new Set<OfferField>(FIELDS.filter((k) => initial[k].trim() && initial[k] !== EMPTY_OFFER[k]))
  const touched = useRef<Set<OfferField>>(startTouched())
  const latest = useRef(v)
  latest.current = v
  const run = useRef(0)
  const textRef = useRef<HTMLTextAreaElement>(null)

  /* ── Offres existantes (doublons), préférence IA, brouillon ── */
  const loadExisting = useCallback(() => {
    adminFetch("/api/control/authentification/offers-control")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.offers && setExisting(d.offers))
      .catch(() => {})
  }, [])
  useEffect(() => {
    loadExisting()
    try {
      setUseAi(localStorage.getItem(AI_PREF) === "oui")
      if (mode === "create" && FIELDS.every((k) => initial[k] === EMPTY_OFFER[k])) {
        const saved = JSON.parse(localStorage.getItem(DRAFT) ?? "null")
        if (saved && FIELDS.every((k) => typeof saved[k] === "string")) setDraft(saved)
      }
    } catch {}
  }, [mode, initial, loadExisting])
  useEffect(() => {
    if (mode !== "create" || FIELDS.every((k) => v[k] === initial[k])) return
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT, JSON.stringify(v))
      } catch {}
    }, 600)
    return () => clearTimeout(t)
  }, [v, mode, initial])
  const dropDraft = () => {
    setDraft(null)
    try {
      localStorage.removeItem(DRAFT)
    } catch {}
  }

  /* ── Saisie ── */
  const set = (k: OfferField, value: string) => {
    touched.current.add(k)
    setV((s) => ({ ...s, [k]: value }))
    setMetas((m) => ({ ...m, [k]: undefined }))
  }
  const confirm = (k: OfferField) => {
    touched.current.add(k)
    setMetas((m) => ({ ...m, [k]: undefined }))
  }

  /* ── Analyse ── */
  const apply = (ex: Extraction) => {
    const next = { ...latest.current }
    const nextMetas: Metas = {}
    for (const k of FIELDS) {
      const found = ex.fields[k]
      if (touched.current.has(k)) {
        if (found && next[k].trim() && norm(found.value) !== norm(next[k])) nextMetas[k] = { status: "kept", source: found.source, alt: found.value }
        else if (found && !next[k].trim()) {
          next[k] = found.value
          nextMetas[k] = { status: found.confidence, source: found.source, alt: found.alt }
        }
      } else if (found) {
        next[k] = found.value
        nextMetas[k] = { status: found.confidence, source: found.source, alt: found.alt }
      } else {
        // Vidé plutôt que laissé à l'ancienne valeur : elle viendrait d'une autre annonce.
        next[k] = ""
        nextMetas[k] = { status: "missing", source: "" }
      }
    }
    latest.current = next
    setV(next)
    setMetas(nextMetas)
    setNotes(ex.notes)
  }

  const analyse = async (text: string) => {
    if (!text.trim()) return notify("error", "Collez d'abord le texte de l'annonce.")
    const current = ++run.current
    setUndo({ v: latest.current, metas, touched: new Set(touched.current), notes })
    setTried(false)
    const rules = extractOffer(text)
    apply(rules)
    setAnalysed(true)
    if (!useAi) return setAi({ state: "idle" })

    setAi({ state: "reading" })
    try {
      const res = await adminFetch("/api/ai/parse-offer", { method: "POST", body: JSON.stringify({ text }) })
      const json = await res.json().catch(() => ({}))
      if (current !== run.current) return
      if (!res.ok) throw new Error(json.error)
      apply(mergeAi(rules, checkAiFields(json.fields, text)))
      setAi({ state: "done" })
    } catch (e) {
      if (current === run.current) setAi({ state: "failed", text: e instanceof Error && e.message ? e.message : "Service indisponible." })
    }
  }

  const undoAnalysis = () => {
    if (!undo) return
    run.current++
    touched.current = undo.touched
    latest.current = undo.v
    setV(undo.v)
    setMetas(undo.metas)
    setNotes(undo.notes)
    setUndo(null)
    setAnalysed(false)
    setAi({ state: "idle" })
  }

  const reset = () => {
    run.current++
    touched.current = new Set()
    latest.current = EMPTY_OFFER
    setV(EMPTY_OFFER)
    setMetas({})
    setNotes([])
    setRaw("")
    setUndo(null)
    setAnalysed(false)
    setTried(false)
    setAckFor("")
    setAi({ state: "idle" })
    dropDraft()
  }

  /* ── Contrôle ── */
  const review = useMemo(() => reviewOffer(v, { mode, id, existing }), [v, mode, id, existing])
  const risks = review.items.filter((i) => i.level === "risk")
  const riskKey = risks.map((r) => r.code).join(",")
  const acknowledged = riskKey === ackFor
  const toCheck = FIELDS.filter((k) => metas[k]?.status === "guess" || metas[k]?.status === "kept")
  const missing = FIELDS.filter((k) => metas[k]?.status === "missing")
  const read = FIELDS.filter((k) => metas[k] && metas[k]!.status !== "missing").length
  const errorOf = (k: OfferField) => (tried ? review.items.find((i) => i.level === "block" && i.field === k)?.text : undefined)

  const focus = (k?: OfferField) => {
    const el = k && document.getElementById(`champ-${k}`)
    if (!el) return
    el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    el.focus({ preventScroll: true })
  }

  const save = async (after: "leave" | "next") => {
    if (saving) return
    setTried(true)
    if (review.verdict === "blocked") return focus(review.items.find((i) => i.level === "block")?.field)
    if (risks.length && !acknowledged) return notify("error", "Confirmez d'abord avoir vérifié les points signalés.")
    setSaving(after)
    try {
      const res =
        mode === "create"
          ? await adminFetch("/api/control/authentification/offres", { method: "POST", body: JSON.stringify(v) })
          : await adminFetch("/api/control/authentification/offers-control", { method: "PATCH", body: JSON.stringify({ ...v, id }) })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error)

      if (mode === "create" && notifySubscribers && json.offer?.id) {
        const n = await adminFetch("/api/notifications", { method: "POST", body: JSON.stringify({ offerId: json.offer.id }) }).catch(() => null)
        if (!n?.ok) notify("error", "Offre publiée, mais la notification aux abonnés a échoué.")
      }
      notify("success", mode === "create" ? "Offre publiée." : "Modifications enregistrées.")
      if (mode === "create") dropDraft()
      if (after === "next") {
        reset()
        loadExisting()
        setSaving(null)
        window.scrollTo({ top: 0 })
        textRef.current?.focus()
      } else router.push("/admin/dashboard")
    } catch (err) {
      notify("error", err instanceof Error && err.message ? err.message : "Enregistrement impossible.")
      setSaving(null)
    }
  }

  const field = (k: OfferField) => ({
    name: k,
    meta: metas[k],
    error: errorOf(k),
    onConfirm: () => confirm(k),
    onUse: (value: string) => set(k, value),
  })
  const control = (k: OfferField, extra?: string) => ({
    id: `champ-${k}`,
    value: v[k],
    "aria-invalid": !!errorOf(k),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value),
    className: cn(input, extra, errorOf(k) ? "border-red-400" : (metas[k]?.status === "guess" || metas[k]?.status === "kept") && "border-amber-500 bg-amber-50/50"),
  })
  const countryName = countries.find((c) => c.id === v.countryId)?.label

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save("leave")
      }}
      noValidate
      className="grid gap-6 xl:grid-cols-[1fr_23rem]"
    >
      <div className="min-w-0 space-y-6">
        {draft && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7dccf] bg-white px-5 py-3.5 text-sm">
            <p>
              Un brouillon n&apos;a pas été publié : <strong>{draft.title || draft.company || "sans titre"}</strong>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  touched.current = new Set(FIELDS.filter((k) => draft[k].trim()))
                  setV(draft)
                  setDraft(null)
                }}
                className="h-9 rounded-full bg-[#2b2016] px-4 font-semibold text-white"
              >
                Reprendre
              </button>
              <button type="button" onClick={dropDraft} className="h-9 rounded-full px-3 font-semibold text-[#5c4a3c] hover:bg-[#f7f3ee]">Supprimer</button>
            </div>
          </div>
        )}

        {/* Lecture de l'annonce */}
        <section aria-labelledby="lecture-title" className="overflow-hidden rounded-2xl bg-[#1f150d] text-[#f3e9dc]">
          <div className="p-5 sm:p-6">
            <h2 id="lecture-title" className="font-display text-xl font-semibold">Collez l&apos;annonce, les champs se remplissent</h2>
            <p className="mt-1 text-sm text-[#c9b8a5]">WhatsApp, LinkedIn, e-mail, PDF, français ou anglais. Seul ce qui est écrit dans le texte est repris.</p>
            <label htmlFor="annonce" className="sr-only">Texte de l&apos;annonce</label>
            <textarea
              id="annonce"
              ref={textRef}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              onPaste={() => setTimeout(() => {
                const text = textRef.current?.value ?? ""
                if (text.trim().length >= 20) analyse(text)
              })}
              rows={raw ? 7 : 5}
              placeholder="Collez ici le texte complet…"
              className="mt-4 w-full rounded-xl border border-white/15 bg-white/[0.06] p-3.5 text-sm leading-relaxed text-white placeholder:text-[#a8927c] focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => analyse(raw)} disabled={!raw.trim() || ai.state === "reading"} className="inline-flex h-10 items-center gap-2 rounded-full bg-amber-600 px-4 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50">
                <Wand2 className="h-4 w-4" /> {analysed ? "Relire le texte" : "Remplir les champs"}
              </button>
              {undo && (
                <button type="button" onClick={undoAnalysis} className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold ring-1 ring-white/20 hover:bg-white/10">
                  <Undo2 className="h-4 w-4" /> Annuler le remplissage
                </button>
              )}
              {mode === "create" && (raw || analysed) && (
                <button type="button" onClick={reset} className="inline-flex h-10 items-center gap-2 rounded-full px-3.5 text-sm font-semibold text-[#c9b8a5] hover:bg-white/10">
                  <RotateCcw className="h-4 w-4" /> Tout vider
                </button>
              )}
              <label className="ml-auto flex items-center gap-2 text-sm text-[#c9b8a5]">
                <input
                  type="checkbox"
                  checked={useAi}
                  onChange={(e) => {
                    setUseAi(e.target.checked)
                    try {
                      localStorage.setItem(AI_PREF, e.target.checked ? "oui" : "non")
                    } catch {}
                  }}
                  className="h-4 w-4 accent-amber-600"
                />
                Ajouter une relecture par IA (envoie le texte à OpenAI)
              </label>
            </div>
          </div>

          <div aria-live="polite">
            {analysed && (
              <div className="border-t border-white/10 bg-white/[0.04] px-5 py-4 text-sm sm:px-6">
                <p className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                  <span><strong className="tabular-nums text-white">{read}</strong> champ{read > 1 ? "s" : ""} lu{read > 1 ? "s" : ""}</span>
                  <span><strong className="tabular-nums text-amber-400">{toCheck.length}</strong> à vérifier</span>
                  <span><strong className="tabular-nums text-white">{missing.length}</strong> absent{missing.length > 1 ? "s" : ""} du texte</span>
                  <span className="flex items-center gap-1.5 text-[#c9b8a5]">
                    {ai.state === "reading" && <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Relecture par IA en cours…</>}
                    {ai.state === "done" && <><Sparkles className="h-3.5 w-3.5 text-amber-400" /> Relu par l&apos;IA</>}
                    {ai.state === "failed" && <>Relecture IA indisponible ({ai.text}) Le remplissage reste valable.</>}
                  </span>
                </p>
                {(toCheck.length > 0 || missing.length > 0) && (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {toCheck.map((k) => (
                      <li key={k}><button type="button" onClick={() => focus(k)} className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/30">{NAMES[k]} à vérifier</button></li>
                    ))}
                    {missing.map((k) => (
                      <li key={k}><button type="button" onClick={() => focus(k)} className="rounded-full px-3 py-1 text-xs text-[#c9b8a5] ring-1 ring-white/20 hover:bg-white/10">{NAMES[k]} absent</button></li>
                    ))}
                  </ul>
                )}
                {notes.map((n) => (
                  <p key={n} className="mt-3 flex items-start gap-2 text-amber-200"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {n}</p>
                ))}
              </div>
            )}
          </div>
        </section>

        <Fieldset legend="Le poste">
          <Field {...field("title")} label="Intitulé du poste" required className="sm:col-span-2">
            <input {...control("title")} maxLength={200} placeholder="Ex. Chargé·e de communication" />
          </Field>
          <Field {...field("company")} label="Entreprise" required>
            <input {...control("company")} maxLength={200} />
          </Field>
          <Field {...field("sector")} label="Secteur" required>
            <select {...control("sector")}>
              <option value="">Choisir…</option>
              {sectors.filter((s) => s.id !== "all").map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </Field>
          <Field {...field("type")} label="Type de contrat">
            <select {...control("type")}>
              <option value="">Non précisé</option>
              {CONTRACT_TYPES.filter((t) => t !== "Non precisé").map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field {...field("salary")} label="Rémunération" hint="Laisser vide si non communiquée">
            <input {...control("salary")} maxLength={120} placeholder="Ex. 350 000 FCFA / mois" />
          </Field>
        </Fieldset>

        <Fieldset legend="Lieu et calendrier">
          <Field {...field("location")} label="Ville / lieu">
            <input {...control("location")} maxLength={200} placeholder="Abidjan" />
          </Field>
          <Field {...field("countryId")} label="Pays" required>
            <select {...control("countryId")}>
              <option value="">Choisir…</option>
              {countries.filter((c) => c.id !== "all").map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </Field>
          <Field {...field("expire")} label="Date limite de candidature" required>
            <input type="date" {...control("expire")} />
          </Field>
        </Fieldset>

        <Fieldset legend="Candidature" hint="Au moins un des deux. L'e-mail est visible publiquement sur l'offre.">
          <Field {...field("mail")} label="E-mail de candidature">
            <input type="email" {...control("mail")} maxLength={254} placeholder="recrutement@entreprise.com" />
          </Field>
          <Field {...field("link")} label="Lien de candidature">
            <input type="url" {...control("link")} maxLength={2000} placeholder="https://" />
          </Field>
        </Fieldset>

        <Fieldset legend="Contenu de l'annonce">
          <Field {...field("description")} label="Description du poste" required className="sm:col-span-2">
            <textarea {...control("description", "h-auto py-3 leading-relaxed")} rows={12} maxLength={10000} />
          </Field>
          <Field {...field("requirements")} label="Profil recherché" hint="Une exigence par ligne" className="sm:col-span-2">
            <textarea {...control("requirements", "h-auto py-3 leading-relaxed")} rows={6} maxLength={10000} />
          </Field>
        </Fieldset>
      </div>

      {/* Décision et publication */}
      <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
        <section aria-labelledby="controle-title" className="rounded-2xl border border-[#e7dccf] bg-white p-5">
          <VerdictLine verdict={review.verdict} mode={mode} />
          <ReviewList title="À corriger" items={review.items.filter((i) => i.level === "block")} tone="text-red-700" onFocus={focus} />
          <ReviewList title="Risques" items={risks} tone="text-amber-700" onFocus={focus} />
          <ReviewList title="Pour une meilleure offre" items={review.items.filter((i) => i.level === "improve")} tone="text-[#a8927c]" onFocus={focus} />
          {toCheck.length > 0 && <p className="mt-4 text-sm text-[#7a6554]">{toCheck.length} champ{toCheck.length > 1 ? "s" : ""} rempli{toCheck.length > 1 ? "s" : ""} par déduction reste{toCheck.length > 1 ? "nt" : ""} à vérifier.</p>}

          <div className="mt-5 border-t border-[#f0e6da] pt-4">
            {risks.length > 0 && (
              <label className="mb-4 flex items-start gap-3 text-sm">
                <input type="checkbox" checked={acknowledged} onChange={(e) => setAckFor(e.target.checked ? riskKey : "")} className="mt-0.5 h-4 w-4 shrink-0 accent-amber-700" />
                <span className="font-semibold">J&apos;ai vérifié les risques signalés</span>
              </label>
            )}
            {mode === "create" && (
              <label className="flex items-start gap-3 text-sm">
                <input type="checkbox" checked={notifySubscribers} onChange={(e) => setNotifySubscribers(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-amber-700" />
                <span>
                  <span className="flex items-center gap-1.5 font-semibold"><Bell className="h-3.5 w-3.5" /> Notifier les abonnés</span>
                  <span className="text-[#7a6554]">Notification push envoyée à la publication.</span>
                </span>
              </label>
            )}
            <button type="submit" disabled={!!saving || ai.state === "reading"} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-700 font-semibold text-white hover:bg-amber-800 disabled:opacity-60">
              {saving === "leave" && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "create" ? "Publier l'offre" : "Enregistrer les modifications"}
            </button>
            {mode === "create" && (
              <button type="button" onClick={() => save("next")} disabled={!!saving || ai.state === "reading"} className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold ring-1 ring-[#dccbb8] hover:ring-amber-600 disabled:opacity-60">
                {saving === "next" && <Loader2 className="h-4 w-4 animate-spin" />} Publier et saisir la suivante
              </button>
            )}
            <button type="button" onClick={() => router.push("/admin/dashboard")} className="mt-2 h-10 w-full rounded-full text-sm font-semibold text-[#5c4a3c] hover:bg-[#f7f3ee]">
              {mode === "create" ? "Quitter (brouillon conservé)" : "Annuler"}
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-[#e7dccf] bg-white p-5">
          <p className="text-sm font-semibold text-[#7a6554]">Aperçu</p>
          <p className="mt-3 text-sm font-semibold">{v.company || "Entreprise"}</p>
          <p className="mt-1 break-words font-display text-xl font-semibold leading-snug">{v.title || "Intitulé du poste"}</p>
          <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
            {[[v.location, countryName].filter(Boolean).join(", "), v.type, v.salary, v.sector && display("sector", v.sector)].filter(Boolean).map((t) => (
              <span key={t} className="rounded-full bg-[#f6efe5] px-2.5 py-1 text-[#5c4a3c]">{t}</span>
            ))}
          </div>
          {v.expire && <p className="mt-3 text-xs text-[#7a6554]">Date limite : {display("expire", v.expire)}</p>}
          <p className="mt-4 border-t border-[#f0e6da] pt-3 text-xs leading-relaxed text-[#7a6554]">
            Publiée, l&apos;offre apparaît sur artivisio.com et est transmise à ArtiVisio Pro à sa prochaine synchronisation.
          </p>
        </section>
      </aside>
    </form>
  )
}

const VERDICTS: Record<Verdict, { icon: typeof Check; tone: string; title: string; text: string }> = {
  blocked: { icon: CircleDashed, tone: "text-red-700", title: "Incomplète", text: "Des informations obligatoires manquent." },
  check: { icon: AlertTriangle, tone: "text-amber-700", title: "À vérifier", text: "Rien ne bloque, mais des points méritent votre décision." },
  ready: { icon: CheckCircle2, tone: "text-emerald-700", title: "Prête", text: "Aucun blocage ni risque détecté." },
}

function VerdictLine({ verdict, mode }: { verdict: Verdict; mode: "create" | "edit" }) {
  const { icon: Icon, tone, title, text } = VERDICTS[verdict]
  return (
    <div aria-live="polite" className="flex items-start gap-3">
      <Icon className={cn("mt-0.5 h-6 w-6 shrink-0", tone)} aria-hidden="true" />
      <div>
        <h2 id="controle-title" className="font-display text-xl font-semibold leading-tight">{title}{verdict === "ready" && (mode === "create" ? " à publier" : " à enregistrer")}</h2>
        <p className="mt-0.5 text-sm text-[#7a6554]">{text}</p>
      </div>
    </div>
  )
}

function ReviewList({ title, items, tone, onFocus }: { title: string; items: ReviewItem[]; tone: string; onFocus: (k?: OfferField) => void }) {
  if (!items.length) return null
  const Icon = title === "À corriger" ? XCircle : title === "Risques" ? AlertTriangle : CircleDashed
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold">{title}</p>
      <ul className="mt-1.5 space-y-0.5">
        {items.map((i) => (
          <li key={i.code} className="flex items-start gap-2 text-sm">
            <Icon className={cn("mt-1.5 h-3.5 w-3.5 shrink-0", tone)} aria-hidden="true" />
            <span className="py-0.5">
              <button type="button" onClick={() => onFocus(i.field)} className="text-left text-[#5c4a3c] hover:text-[#2b2016] hover:underline">{i.text}</button>
              {i.href && <> <Link href={i.href} target="_blank" className="font-semibold text-amber-800 underline">La voir</Link></>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Fieldset({ legend, hint, children }: { legend: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-2xl border border-[#e7dccf] bg-white p-5">
      <legend className="sr-only">{legend}</legend>
      <p className="font-semibold">{legend}</p>
      {hint && <p className="mt-0.5 text-sm text-[#7a6554]">{hint}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

type FieldProps = {
  name: OfferField
  label: string
  required?: boolean
  hint?: string
  error?: string
  meta?: Meta
  className?: string
  onConfirm: () => void
  onUse: (value: string) => void
  children: React.ReactNode
}

function Field({ name, label, required, hint, error, meta, className, onConfirm, onUse, children }: FieldProps) {
  const check = meta?.status === "guess" || meta?.status === "kept"
  const alt = meta?.alt && (meta.alt.length > 120 ? `${meta.alt.slice(0, 120)}…` : display(name, meta.alt))
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={`champ-${name}`} className="flex items-center justify-between gap-2 text-sm font-medium">
        <span>{label} {required && <span className="text-amber-700" aria-hidden="true">*</span>}</span>
        {(meta?.status === "sure" || meta?.status === "probable") && (
          <span title={meta.source} className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><Check className="h-3.5 w-3.5" aria-hidden="true" /> Lu dans le texte</span>
        )}
        {meta?.status === "missing" && <span className="text-xs font-normal text-[#8a7361]">Absent du texte</span>}
      </label>
      <div className="mt-1.5">{children}</div>
      {error && <p role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p>}
      {check && (
        <div className="mt-1.5 text-xs leading-relaxed text-[#7a4a10]">
          <p className="break-words">{meta!.status === "kept" ? "Votre saisie est conservée." : "À vérifier."} {meta!.source && <span className="text-[#7a6554]">{meta!.source}</span>}</p>
          <p className="mt-1 flex flex-wrap gap-1.5">
            <button type="button" onClick={onConfirm} className="rounded-full bg-amber-700 px-2.5 py-1 font-semibold text-white hover:bg-amber-800">C&apos;est bon</button>
            {alt && (
              <button type="button" onClick={() => onUse(meta!.alt!)} className="max-w-full break-words rounded-full px-2.5 py-1 text-left font-semibold ring-1 ring-amber-600/50 hover:bg-amber-50">Utiliser « {alt} »</button>
            )}
          </p>
        </div>
      )}
      {!error && !check && hint && <p className="mt-1 text-xs text-[#8a7361]">{hint}</p>}
    </div>
  )
}
