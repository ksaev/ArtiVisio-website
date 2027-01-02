"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { ArrowRight, X } from "lucide-react"
import { PRO_DASHBOARD_URL } from "@/lib/site"
import { useProPrices } from "@/components/home/pro-prices"
import { PRO_PRICE } from "@/components/home/pro-offer"

// Bandeau ArtiVisio Pro, intégré en haut de l'en-tête fixe, sur toutes les pages.
// Hauteur fixe (2.25rem) : la page est décalée d'autant via --av-promo-h (app/globals.css),
// pour ne jamais masquer le contenu. Fermable ; reste fermé le temps de la visite (sessionStorage).
// Messages tirés de components/home/pro-offer.ts (vérifiés dans la V2).

const KEY = "av-pro-banner-closed"

export default function ProBanner() {
  const prices = useProPrices()
  const [closed, setClosed] = useState(false)

  useEffect(() => {
    try {
      if (sessionStorage.getItem(KEY) === "1") setClosed(true)
    } catch {}
  }, [])

  useEffect(() => {
    document.documentElement.toggleAttribute("data-promo-off", closed)
  }, [closed])

  if (closed) return null

  const close = () => {
    setClosed(true)
    try {
      sessionStorage.setItem(KEY, "1")
    } catch {}
  }

  return (
    <div className="av-pro-poster relative isolate h-9 overflow-hidden text-white" role="region" aria-label="Annonce ArtiVisio Pro">
      <div aria-hidden="true" className="av-pro-banner-shine absolute inset-0 -z-10" />
      <div className="container mx-auto flex h-full items-center gap-3 px-4 pr-12 sm:px-6 sm:pr-14 lg:px-8 lg:pr-16">
        <a
          href={PRO_DASHBOARD_URL}
          className="group flex min-w-0 flex-1 items-center justify-center gap-2 text-[0.76rem] sm:gap-2.5 sm:text-[0.82rem]"
        >
          <Image src="/artivisio/svg/logo-monogram-white.svg" alt="" width={18} height={18} className="hidden h-[18px] w-[18px] shrink-0 min-[400px]:block" />
          <span className="hidden shrink-0 rounded-full bg-[#fff8ee]/15 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-amber-200 sm:inline">
            Nouveau
          </span>
          <span className="truncate">
            <strong className="font-extrabold">ArtiVisio Pro</strong>
            <span className="text-[#f3e2cf]">
              <span className="sm:hidden"> · portfolio en moins de 5 min</span>
              <span className="hidden sm:inline lg:hidden"> : votre CV créé rapidement, en portfolio en moins de 5 min</span>
              <span className="hidden lg:inline">
                {" "}: votre CV créé rapidement, en portfolio en moins de 5 min, vos documents partout.
              </span>
            </span>
            <span className="hidden text-amber-200 xl:inline"> Gratuit · Premium dès {prices.month} {PRO_PRICE.period}{prices.usdMonth ? ` (${prices.usdMonth})` : ""}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-bold underline decoration-[#fff8ee]/40 underline-offset-4 group-hover:decoration-white">
            <span className="hidden sm:inline">Découvrir</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </a>
      </div>
      <button
        type="button"
        onClick={close}
        aria-label="Fermer l'annonce ArtiVisio Pro"
        className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#fff8ee]/80 transition-colors hover:bg-[#fff8ee]/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200 sm:right-3"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
