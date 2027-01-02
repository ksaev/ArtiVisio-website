"use client"

import Image from "next/image"
import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowRight, X } from "lucide-react"
import { PRO_DASHBOARD_URL } from "@/lib/site"
import { useProPrices } from "@/components/home/pro-prices"
import { PRO_APPLY, PRO_PREPARE, PRO_PRICE, PRO_PROMISES, type ProFeature } from "./pro-offer"

// Annonce ArtiVisio Pro : fenêtre affichée à chaque consultation de l'accueil (demande de la
// direction, 01/12/2026), quelques secondes après l'arrivée pour ne pas couvrir le premier écran.
// Fermeture par le bouton, « Plus tard », Échap ou un clic à côté ; le focus revient où il était.
// Chaque fonction citée existe dans la V2 (app/dashboard/* : simulateur, pitch, attestations,
// profil-public, lettres, offres, entreprises, candidatures). Aucun chiffre ni résultat promis.

const DELAY_MS = 4000

const groups: { label: string; items: ProFeature[] }[] = [
  { label: "Créer et partager", items: PRO_PROMISES },
  { label: "S'entraîner et prouver", items: PRO_PREPARE },
  { label: "Postuler", items: PRO_APPLY },
]

export default function ProAnnouncement() {
  const prices = useProPrices()
  const [open, setOpen] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const t = window.setTimeout(() => {
      returnFocus.current = document.activeElement as HTMLElement | null
      setOpen(true)
    }, DELAY_MS)
    return () => window.clearTimeout(t)
  }, [])

  const close = useCallback(() => {
    setOpen(false)
    returnFocus.current?.focus?.()
  }, [])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    dialogRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close()
      if (e.key !== "Tab" || !dialogRef.current) return
      const items = dialogRef.current.querySelectorAll<HTMLElement>("a[href], button")
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener("keydown", onKey)
    }
  }, [open, close])

  let n = 0

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="pro-announcement"
          className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <div aria-hidden="true" onClick={close} className="absolute inset-0 bg-[#1a0d05]/60 backdrop-blur-[3px]" />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pro-announcement-title"
            aria-describedby="pro-announcement-desc"
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="av-pro-poster relative isolate flex max-h-[94vh] w-full max-w-[62rem] flex-col overflow-hidden rounded-t-[1.75rem] text-white sm:max-h-[96vh] sm:rounded-[2rem]"
          >
            <div aria-hidden="true" className="av-pro-grain absolute inset-0 -z-10" />
            <div aria-hidden="true" className="av-pro-beam absolute -left-40 -top-48 -z-10 h-[30rem] w-[30rem] rounded-full" />
            <Image
              src="/artivisio/svg/logo-monogram-white.svg"
              alt=""
              aria-hidden="true"
              width={420}
              height={420}
              className="pointer-events-none absolute -bottom-20 -left-16 -z-10 h-72 w-72 opacity-[0.05]"
            />

            <button
              type="button"
              onClick={close}
              data-autofocus
              aria-label="Fermer l'annonce"
              className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#fff8ee]/10 text-[#fff8ee] ring-1 ring-[#fff8ee]/20 transition-colors hover:bg-[#fff8ee]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden [scrollbar-width:none]">
              <div className="grid gap-4 px-5 pb-4 pt-5 sm:gap-7 sm:pb-5 sm:px-8 sm:pt-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-9 lg:px-9 lg:py-8">
                {/* Message, offre, appel à l'action */}
                <div className="flex flex-col">
                  <p className="flex items-center gap-2.5 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-amber-200">
                    <Image src="/artivisio/svg/logo-monogram-white.svg" alt="" width={24} height={24} className="h-6 w-6" />
                    Nouveau · ArtiVisio Pro
                  </p>

                  <h2
                    id="pro-announcement-title"
                    className="mt-4 pr-10 text-[1.6rem] font-black uppercase leading-[0.95] tracking-[-0.03em] text-[#fff8ee] sm:mt-5 sm:text-[2.2rem] lg:pr-0"
                  >
                    Entraînez-vous face au recruteur. <span className="text-amber-300">Prouvez-le.</span>
                  </h2>
                  <p id="pro-announcement-desc" className="mt-4 hidden text-[0.95rem] leading-relaxed text-[#f3e2cf] lg:block">
                    Votre CV créé rapidement, transformé en portfolio en moins de 5 minutes, et vos documents avec vous,
                    partout, à partager en un clic.
                  </p>

                  {/* Offre */}
                  <div className="mt-4 grid grid-cols-2 rounded-2xl bg-[#1f0e05]/35 ring-1 ring-[#fff8ee]/10 sm:mt-6">
                    <div className="px-4 py-3">
                      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-amber-200">Essentiel</p>
                      <p className="mt-0.5 text-lg font-black text-white">Gratuit</p>
                    </div>
                    <div className="border-l border-[#fff8ee]/10 px-4 py-3">
                      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-amber-200">Premium</p>
                      <p className="mt-0.5 whitespace-nowrap text-white">
                        <span className="text-lg font-black tabular-nums">{prices.month}</span>
                        <span className="text-xs text-[#e6cdb3]"> {PRO_PRICE.period}</span>
                      </p>
                      {prices.usdMonth && <p className="text-xs text-[#e6cdb3]">{prices.usdMonth}</p>}
                    </div>
                    <p className="col-span-2 hidden border-t border-[#fff8ee]/10 px-4 py-2 text-[0.7rem] text-[#e6cdb3] sm:block">
                      Ou {prices.year} par an{prices.usdYear ? ` (${prices.usdYear})` : ""} · sans prélèvement automatique
                    </p>
                  </div>

                  <div className="mt-auto hidden flex-wrap items-center gap-x-5 gap-y-2 pt-6 lg:flex">
                    <Cta />
                    <Later onClick={close} />
                  </div>
                </div>

                {/* Fonctions classées en trois temps : lignes détaillées (tablette, ordinateur), tuiles compactes (téléphone) */}
                <div className="flex flex-col gap-2 sm:gap-3 lg:justify-center lg:border-l lg:border-[#fff8ee]/10 lg:pl-9">
                  {groups.map((g) => (
                    <div key={g.label}>
                      <p className="hidden items-center gap-3 text-[0.64rem] font-bold uppercase tracking-[0.2em] text-amber-300 sm:flex">
                        {g.label}
                        <span aria-hidden="true" className="h-px flex-1 bg-amber-300/20" />
                      </p>
                      <ul className="grid grid-cols-3 gap-2 sm:mt-2 sm:grid-cols-1 sm:gap-1.5">
                        {g.items.map(({ icon: Icon, title, short, detail }) => {
                          const i = n++
                          return (
                            <motion.li
                              key={title}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.35, delay: 0.15 + i * 0.04 }}
                              className="flex flex-col gap-1.5 rounded-xl bg-[#fff8ee]/[0.06] p-2 ring-1 ring-[#fff8ee]/[0.08] transition-colors hover:bg-[#fff8ee]/[0.1] sm:flex-row sm:items-center sm:gap-3 sm:px-3 sm:py-1.5"
                            >
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-amber-400 to-[#b45309] sm:h-8 sm:w-8 sm:rounded-lg">
                                <Icon className="h-3.5 w-3.5 text-white sm:h-4 sm:w-4" aria-hidden="true" />
                              </span>
                              <span className="min-w-0 leading-tight">
                                <span className="block text-[0.7rem] font-bold text-[#fff8ee] sm:hidden">{short ?? title}</span>
                                <span className="hidden text-[0.88rem] font-bold text-[#fff8ee] sm:block">{title}</span>
                                <span className="mt-0.5 hidden text-[0.74rem] text-[#e6cdb3] sm:block">{detail}</span>
                              </span>
                            </motion.li>
                          )
                        })}
                      </ul>
                    </div>
                  ))}
                  <p className="text-[0.68rem] text-[#e6cdb3]/80 sm:hidden">Mise en ligne du portfolio (lien, QR code) en option.</p>
                </div>
              </div>
            </div>

            {/* Barre d'action sur mobile et tablette */}
            <div className="flex items-center gap-3 border-t border-[#fff8ee]/10 bg-[#2a1209]/80 px-5 py-3.5 backdrop-blur-md sm:px-8 lg:hidden">
              <Cta className="flex-1 justify-between" />
              <Later onClick={close} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Cta({ className = "" }: { className?: string }) {
  return (
    <a
      href={PRO_DASHBOARD_URL}
      aria-label="Découvrir ArtiVisio Pro"
      className={`av-pro-cta group relative inline-flex min-h-[3.25rem] items-center gap-3 overflow-hidden whitespace-nowrap rounded-full bg-[#fff8ee] pl-6 pr-2 text-sm font-extrabold uppercase tracking-[0.08em] text-[#3b1d0c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-200 ${className}`}
    >
      <span className="sm:hidden">Découvrir</span>
      <span className="hidden sm:inline">Découvrir ArtiVisio Pro</span>
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-[#b45309] text-white transition-transform duration-300 group-hover:rotate-[-45deg]">
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </span>
    </a>
  )
}

function Later({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-12 shrink-0 rounded-full px-3 text-sm font-semibold text-[#f3e2cf] underline decoration-[#fff8ee]/30 underline-offset-4 hover:text-white"
    >
      Plus tard
    </button>
  )
}
