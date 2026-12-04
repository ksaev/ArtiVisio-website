"use client"

import Link from "next/link"
import { MessageCircle } from "lucide-react"
import { WHATSAPP_NUMBER } from "@/lib/prestations"
import { PRO_URL } from "@/lib/site"
import { ChapterHeading, Reveal } from "./primitives"

// Comment on commande, réellement. Les étapes reprennent ce que les prestations incluent
// (échange préalable, révisions, suivi) : aucun paiement en ligne, aucun compte à créer.
const steps = [
  { title: "Vous écrivez sur WhatsApp", text: "Dites-nous la prestation et votre situation. On vous répond avec le tarif et le délai." },
  { title: "On fait le point ensemble", text: "Votre parcours, le poste visé, vos documents actuels : on part de vous." },
  { title: "On réalise, vous relisez", text: "Vous recevez une première version et demandez les ajustements nécessaires." },
  { title: "Vous repartez prêt", text: "Livraison des fichiers ou dernière séance, puis suivi si la prestation le prévoit." },
]

export default function OrderSteps() {
  const wa = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Bonjour ArtiVisio, je souhaite être accompagné(e).")}`

  return (
    <section id="commander" aria-labelledby="commander-title" className="bg-[#f6efe5] py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ChapterHeading
          id="commander-title"
          eyebrow="Comment ça se passe"
          title="Quatre étapes,"
          highlight="sans compte à créer."
        />

        <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {steps.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 0.08} className="border-t-2 border-[#2b2016] pt-6">
              <span className="font-display text-5xl font-semibold tabular-nums text-amber-700">{i + 1}</span>
              <h3 className="mt-4 text-xl font-bold av-ink">{s.title}</h3>
              <p className="mt-2 leading-relaxed av-ink-soft">{s.text}</p>
            </Reveal>
          ))}
        </ol>

        {/* Appel final */}
        <Reveal className="mt-20 flex flex-col items-start gap-8 rounded-[2rem] bg-white p-8 av-paper-shadow sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-display text-3xl font-semibold leading-tight tracking-tight av-ink sm:text-4xl text-balance">
              Prêt à constituer <span className="av-brand-text">votre dossier&nbsp;?</span>
            </p>
            <p className="mt-3 av-ink-soft">
              Réponse rapide sur WhatsApp, ou par écrit depuis la{" "}
              <Link href="/contact" className="font-semibold av-brand underline underline-offset-4">page contact</Link>.
            </p>
          </div>
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="av-cta inline-flex h-14 shrink-0 items-center gap-2 rounded-full px-8 text-base font-semibold text-white"
          >
            <MessageCircle className="h-5 w-5" /> Écrire sur WhatsApp
          </a>
        </Reveal>

        <p className="mt-8 text-sm av-muted">
          Déjà membre ?{" "}
          <a href={PRO_URL} className="font-semibold av-brand underline underline-offset-4">Accéder à l&apos;espace ArtiVisio Pro</a>
        </p>
      </div>
    </section>
  )
}
