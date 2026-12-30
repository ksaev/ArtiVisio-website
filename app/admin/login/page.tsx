"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { Eye, EyeOff, Loader2, Lock, ShieldCheck } from "lucide-react"

// Connexion administrateur. Protection côté serveur : 5 essais par compte et 10 par adresse IP
// toutes les 15 minutes, réponse identique que le compte existe ou non, cookie __Host- httpOnly.
export default function AdminLogin() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expired, setExpired] = useState(false)
  const [centrale, setCentrale] = useState<string | null>(null)

  useEffect(() => {
    setExpired(new URLSearchParams(window.location.search).has("expired"))
    // Lien vers la centrale : proposé seulement si la liaison est configurée.
    fetch("/api/control/authentification", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCentrale(typeof d?.centrale === "string" ? d.centrale : null))
      .catch(() => {})
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/control/authentification", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      if (res.ok) {
        setPassword("")
        window.location.replace("/admin/dashboard")
        return
      }
      const data = await res.json().catch(() => null)
      setError(data?.message || "Connexion impossible.")
    } catch {
      setError("Connexion impossible. Vérifiez votre réseau.")
    }
    setBusy(false)
  }

  return (
    <div className="grid min-h-screen bg-[#f7f3ee] lg:grid-cols-2">
      {/* Panneau de marque */}
      <div className="relative hidden overflow-hidden bg-[#1f150d] p-12 text-[#f5ebdf] lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-amber-600/25 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Image src="/artivisio/svg/logo-monogram.svg" alt="" width={36} height={36} className="h-9 w-9" />
          <span className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-300/90">Administration</span>
        </div>
        <div className="relative">
          <h1 className="font-display text-5xl font-semibold leading-tight">
            Les offres d&apos;ArtiVisio,
            <br />
            <span className="text-amber-400">en un seul endroit.</span>
          </h1>
          <p className="mt-5 max-w-md text-[#d9c7b3]">
            Publication, suivi et clôture des offres d&apos;emploi diffusées sur artivisio.com et ArtiVisio Pro.
          </p>
        </div>
        <p className="relative flex items-center gap-2 text-sm text-[#a8927c]">
          <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" /> Accès réservé. Chaque connexion est journalisée.
        </p>
      </div>

      {/* Formulaire */}
      <div className="flex items-center justify-center px-4 py-12">
        <form onSubmit={submit} className="w-full max-w-sm" noValidate>
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1f150d]">
              <Image src="/artivisio/svg/logo-monogram.svg" alt="" width={22} height={22} className="h-5 w-5" />
            </span>
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-800">Administration</span>
          </div>
          <h2 className="mt-6 font-display text-3xl font-semibold text-[#2b2016] lg:mt-0">Connexion</h2>
          <p className="mt-1 text-sm text-[#7a6554]">Identifiez-vous pour accéder au tableau de bord.</p>

          {expired && !error && (
            <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Votre session a expiré. Reconnectez-vous.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </p>
          )}

          <label className="mt-6 block">
            <span className="text-sm font-medium text-[#2b2016]">E-mail</span>
            <input
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 h-12 w-full rounded-xl border border-[#e7dccf] bg-white px-4 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
            />
          </label>
          <label className="mt-4 block">
            <span className="text-sm font-medium text-[#2b2016]">Mot de passe</span>
            <span className="relative mt-1.5 block">
              <input
                type={show ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 w-full rounded-xl border border-[#e7dccf] bg-white px-4 pr-12 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-600/20"
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#7a6554] hover:bg-[#f7f3ee]"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </span>
          </label>

          <button
            type="submit"
            disabled={busy || !email || !password}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-amber-700 font-semibold text-white hover:bg-amber-800 disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />} Se connecter
          </button>
          {centrale && (
            <a href={centrale} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-amber-900 ring-1 ring-[#e7dccf] hover:bg-white">
              Passer par l&apos;administration centrale
            </a>
          )}
          <p className="mt-6 text-center text-xs text-[#a8927c]">Session de 2 heures · 5 essais par 15 minutes</p>
        </form>
      </div>
    </div>
  )
}
