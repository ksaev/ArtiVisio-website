"use client"

import { motion } from "framer-motion"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Apparition douce au défilement (une seule fois ; désactivée si l'utilisateur réduit les mouvements). */
export function Reveal({
  children,
  delay = 0,
  className,
  y = 18,
  as = "div",
}: {
  children: ReactNode
  delay?: number
  className?: string
  y?: number
  as?: "div" | "li" | "article"
}) {
  const Tag = motion[as]
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  )
}

/** Le trait du logo AV : soulignement dessiné à la main sous un mot clé. */
export function BrandStroke({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 20"
      preserveAspectRatio="none"
      className={cn("av-draw absolute left-0 -bottom-2 h-3 w-full sm:h-4", className)}
    >
      <path
        d="M3 14 C 70 4, 150 3, 297 9"
        pathLength={1}
        fill="none"
        stroke="#d97706"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** En-tête de chapitre : numéro, surtitre, titre avec mot clé, introduction. */
export function ChapterHeading({
  index,
  eyebrow,
  title,
  highlight,
  intro,
  align = "left",
  tone = "light",
  id,
}: {
  index?: string
  eyebrow: string
  title: string
  highlight?: string
  intro?: ReactNode
  align?: "left" | "center"
  tone?: "light" | "dark"
  id?: string
}) {
  const dark = tone === "dark"
  return (
    <Reveal className={cn("max-w-3xl", align === "center" && "mx-auto text-center")}>
      <p className={cn("av-eyebrow flex items-center gap-3", align === "center" && "justify-center", dark && "!text-amber-400")}>
        {index && <span className="tabular-nums">{index}</span>}
        {index && <span aria-hidden="true" className={cn("h-px w-8", dark ? "bg-amber-400/60" : "bg-amber-700/50")} />}
        {eyebrow}
      </p>
      <h2
        id={id}
        className={cn(
          "mt-4 font-display text-[2rem] font-semibold leading-[1.08] tracking-[-0.02em] sm:text-5xl lg:text-[3.4rem] text-balance",
          dark ? "text-[#f5ebdf]" : "av-ink",
        )}
      >
        {title}{" "}
        {highlight && (
          <span className={dark ? "text-amber-400" : "av-brand-text"}>{highlight}</span>
        )}
      </h2>
      {intro && (
        <p className={cn("mt-5 text-lg leading-relaxed", dark ? "text-[#dccbb8]" : "av-ink-soft")}>{intro}</p>
      )}
    </Reveal>
  )
}
