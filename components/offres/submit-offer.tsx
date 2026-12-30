"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import ReCAPTCHA from "react-google-recaptcha"
import { ArrowRight, BriefcaseBusiness, Check, ClipboardPaste, FileText, Loader2, MessageCircleMore, PenLine, ScanSearch, Send, ShieldCheck, Sparkles, TriangleAlert, UserRound } from "lucide-react"
import {
  DOMAINES, ETUDES, EXPERIENCES, NIVEAUX, TYPES_CONTRAT, TYPES_POSTE, readForPublicForm,
  type Origin, type PublicContact, type PublicOffer,
} from "@/lib/offer-public-form"
import { cn } from "@/lib/utils"

type Form = PublicOffer & PublicContact
type Key = keyof Form
const EMPTY: Form = {
  titre: "", entreprise: "", localisation: "", typeContrat: "", typePoste: "", domaine: "", niveau: "", description: "", profil: "", salaire: "",
  anneesExperience: "", niveauEtudes: "", candidature: "", dateLimite: "", noms: "", mailpro: "", numero: "",
}
const LABELS: Record<Key, string> = {
  titre: "Titre du poste", entreprise: "Entreprise", localisation: "Lieu de travail", typeContrat: "Contrat", typePoste: "Catégorie de poste", domaine: "Domaine",
  niveau: "Niveau", description: "Description et missions", profil: "Profil recherché", salaire: "Salaire", anneesExperience: "Expérience", niveauEtudes: "Études",
  candidature: "Où envoyer les candidatures", dateLimite: "Date limite", noms: "Votre nom", mailpro: "Votre e-mail", numero: "Votre téléphone",
}
const OFFER_KEYS: Key[] = ["titre", "entreprise", "localisation", "domaine", "typePoste", "typeContrat", "salaire", "dateLimite", "candidature", "anneesExperience", "niveauEtudes", "niveau", "description", "profil"]
const DRAFT = "av-offre-brouillon"

const STEPS = [
  { icon: ClipboardPaste, title: "Vous collez votre annonce", text: "WhatsApp, Word, e-mail : le texte peut être en désordre." },
  { icon: ScanSearch, title: "Notre équipe l'analyse", text: "Rien n'est publié avant cette vérification." },
  { icon: MessageCircleMore, title: "Nous vous contactons", text: "Pour confirmer la publication ou demander une précision." },
]

const EXAMPLE =
  "La société Exemple Distribution recrute une caissière à Bouaké. Elle devra accueillir les clients, tenir la caisse et ranger les rayons. Il faut avoir le bac et savoir compter. Le contrat est un CDD de 6 mois. Salaire de 100 000 FCFA par mois. Envoyez votre CV à recrutement@exemple.com."

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.trim())
const control = "w-full rounded-xl border bg-white px-4 text-base av-ink placeholder:text-[#a08d7a] transition-colors focus:outline-none focus-visible:border-amber-700 focus-visible:ring-2 focus-visible:ring-amber-700/25"

/** Origine d'un champ : lu, déduit (avec la raison), proposé ou saisi. */
function Tag({ origin, touched, filled }: { origin?: Origin; touched: boolean; filled: boolean }) {
  if (!filled || (!origin && !touched)) return null
  if (touched || !origin) return <span className="inline-flex items-center gap-1 text-xs font-medium av-muted"><PenLine className="h-3 w-3" aria-hidden="true" /> Saisi</span>
  if (origin.kind === "lu") return <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700"><Check className="h-3.5 w-3.5" aria-hidden="true" /> Lu</span>
  return <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800"><Sparkles className="h-3 w-3" aria-hidden="true" /> {origin.kind === "deduit" ? "Déduit" : "Proposé"}</span>
}

function Card({ icon: Icon, title, text, children }: { icon: typeof FileText; title: string; text?: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 rounded-[1.5rem] border border-[#ecdfcf] bg-white p-5 sm:p-7">
      <legend className="sr-only">{title}</legend>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2a1d12] text-amber-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>
        <div>
          <p aria-hidden="true" className="font-display text-xl font-semibold leading-tight">{title}</p>
          {text && <p className="mt-0.5 text-sm av-muted">{text}</p>}
        </div>
      </div>
      <div className="mt-6 grid gap-x-5 gap-y-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

export function SubmitOffer() {
  const [form, setForm] = useState<Form>(EMPTY)
  const [annonce, setAnnonce] = useState("")
  const [open, setOpen] = useState(false)
  const [origins, setOrigins] = useState<Partial<Record<Key, Origin>>>({})
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({})
  const [notes, setNotes] = useState<string[]>([])
  const [read, setRead] = useState<number | null>(null)
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({})
  const [enAvant, setEnAvant] = useState(false)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState("")
  const [sent, setSent] = useState<{ reference: string; mail: string; tel: string } | null>(null)
  const captcha = useRef<ReCAPTCHA>(null)
  const trap = useRef<HTMLInputElement>(null)
  const sheet = useRef<HTMLHeadingElement>(null)
  const done = useRef<HTMLHeadingElement>(null)
  const restored = useRef(false)

  // Brouillon gardé dans cet onglet seulement : utile quand on repart copier son annonce dans une autre application.
  useEffect(() => {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null")
      if (d?.form) {
        setForm({ ...EMPTY, ...d.form }); setAnnonce(d.annonce ?? ""); setOrigins(d.origins ?? {}); setTouched(d.touched ?? {}); setNotes(d.notes ?? []); setOpen(Boolean(d.open))
      }
    } catch { /* stockage indisponible */ }
    restored.current = true
  }, [])
  useEffect(() => {
    if (!restored.current || sent) return
    try { sessionStorage.setItem(DRAFT, JSON.stringify({ form, annonce, origins, touched, notes, open })) } catch { /* idem */ }
  }, [form, annonce, origins, touched, notes, open, sent])
  useEffect(() => { if (sent) { done.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 }) } }, [sent])

  const showSheet = () => {
    setOpen(true)
    requestAnimationFrame(() => {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      sheet.current?.focus({ preventScroll: true })
      sheet.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" })
    })
  }

  const analyse = (text: string) => {
    if (text.trim().length < 20) return
    const r = readForPublicForm(text)
    const found = { ...r.values, ...r.contact } as Partial<Form>
    const next = { ...form }
    let count = 0
    // Une réponse saisie à la main n'est jamais remplacée ; celles d'une lecture précédente le sont.
    for (const k of Object.keys(EMPTY) as Key[]) {
      if (touched[k] && form[k].trim()) continue
      next[k] = found[k] ?? ""
      if (next[k]) count++
    }
    const why: Origin = { kind: "deduit", why: "Trouvé dans l'annonce : est-ce bien vous ?" }
    setForm(next)
    setOrigins({ ...r.origins, ...Object.fromEntries(Object.keys(r.contact).map((k) => [k, why])) })
    setNotes(r.notes)
    setErrors({})
    setRead(count)
    showSheet()
  }

  const change = (k: Key, value: string) => {
    setForm((p) => ({ ...p, [k]: value }))
    setTouched((p) => ({ ...p, [k]: value.trim() !== "" }))
    if (errors[k] || ((k === "mailpro" || k === "numero") && (errors.mailpro || errors.numero))) setErrors((p) => ({ ...p, [k]: undefined, ...(k === "mailpro" || k === "numero" ? { mailpro: undefined, numero: undefined } : {}) }))
  }

  const goTo = (k: Key) => {
    const el = document.getElementById(`champ-${k}`)
    el?.scrollIntoView({ block: "center" })
    el?.focus({ preventScroll: true })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sending) return
    const bad: Partial<Record<Key, string>> = {}
    if (form.titre.trim().length < 2) bad.titre = "Indiquez le poste à pourvoir."
    if (form.description.trim().length < 20) bad.description = "Décrivez le poste en une phrase ou deux."
    if (!form.noms.trim()) bad.noms = "Indiquez votre nom."
    if (form.mailpro.trim() && !isEmail(form.mailpro)) bad.mailpro = "Cette adresse semble incomplète."
    else if (!form.mailpro.trim() && form.numero.replace(/\D/g, "").length < 8) bad.mailpro = "Donnez un e-mail ou un téléphone pour que nous puissions vous répondre."
    setErrors(bad)
    const first = (["titre", "description", "noms", "mailpro"] as Key[]).find((k) => bad[k])
    if (first) return goTo(first)

    setSending(true)
    setFailure("")
    try {
      const recaptchaToken = await captcha.current?.executeAsync()
      if (!recaptchaToken) {
        setFailure("La vérification anti-robot n'a pas abouti. Rechargez la page si besoin : votre texte est conservé.")
        return
      }
      const res = await fetch("/api/jobs/user-offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, enAvant, siteWeb: trap.current?.value ?? "", recaptchaToken }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setFailure(res.status < 500 && typeof data.error === "string" ? data.error : "L'envoi n'a pas abouti. Votre texte est conservé : réessayez dans un instant.")
        return
      }
      try { sessionStorage.removeItem(DRAFT) } catch { /* idem */ }
      setSent({ reference: String(data.reference ?? ""), mail: form.mailpro.trim(), tel: form.numero.trim() })
    } catch {
      setFailure("Connexion interrompue. Votre texte est conservé : vérifiez votre réseau puis réessayez.")
    } finally {
      captcha.current?.reset()
      setSending(false)
    }
  }

  const restart = () => {
    // Les coordonnées restent : la même personne envoie souvent plusieurs postes.
    setForm({ ...EMPTY, noms: form.noms, mailpro: form.mailpro, numero: form.numero })
    setTouched({ noms: Boolean(form.noms), mailpro: Boolean(form.mailpro), numero: Boolean(form.numero) })
    setAnnonce(""); setOrigins({}); setNotes([]); setRead(null); setErrors({}); setEnAvant(false); setOpen(false); setSent(null)
  }

  /* ── Confirmation ── */
  if (sent) {
    const contact = [sent.mail, sent.tel].filter(Boolean).join(" ou au ")
    return (
      <div className="av-page-top relative overflow-hidden bg-[#fcfaf6] pb-20 av-ink">
        <div aria-hidden="true" className="av-grid-paper absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="relative mx-auto max-w-2xl px-4 pt-6 sm:px-6 lg:pt-10">
          <div className="av-paper-shadow rounded-[1.75rem] border border-[#eadfce] bg-white p-6 sm:p-10">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white"><Check className="h-7 w-7" aria-hidden="true" /></span>
            <h1 ref={done} tabIndex={-1} className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight focus:outline-none sm:text-4xl">Votre offre est bien arrivée.</h1>
            <p className="mt-3 text-lg leading-relaxed av-ink-soft">
              Merci de patienter le temps de son analyse. Notre équipe vous contactera{contact && <> {sent.mail ? "à " : "au "}<strong className="break-words av-ink">{contact}</strong></>} dès qu&apos;elle sera terminée.
            </p>
            <ol className="mt-8 space-y-0">
              {[
                { t: "Offre reçue", d: "Notre équipe l'a dans sa boîte de réception.", s: "fait" },
                { t: "Analyse en cours", d: "Nous vérifions l'employeur, le contenu et la façon de postuler.", s: "ici" },
                { t: "Nous vous contactons", d: "L'offre est publiée, ou nous vous demandons une précision.", s: "" },
              ].map((x, i) => (
                <li key={x.t} aria-current={x.s === "ici" ? "step" : undefined} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < 2 && <span aria-hidden="true" className={cn("absolute left-[0.9rem] top-8 h-[calc(100%-2rem)] w-0.5", x.s === "fait" ? "bg-emerald-500" : "bg-[#ecdfcf]")} />}
                  <span className={cn("flex h-[1.875rem] w-[1.875rem] shrink-0 items-center justify-center rounded-full text-sm font-bold", x.s === "fait" ? "bg-emerald-600 text-white" : x.s === "ici" ? "bg-[#2a1d12] text-amber-300 ring-4 ring-amber-100" : "border border-[#d9c7b3] bg-white av-muted")}>
                    {x.s === "fait" ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
                  </span>
                  <div><p className="font-semibold">{x.t}</p><p className="text-sm leading-relaxed av-ink-soft">{x.d}</p></div>
                </li>
              ))}
            </ol>
            {sent.reference && <p className="mt-8 rounded-xl bg-[#fcf6ec] px-4 py-3 text-sm av-ink-soft">Votre référence : <strong className="av-ink">{sent.reference}</strong></p>}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={restart} className="av-cta inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold text-white">Envoyer une autre offre <ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
              <Link href="/offres-emploi" className="inline-flex h-12 items-center justify-center rounded-full border border-[#d9c7b3] bg-white px-6 font-semibold transition-colors hover:border-amber-700 hover:text-amber-800">Voir les offres publiées</Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  /* ── Champs ── */
  const field = (k: Key, opt: { options?: string[]; type?: string; wide?: boolean; rows?: number; hint?: string; placeholder?: string; required?: boolean; max?: number; autoComplete?: string; inputMode?: "email" | "tel"; min?: string } = {}) => {
    const id = `champ-${k}`, origin = touched[k] ? undefined : origins[k], error = errors[k]
    const help = error ?? (origin && origin.kind !== "lu" && form[k] ? origin.why : opt.hint)
    const common = {
      id, name: k, value: form[k], "aria-invalid": error ? true : undefined, "aria-describedby": help ? `${id}-aide` : undefined, "aria-required": opt.required || undefined,
      onChange: (e: { target: { value: string } }) => change(k, e.target.value),
      className: cn(control, error ? "border-red-600" : origin && origin.kind !== "lu" && form[k] ? "border-amber-400 bg-[#fffaf0]" : "border-[#dccbb8]", opt.rows ? "min-h-32 max-h-[36rem] py-3 leading-relaxed [field-sizing:content]" : "h-12", opt.options && "px-3"),
    }
    return (
      <div key={k} className={cn("min-w-0", opt.wide && "sm:col-span-2")}>
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="text-sm font-semibold">{LABELS[k]}{opt.required && <span className="font-normal av-muted"> (obligatoire)</span>}</label>
          <Tag origin={origin} touched={Boolean(touched[k])} filled={Boolean(form[k])} />
        </div>
        {opt.options ? (
          <select {...common}><option value="">Choisir</option>{opt.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
        ) : opt.rows ? (
          <textarea {...common} rows={Math.min(24, Math.max(opt.rows, form[k].split("\n").length + 1))} maxLength={opt.max} placeholder={opt.placeholder} />
        ) : (
          <input {...common} type={opt.type ?? "text"} inputMode={opt.inputMode} min={opt.min} maxLength={opt.type === "date" ? undefined : opt.max ?? 200} placeholder={opt.placeholder} autoComplete={opt.autoComplete ?? "off"} />
        )}
        {help && <p id={`${id}-aide`} className={cn("mt-1.5 text-[0.8rem] leading-snug", error ? "font-semibold text-red-700" : "av-muted")}>{help}</p>}
      </div>
    )
  }

  const filled = OFFER_KEYS.filter((k) => form[k].trim()).length
  const missing = OFFER_KEYS.filter((k) => !form[k].trim())
  const toCheck = [...OFFER_KEYS, "noms" as Key, "mailpro" as Key, "numero" as Key].filter((k) => form[k].trim() && !touched[k] && origins[k] && origins[k]!.kind !== "lu")

  return (
    <div className="bg-[#fcfaf6] av-ink">
      {/* ── Coller l'annonce ── */}
      <section className="av-page-top relative overflow-hidden pb-12 lg:pb-16">
        <div aria-hidden="true" className="av-grid-paper absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8">
          <div className="lg:col-span-5">
            <h1 className="font-display text-[2.3rem] font-semibold leading-[1.05] tracking-[-0.025em] sm:text-5xl lg:text-[3.4rem]">
              Collez votre annonce. <span className="av-brand-text">La fiche se remplit.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed av-ink-soft">Tout le monde peut proposer une offre d&apos;emploi, gratuitement et sans créer de compte.</p>
            <ol className="mt-8 hidden space-y-5 sm:block">
              {STEPS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2a1d12] text-amber-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                  <div><p className="font-semibold">{title}</p><p className="text-sm leading-relaxed av-ink-soft">{text}</p></div>
                </li>
              ))}
            </ol>
          </div>

          <div className="lg:col-span-7">
            <div className="av-paper-shadow rounded-[1.75rem] border border-[#eadfce] bg-white p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <label htmlFor="annonce" className="font-display text-xl font-semibold">Votre annonce</label>
                {!annonce && <button type="button" onClick={() => { setAnnonce(EXAMPLE); document.getElementById("annonce")?.focus() }} className="min-h-11 text-sm font-semibold text-amber-800 underline underline-offset-4 hover:text-amber-900">Voir un exemple</button>}
              </div>
              <textarea
                id="annonce"
                value={annonce}
                onChange={(e) => setAnnonce(e.target.value)}
                onPaste={(e) => {
                  const text = e.clipboardData.getData("text")
                  if (annonce.trim() || text.trim().length < 80) return
                  e.preventDefault()
                  setAnnonce(text)
                  analyse(text)
                }}
                maxLength={20000}
                placeholder="Collez ici le texte de votre annonce, même en désordre."
                className={cn(control, "mt-2 h-60 resize-y border-[#dccbb8] bg-[#fffdf9] py-3 leading-relaxed sm:h-72")}
              />
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button type="button" onClick={() => analyse(annonce)} disabled={annonce.trim().length < 20} className="av-cta inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                  <Sparkles className="h-4 w-4" aria-hidden="true" /> Remplir ma fiche
                </button>
                {annonce ? (
                  <button type="button" onClick={() => { setAnnonce(""); document.getElementById("annonce")?.focus() }} className="h-12 rounded-full px-4 font-semibold av-ink-soft underline underline-offset-4 hover:text-amber-800">Effacer le texte</button>
                ) : (
                  <button type="button" onClick={showSheet} className="h-12 rounded-full px-4 font-semibold av-ink-soft underline underline-offset-4 hover:text-amber-800">Remplir sans texte</button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── La fiche ── */}
      {open && (
        <section aria-labelledby="fiche-titre" className="border-t border-[#eee4d6] bg-[#f8f1e6] py-12 lg:py-16">
          <form onSubmit={submit} noValidate className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
            <div className="lg:col-span-12">
              <h2 id="fiche-titre" ref={sheet} tabIndex={-1} className="scroll-mt-32 font-display text-3xl font-semibold tracking-tight focus:outline-none sm:text-4xl">{read === null ? "Votre offre" : "Voici ce que nous avons compris"}</h2>
              <p role="status" className="mt-2 max-w-2xl leading-relaxed av-ink-soft">
                {read === null ? "Remplissez ce que vous savez : notre équipe vous demandera le reste." : `${read} champs remplis. Relisez, corrigez si besoin, puis envoyez.`}
              </p>
            </div>

            <div className="min-w-0 space-y-6 lg:col-span-8">
              <Card icon={BriefcaseBusiness} title="Le poste">
                {field("titre", { required: true, wide: true, placeholder: "Exemple : Comptable" })}
                {field("entreprise", { placeholder: "Nom de l'employeur" })}
                {field("localisation", { placeholder: "Ville, pays" })}
                {field("domaine", { options: DOMAINES })}
                {field("typePoste", { options: TYPES_POSTE })}
              </Card>
              <Card icon={FileText} title="Conditions et niveau">
                {field("typeContrat", { options: TYPES_CONTRAT })}
                {field("salaire", { max: 120, placeholder: "Exemple : 150 000 FCFA par mois" })}
                {field("anneesExperience", { options: EXPERIENCES })}
                {field("niveauEtudes", { options: ETUDES })}
                {field("niveau", { options: NIVEAUX })}
                {field("dateLimite", { type: "date", min: new Date().toISOString().slice(0, 10) })}
                {field("candidature", { wide: true, max: 300, placeholder: "E-mail, lien, téléphone ou adresse", hint: "Visible par les candidats." })}
              </Card>
              <Card icon={PenLine} title="Contenu de l'offre" text="Une ligne par tâche ou par exigence.">
                {field("description", { required: true, wide: true, rows: 8, max: 10000, placeholder: "Missions, horaires, avantages…" })}
                {field("profil", { wide: true, rows: 4, max: 4000, placeholder: "Diplôme, expérience, qualités attendues…" })}
              </Card>
              <Card icon={UserRound} title="Pour vous répondre" text="Ces informations ne sont jamais publiées.">
                {field("noms", { required: true, wide: true, autoComplete: "name", placeholder: "Nom et prénom" })}
                {field("mailpro", { type: "email", inputMode: "email", autoComplete: "email", placeholder: "vous@exemple.com", hint: "E-mail ou téléphone : l'un des deux suffit." })}
                {field("numero", { type: "tel", inputMode: "tel", max: 40, autoComplete: "tel", placeholder: "+225 07 00 00 00 00" })}
              </Card>

              <div className="rounded-[1.5rem] border border-[#ecdfcf] bg-white p-5 sm:p-7">
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={enAvant} onChange={(e) => setEnAvant(e.target.checked)} className="h-5 w-5 accent-amber-700" />
                  <span>Je souhaite que mon offre soit mise en avant</span>
                </label>
                <div role="alert">{failure && <p className="mt-4 flex gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> {failure}</p>}</div>
                <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                  <label htmlFor="site-web">Ne pas remplir</label>
                  <input id="site-web" name="siteWeb" type="text" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" ref={trap} />
                </div>
                <button type="submit" disabled={sending} className="av-cta mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-full px-6 text-lg font-semibold text-white disabled:cursor-wait disabled:opacity-70">
                  {sending ? <><Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Envoi en cours</> : <><Send className="h-5 w-5" aria-hidden="true" /> Envoyer mon offre</>}
                </button>
                <p className="mt-4 flex items-center justify-center gap-2 text-sm font-medium av-ink-soft"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" /> Envoi protégé contre les robots par reCAPTCHA.</p>
                <p className="mt-2 text-center text-sm leading-relaxed av-muted">
                  Votre offre arrive d&apos;abord chez notre équipe. Elle l&apos;analyse, puis vous contacte. Voir la <Link href="/politique" className="font-semibold text-amber-800 underline underline-offset-4">politique de confidentialité</Link>.
                </p>
              </div>
            </div>

            {/* Où en est la fiche */}
            <aside aria-label="Où en est votre fiche" className="row-start-2 lg:col-span-4 lg:row-start-auto">
              <div className="rounded-[1.5rem] bg-[#2a1d12] p-5 text-[#f5ebdf] sm:p-6 lg:sticky lg:top-[calc(var(--av-promo-h)+6rem)] lg:max-h-[calc(100vh-var(--av-promo-h)-7rem)] lg:overflow-y-auto">
                <p className="flex items-baseline justify-between gap-3"><span className="font-display text-lg font-semibold">Votre fiche</span><span className="text-sm text-[#dccbb8]">{filled} sur {OFFER_KEYS.length}</span></p>
                <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(filled / OFFER_KEYS.length) * 100}%` }} /></div>
                {[{ title: "À compléter si vous le savez", keys: missing }, { title: "Déduit, à vérifier", keys: toCheck }].map(({ title, keys }) => keys.length > 0 && (
                  <div key={title} className="mt-5">
                    <p className="text-sm font-semibold text-amber-300">{title}</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {keys.map((k) => <li key={k}><button type="button" onClick={() => goTo(k)} className="min-h-10 rounded-full border border-white/20 px-3.5 text-sm transition-colors hover:border-amber-300 hover:text-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">{LABELS[k]}</button></li>)}
                    </ul>
                  </div>
                ))}
                {notes.length > 0 && (
                  <div className="mt-5 border-t border-white/10 pt-5">
                    <p className="text-sm font-semibold text-amber-300">À éclaircir</p>
                    <ul className="mt-2 space-y-2.5 text-sm leading-relaxed text-[#eadccb]">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
                  </div>
                )}
                {missing.length === 0 && toCheck.length === 0 && notes.length === 0 && <p className="mt-5 flex gap-2 text-sm"><Check className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" /> Votre fiche est complète.</p>}
              </div>
            </aside>
          </form>
        </section>
      )}

      <section className="border-t border-[#eee4d6] bg-white py-10">
        <p className="mx-auto max-w-3xl px-4 text-center leading-relaxed av-ink-soft">
          Vous recrutez souvent ? Un compte vérifié sur ArtiVisio Pro vous permet de publier et de suivre les candidatures. <Link href="/recruteurs" className="font-semibold text-amber-800 underline underline-offset-4 hover:text-amber-900">Découvrir l&apos;espace recruteur</Link>
        </p>
      </section>

      <ReCAPTCHA sitekey={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY!} size="invisible" ref={captcha} />
    </div>
  )
}
