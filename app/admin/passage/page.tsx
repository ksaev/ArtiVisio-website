"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { Loader2 } from "lucide-react"
import { PRO_URL } from "@/lib/site"

// Arrivée depuis l'administration centrale. Le code est dans le fragment (#…) : il n'est jamais envoyé
// dans une adresse ni dans les journaux du serveur, et il est effacé de la barre d'adresse aussitôt lu.
export default function AdminPassage() {
  const started = useRef(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const code = window.location.hash.slice(1)
    window.history.replaceState(null, "", window.location.pathname)
    if (!code) return setError("Aucun code de passage. Ouvrez artivisio.com depuis l'administration centrale.")
    fetch("/api/control/centrale/passage", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    })
      .then(async (res) => {
        if (res.ok) return window.location.replace("/admin/dashboard")
        setError((await res.json().catch(() => null))?.message ?? "Connexion impossible.")
      })
      .catch(() => setError("Connexion impossible. Vérifiez votre réseau."))
  }, [])

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f3ee] px-4 text-center text-[#2b2016]">
      <div className="w-full max-w-sm">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#1f150d]">
          <Image src="/artivisio/svg/logo-monogram.svg" alt="" width={28} height={28} className="h-7 w-7" />
        </span>
        <h1 className="mt-6 font-display text-2xl font-semibold">{error ? "Passage impossible" : "Ouverture de votre session"}</h1>
        {error ? (
          <>
            <p role="alert" className="mt-3 text-sm text-[#7a6554]">{error}</p>
            <a href={`${PRO_URL}/centrale`} className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-amber-700 px-6 font-semibold text-white hover:bg-amber-800">
              Revenir à la centrale
            </a>
          </>
        ) : (
          <p role="status" className="mt-3 flex items-center justify-center gap-2 text-sm text-[#7a6554]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Vérification de votre accès…
          </p>
        )}
      </div>
    </div>
  )
}
