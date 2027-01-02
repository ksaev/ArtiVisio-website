"use client"

import Image from "next/image"
import { motion } from "framer-motion"
import { ArrowRight, Award, Brain, QrCode } from "lucide-react"
import { PRO_DASHBOARD_URL, PRO_URL } from "@/lib/site"
import { useProPrices } from "@/components/home/pro-prices"
import { PRO_FEATURES, PRO_PRICE } from "./pro-offer"

// Affiche de campagne ArtiVisio Pro (accueil, juste après le hero), aux couleurs de la marque :
// cuivre brûlé et ambre sur papier crème. Les objets du visuel (CV, attestation, partage du
// portfolio, simulateur) reprennent des fonctions réelles de la V2 (voir ./pro-offer.ts).

const ease = [0.22, 1, 0.36, 1] as const

export default function ProPoster() {
  const prices = useProPrices()
  return (
    <section aria-labelledby="pro-poster-title" className="bg-[#fcfaf6] pb-12 pt-2 sm:pb-14 lg:pb-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.985 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease }}
          className="av-pro-poster relative isolate overflow-hidden rounded-[1.75rem] text-white sm:rounded-[2.25rem]"
        >
          <div aria-hidden="true" className="av-pro-grain absolute inset-0 -z-10" />
          <div aria-hidden="true" className="av-pro-beam absolute -right-32 -top-48 -z-10 h-[36rem] w-[36rem] rounded-full" />
          <Image
            src="/artivisio/svg/logo-monogram-white.svg"
            alt=""
            aria-hidden="true"
            width={520}
            height={520}
            className="pointer-events-none absolute -bottom-24 -left-20 -z-10 h-[22rem] w-[22rem] opacity-[0.05]"
          />

          <div className="grid items-center gap-10 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-12 lg:gap-6 lg:px-14 lg:py-10">
            {/* Message */}
            <div className="lg:col-span-7">
              <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-amber-200 sm:tracking-[0.22em]">
                <Image src="/artivisio/svg/logo-monogram-white.svg" alt="" width={28} height={28} className="h-7 w-7" />
                ArtiVisio Pro
                <span aria-hidden="true" className="hidden h-px w-8 bg-amber-200/50 sm:block" />
                <span className="hidden sm:block">Votre espace carrière</span>
              </p>

              <h2
                id="pro-poster-title"
                className="mt-5 text-[2.05rem] font-black uppercase leading-[0.95] tracking-[-0.035em] text-[#fff8ee] min-[400px]:text-[2.4rem] sm:text-[3.4rem] lg:text-[3.2rem] xl:text-[3.7rem]"
              >
                Ta carrière <span className="whitespace-nowrap">mérite mieux</span>{" "}
                <span className="whitespace-nowrap">
                  qu&apos;un{" "}
                  <span className="relative inline-block text-[#fff8ee]/45">
                    simple CV
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 300 40"
                      preserveAspectRatio="none"
                      className="absolute left-[-4%] top-1/2 h-[0.5em] w-[108%] -translate-y-1/2"
                    >
                      <motion.path
                        d="M4 26 C 90 12, 200 10, 296 16"
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="7"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        whileInView={{ pathLength: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.9, delay: 0.7, ease: [0.65, 0, 0.35, 1] }}
                      />
                    </svg>
                  </span>
                  <span className="text-amber-400">.</span>
                </span>
              </h2>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#f3e2cf] sm:text-lg lg:text-base">
                Découvrez ArtiVisio Pro, votre espace numérique pour organiser votre parcours professionnel,
                valoriser vos compétences et mieux préparer vos opportunités.
              </p>

              <ul className="mt-6 grid gap-x-7 gap-y-3.5 sm:grid-cols-2">
                {PRO_FEATURES.map(({ icon: Icon, title, detail }, i) => (
                  <motion.li
                    key={title}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: 0.25 + i * 0.07, ease }}
                    className="flex items-center gap-3 sm:items-start"
                  >
                    <span className="flex h-8 w-8 shrink-0 sm:mt-0.5 items-center justify-center rounded-lg bg-[#fff8ee]/10 ring-1 ring-amber-300/35">
                      <Icon className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    </span>
                    <span className="leading-snug">
                      <span className="block text-[0.95rem] font-bold text-[#fff8ee]">{title}</span>
                      <span className="mt-0.5 hidden text-[0.8rem] text-[#e6cdb3] sm:block">{detail}</span>
                    </span>
                  </motion.li>
                ))}
              </ul>

              {/* Offre + appel à l'action */}
              <div className="mt-7 flex flex-col gap-6 border-t border-[#fff8ee]/15 pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:flex-nowrap lg:items-start lg:justify-start lg:gap-x-10">
                <div>
                  <p className="text-sm font-semibold text-amber-200">{PRO_PRICE.free}</p>
                  <p className="mt-1 whitespace-nowrap text-[#f3e2cf]">
                    Premium dès{" "}
                    <span className="whitespace-nowrap text-2xl font-black tabular-nums tracking-tight text-white">{prices.month}</span>
                    <span className="text-[#e6cdb3]"> {PRO_PRICE.period}</span>
                  </p>
                  {prices.usdMonth && <p className="mt-0.5 text-sm text-[#e6cdb3]">{prices.usdMonth} {PRO_PRICE.period}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:flex-col lg:items-start lg:gap-2">
                  <a
                    href={PRO_DASHBOARD_URL}
                    className="av-pro-cta group relative inline-flex h-14 items-center gap-3 overflow-hidden whitespace-nowrap rounded-full bg-[#fff8ee] pl-6 pr-2 text-sm font-extrabold uppercase tracking-[0.08em] text-[#3b1d0c] transition-transform duration-300 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-200"
                  >
                    Découvrir ArtiVisio Pro
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-[#b45309] text-white transition-transform duration-300 group-hover:translate-x-0.5 group-hover:rotate-[-45deg]">
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </a>
                  <a
                    href={PRO_URL}
                    className="text-sm font-semibold text-[#f3e2cf] underline decoration-[#fff8ee]/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white lg:pl-6"
                  >
                    En savoir plus
                  </a>
                </div>
              </div>
            </div>

            {/* Visuel : le dossier du membre (CV, attestation, portfolio partagé, simulateur) */}
            <div aria-hidden="true" className="relative mx-auto hidden h-[460px] w-full max-w-[460px] lg:col-span-5 lg:block">
              <motion.div
                initial={{ opacity: 0, rotate: -2, y: 20 }}
                whileInView={{ opacity: 1, rotate: -7, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, delay: 0.15, ease }}
                className="absolute left-0 top-2 w-[50%] overflow-hidden rounded-md bg-white shadow-[0_30px_60px_-20px_rgba(20,8,2,0.75)]"
              >
                <Image src="/CVpro.webp" alt="" width={600} height={849} sizes="230px" className="h-auto w-full" />
              </motion.div>

              {/* Attestation */}
              <motion.div
                initial={{ opacity: 0, rotate: 0, y: 30 }}
                whileInView={{ opacity: 1, rotate: 4, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.9, delay: 0.35, ease }}
                className="absolute bottom-6 right-2 w-[68%] rounded-xl bg-[#fffaf2] p-4 text-[#2b2016] shadow-[0_40px_80px_-30px_rgba(20,8,2,0.9)]"
              >
                <div className="rounded-lg border border-[#e7d3bb] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[0.62rem] font-bold uppercase tracking-[0.2em] text-[#b45309]">ArtiVisio Pro</p>
                      <p className="mt-1 font-display text-xl font-semibold leading-tight">Attestation de réussite</p>
                    </div>
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-[#b45309]">
                      <Award className="h-6 w-6 text-white" />
                    </span>
                  </div>
                  <p className="mt-3 text-[0.72rem] leading-relaxed text-[#6b5848]">
                    Délivrée après un test de validation réussi. Numérotée, téléchargeable en PDF.
                  </p>
                  <div className="mt-4 flex items-end justify-between">
                    <span className="h-px w-24 bg-[#cdb79f]" />
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[0.62rem] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                      Vérifiable en ligne
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Portfolio en un clic */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.75, ease }}
                className="absolute right-0 top-4"
              >
                <span className="av-pro-float flex items-center gap-3 rounded-2xl border border-[#fff8ee]/20 bg-[#2a1407]/70 py-2.5 pl-2.5 pr-4 backdrop-blur-md">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#fff8ee]">
                    <QrCode className="h-6 w-6 text-[#3b1d0c]" />
                  </span>
                  <span className="leading-tight">
                    <span className="block text-[0.78rem] font-bold text-white">CV → portfolio</span>
                    <span className="block text-[0.68rem] text-amber-200">En moins de 5 min · en ligne en option</span>
                  </span>
                </span>
              </motion.div>

              {/* Simulateur recruteur */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: 0.9, ease }}
                className="absolute right-[14%] top-[30%]"
              >
                <span className="av-pro-float-alt flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-2 text-[0.74rem] font-bold text-[#3b1d0c] shadow-[0_14px_30px_-10px_rgba(251,191,36,0.8)]">
                  <Brain className="h-4 w-4" /> Simulateur recruteur
                </span>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
