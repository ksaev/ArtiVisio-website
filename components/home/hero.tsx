"use client"

import Image from "next/image"
import Link from "next/link"
import { motion } from "framer-motion"
import { ArrowRight, MessageCircle, Check } from "lucide-react"
import { useLanguage } from "@/contexts/language-context"
import { BrandStroke } from "./primitives"

const avatars = [
  "/images/temoignages/temoignage1.jpg",
  "/images/temoignages/temoignage5.jpg",
  "/images/temoignages/temoignage6.jpg",
  "/images/temoignages/temoignage7.jpg",
]

const journey = ["CV et lettre", "Profil LinkedIn", "Entretien", "Le poste"]

export default function HomeHero() {
  const { t, language } = useLanguage()
  const fr = language === "fr"

  return (
    <section id="home" className="relative overflow-hidden bg-[#fcfaf6] av-page-top pb-20 lg:pb-28">
      <div aria-hidden="true" className="av-grid-paper absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div aria-hidden="true" className="absolute -top-40 right-[-10%] h-[520px] w-[520px] rounded-full bg-amber-300/25 blur-3xl" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-8">
        {/* Texte */}
        <div>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white/80 px-3 py-1.5 text-sm font-medium av-ink-soft shadow-sm"
          >
            <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
            {fr ? "Carrière & image pro · Afrique francophone" : "Careers & personal branding · French-speaking Africa"}
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 font-display text-[2.4rem] font-semibold leading-[1.02] tracking-[-0.025em] av-ink min-[400px]:text-[2.75rem] sm:text-6xl lg:text-[4.3rem] xl:text-[4.8rem]"
          >
            {fr ? "Construisons votre" : "Let's build your"}{" "}
            <span className="av-brand-text">{fr ? "image" : "professional"}</span>{" "}
            <span className="relative inline-block">
              <span className="av-brand-text">{fr ? "professionnelle" : "image"}</span>
              <BrandStroke />
            </span>
            .
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15 }}
            className="mt-7 max-w-xl text-lg leading-relaxed av-ink-soft sm:text-xl"
          >
            {t("hero.subtitle")}
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25 }}
            className="mt-9 flex flex-col gap-3 sm:flex-row"
          >
            <Link
              href="/#prestations"
              className="av-cta group inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 text-base font-semibold text-white transition-transform hover:-translate-y-0.5"
            >
              {fr ? "Voir les prestations" : "See our services"}
              <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
            </Link>
            <a
              href="https://wa.me/22508976737?text=Bonjour%2C+je+veux+construire+mon+image+pro"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-14 items-center justify-center gap-2 rounded-full border-2 border-[#2b2016]/15 bg-white px-7 text-base font-semibold av-ink transition-colors hover:border-amber-600 hover:text-amber-800"
            >
              <MessageCircle className="h-5 w-5 text-[#25D366]" />
              {t("hero.video")}
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            className="mt-10 flex items-center gap-4"
          >
            <div className="flex -space-x-3">
              {avatars.map((src) => (
                <Image
                  key={src}
                  src={src}
                  alt=""
                  width={44}
                  height={44}
                  className="h-11 w-11 rounded-full border-2 border-[#fcfaf6] object-cover"
                />
              ))}
            </div>
            <p className="text-sm leading-snug av-ink-soft">
              <strong className="block text-base av-ink">{fr ? "Ils ont décroché des entretiens" : "They landed interviews"}</strong>
              {fr ? "Abidjan · accompagnement depuis 2023" : "Abidjan · supporting talent since 2023"}
            </p>
          </motion.div>
        </div>

        {/* Composition visuelle */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="relative mx-auto w-full max-w-[540px] lg:max-w-none"
        >
          <div className="relative ml-auto aspect-[4/5] w-[82%] overflow-hidden rounded-[2rem] av-paper-shadow">
            <Image
              src="/entretien.jpg"
              alt={fr ? "Préparation d'un entretien avec un coach ArtiVisio" : "Interview preparation with an ArtiVisio coach"}
              fill
              priority
              sizes="(min-width: 1024px) 40vw, 80vw"
              className="object-cover"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#2b2016]/55 via-transparent to-transparent" />
          </div>

          {/* Feuille de CV posée */}
          <div className="absolute bottom-[-6%] left-0 w-[46%] -rotate-6 overflow-hidden rounded-xl border border-[#ecdfcf] bg-white p-1.5 av-paper-shadow transition-transform duration-500 hover:rotate-0">
            <div className="relative aspect-[3/4] overflow-hidden rounded-lg">
              <Image
                src="/CVP.webp"
                alt={fr ? "Exemple de CV réalisé par ArtiVisio" : "CV designed by ArtiVisio"}
                fill
                sizes="(min-width: 1024px) 20vw, 40vw"
                className="object-cover object-top"
              />
            </div>
          </div>

          {/* Fil du parcours */}
          <div className="absolute right-[-2%] top-[8%] rounded-2xl border border-[#ecdfcf] bg-white/95 p-4 shadow-xl backdrop-blur sm:right-[-4%]">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] av-brand">
              {fr ? "Votre dossier" : "Your file"}
            </p>
            <ol className="mt-3 space-y-2.5">
              {journey.map((step, i) => (
                <li key={step} className="flex items-center gap-2.5 text-sm font-medium av-ink">
                  <span
                    className={
                      i < 3
                        ? "flex h-5 w-5 items-center justify-center rounded-full bg-amber-600 text-white"
                        : "flex h-5 w-5 items-center justify-center rounded-full border-2 border-amber-600"
                    }
                    aria-hidden="true"
                  >
                    {i < 3 && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
