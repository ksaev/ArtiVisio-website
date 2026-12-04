"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { Bell, Loader2, Sparkles, Wand2 } from "lucide-react"
import countries from "@/data/countries_full.json"
import sectors from "@/data/sectors.json"
import { cn } from "@/lib/utils"
import { adminFetch, useNotice } from "./admin-shell"

export const CONTRACT_TYPES = ["CDI", "CDD", "CDDI", "Stage", "Freelance", "Consultant", "Volontariat", "Non precisé"]

export type OfferFormValues = {
  title: string
  company: string
  location: string
  countryId: string
  salary: string
  type: string
  sector: string
  expire: string // AAAA-MM-JJ
  mail: string
  link: string
  description: string
  requirements: string
}

export const EMPTY_OFFER: OfferFormValues = {
  title: "",
  company: "",
  location: "",
  countryId: "ci",
  salary: "",
  type: "",
  sector: "",
  expire: "",
  mail: "",
  link: "",
  description: "",
  requirements: "",
}

const input =
  "h-11 w-full rounded-xl border border-[#e7dccf] bg-white px-3.5 text-[0.95rem] focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"

export default function OfferForm({ mode, id, initial }: { mode: "create" | "edit"; id?: number; initial: OfferFormValues }) {
  const router = useRouter()
  const notify = useNotice()
  const [v, setV] = useState<OfferFormValues>(initial)
  const [raw, setRaw] = useState("")
  const [busy, setBusy] = useState<null | "save" | "parse" | "ai">(null)
  const [notifySubscribers, setNotifySubscribers] = useState(true)
  const [errors, setErrors] = useState<Partial<Record<keyof OfferFormValues, string>>>({})

  const set = (k: keyof OfferFormValues, value: string) => {
    setV((s) => ({ ...s, [k]: value }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }

  const validate = () => {
    const e: typeof errors = {}
    if (!v.title.trim()) e.title = "Titre obligatoire"
    if (!v.company.trim()) e.company = "Entreprise obligatoire"
    if (!v.countryId) e.countryId = "Choisissez un pays"
    if (!v.sector) e.sector = "Choisissez un secteur"
    if (!v.expire) e.expire = "Date limite obligatoire"
    else if (mode === "create" && new Date(v.expire) < new Date(new Date().toDateString())) e.expire = "La date limite est déjà passée"
    if (!v.description.trim()) e.description = "Description obligatoire"
    if (!v.mail.trim() && !v.link.trim()) e.mail = "Indiquez un e-mail ou un lien de candidature"
    if (v.link.trim() && !/^https?:\/\//i.test(v.link.trim())) e.link = "Le lien doit commencer par https://"
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const fill = (p: Partial<OfferFormValues>) =>
    setV((s) => ({
      ...s,
      ...Object.fromEntries(Object.entries(p).filter(([, val]) => typeof val === "string" && val.trim())),
    }))

  const parse = async (kind: "parse" | "ai") => {
    if (!raw.trim()) return notify("error", "Collez d'abord le texte de l'offre.")
    setBusy(kind)
    try {
      if (kind === "parse") {
        const res = await adminFetch("/api/parse-structured-offer", { method: "POST", body: JSON.stringify({ text: raw }) })
        const json = await res.json()
        if (!res.ok || !json.success) throw new Error()
        const d = json.data ?? {}
        fill({ ...d, type: CONTRACT_TYPES.includes(d.type) ? d.type : "" })
      } else {
        const res = await adminFetch("/api/ai/parse-offer", { method: "POST", body: JSON.stringify({ text: raw }) })
        const json = await res.json()
        if (!res.ok || !json.result) throw new Error(json.error)
        const d = JSON.parse(json.result)
        const sector = sectors.find((s) => s.id !== "all" && d.sector && s.label.toLowerCase().includes(String(d.sector).toLowerCase()))
        fill({ ...d, type: CONTRACT_TYPES.includes(d.type) ? d.type : "", sector: sector?.id ?? "" })
      }
      notify("success", "Champs remplis : relisez avant de publier.")
    } catch (e) {
      notify("error", e instanceof Error && e.message ? e.message : "Analyse impossible.")
    } finally {
      setBusy(null)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy || !validate()) return
    setBusy("save")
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
      router.push("/admin/dashboard")
    } catch (err) {
      notify("error", err instanceof Error && err.message ? err.message : "Enregistrement impossible.")
      setBusy(null)
    }
  }

  const sectorName = sectors.find((s) => s.id === v.sector)?.label
  const countryName = countries.find((c) => c.id === v.countryId)?.label

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 xl:grid-cols-[1fr_22rem]">
      <div className="space-y-6">
        {/* Assistant de saisie */}
        <section className="rounded-2xl border border-dashed border-[#dccbb8] bg-[#fbf8f4] p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <Wand2 className="h-4 w-4 text-amber-700" /> Partir d&apos;une annonce existante
          </h2>
          <p className="mt-1 text-sm text-[#7a6554]">Collez le texte brut : les champs sont remplis automatiquement, vous relisez ensuite.</p>
          <textarea
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            rows={4}
            placeholder="Collez ici le texte de l'offre…"
            className="mt-3 w-full rounded-xl border border-[#e7dccf] bg-white p-3 text-sm focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => parse("parse")} disabled={!!busy} className="inline-flex h-10 items-center gap-2 rounded-full bg-[#2b2016] px-4 text-sm font-semibold text-white disabled:opacity-50">
              {busy === "parse" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />} Remplir automatiquement
            </button>
            <button type="button" onClick={() => parse("ai")} disabled={!!busy} className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-[#2b2016] ring-1 ring-[#dccbb8] hover:ring-amber-600 disabled:opacity-50">
              {busy === "ai" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-amber-700" />} Analyse IA
            </button>
          </div>
        </section>

        {/* Poste */}
        <Fieldset legend="Le poste">
          <Field label="Intitulé du poste" required error={errors.title} className="sm:col-span-2">
            <input className={input} value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={200} placeholder="Ex. Chargé·e de communication" />
          </Field>
          <Field label="Entreprise" required error={errors.company}>
            <input className={input} value={v.company} onChange={(e) => set("company", e.target.value)} maxLength={200} />
          </Field>
          <Field label="Secteur" required error={errors.sector}>
            <select className={input} value={v.sector} onChange={(e) => set("sector", e.target.value)}>
              <option value="">Choisir…</option>
              {sectors.filter((s) => s.id !== "all").map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Type de contrat">
            <select className={input} value={v.type} onChange={(e) => set("type", e.target.value)}>
              <option value="">Non précisé</option>
              {CONTRACT_TYPES.filter((t) => t !== "Non precisé").map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Rémunération" hint="Laisser vide si non communiquée">
            <input className={input} value={v.salary} onChange={(e) => set("salary", e.target.value)} maxLength={120} placeholder="Ex. 350 000 FCFA / mois" />
          </Field>
        </Fieldset>

        {/* Lieu et date */}
        <Fieldset legend="Lieu et calendrier">
          <Field label="Ville / lieu">
            <input className={input} value={v.location} onChange={(e) => set("location", e.target.value)} maxLength={200} placeholder="Abidjan" />
          </Field>
          <Field label="Pays" required error={errors.countryId}>
            <select className={input} value={v.countryId} onChange={(e) => set("countryId", e.target.value)}>
              <option value="">Choisir…</option>
              {countries.filter((c) => c.id !== "all").map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Date limite de candidature" required error={errors.expire}>
            <input type="date" className={input} value={v.expire} onChange={(e) => set("expire", e.target.value)} />
          </Field>
        </Fieldset>

        {/* Candidature */}
        <Fieldset legend="Candidature" hint="Au moins un des deux. L'e-mail est visible publiquement sur l'offre.">
          <Field label="E-mail de candidature" error={errors.mail}>
            <input type="email" className={input} value={v.mail} onChange={(e) => set("mail", e.target.value)} maxLength={254} placeholder="recrutement@entreprise.com" />
          </Field>
          <Field label="Lien de candidature" error={errors.link}>
            <input type="url" className={input} value={v.link} onChange={(e) => set("link", e.target.value)} maxLength={2000} placeholder="https://" />
          </Field>
        </Fieldset>

        {/* Contenu */}
        <Fieldset legend="Contenu de l'annonce">
          <Field label="Description du poste" required error={errors.description} className="sm:col-span-2">
            <textarea className={cn(input, "h-auto py-3 leading-relaxed")} rows={9} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={10000} />
          </Field>
          <Field label="Profil recherché" hint="Une exigence par ligne" className="sm:col-span-2">
            <textarea className={cn(input, "h-auto py-3 leading-relaxed")} rows={6} value={v.requirements} onChange={(e) => set("requirements", e.target.value)} maxLength={10000} />
          </Field>
        </Fieldset>
      </div>

      {/* Aperçu et publication */}
      <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
        <section className="rounded-2xl border border-[#e7dccf] bg-white p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-800">Aperçu</p>
          <p className="mt-3 text-sm font-semibold">{v.company || "Entreprise"}</p>
          <p className="mt-1 font-display text-xl font-semibold leading-snug">{v.title || "Intitulé du poste"}</p>
          <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
            {[v.location && countryName ? `${v.location}, ${countryName}` : countryName, v.type, v.salary, sectorName].filter(Boolean).map((t) => (
              <span key={t} className="rounded-full bg-[#f6efe5] px-2.5 py-1 text-[#5c4a3c]">{t}</span>
            ))}
          </div>
          {v.expire && <p className="mt-3 text-xs text-[#7a6554]">Date limite : {new Date(v.expire).toLocaleDateString("fr-FR")}</p>}
        </section>

        <section className="rounded-2xl border border-[#e7dccf] bg-white p-5">
          {mode === "create" && (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={notifySubscribers} onChange={(e) => setNotifySubscribers(e.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-700" />
              <span>
                <span className="flex items-center gap-1.5 font-semibold"><Bell className="h-3.5 w-3.5" /> Notifier les abonnés</span>
                <span className="text-[#7a6554]">Notification push envoyée à la publication.</span>
              </span>
            </label>
          )}
          <button type="submit" disabled={!!busy} className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-700 font-semibold text-white hover:bg-amber-800 disabled:opacity-60">
            {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "create" ? "Publier l'offre" : "Enregistrer les modifications"}
          </button>
          <button type="button" onClick={() => router.push("/admin/dashboard")} className="mt-2 h-10 w-full rounded-full text-sm font-semibold text-[#5c4a3c] hover:bg-[#f7f3ee]">
            Annuler
          </button>
          <p className="mt-3 text-xs leading-relaxed text-[#7a6554]">
            Publiée, l&apos;offre apparaît sur artivisio.com et est transmise à ArtiVisio Pro à sa prochaine synchronisation.
          </p>
        </section>
      </aside>
    </form>
  )
}

function Fieldset({ legend, hint, children }: { legend: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-[#e7dccf] bg-white p-5">
      <legend className="sr-only">{legend}</legend>
      <p className="font-semibold">{legend}</p>
      {hint && <p className="mt-0.5 text-sm text-[#7a6554]">{hint}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

function Field({ label, required, hint, error, className, children }: { label: string; required?: boolean; hint?: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={cn("block", className)}>
      <span className="text-sm font-medium">
        {label} {required && <span className="text-amber-700" aria-hidden="true">*</span>}
      </span>
      <span className="mt-1.5 block">{children}</span>
      {error ? <span role="alert" className="mt-1 block text-xs font-medium text-red-700">{error}</span> : hint ? <span className="mt-1 block text-xs text-[#a8927c]">{hint}</span> : null}
    </label>
  )
}
