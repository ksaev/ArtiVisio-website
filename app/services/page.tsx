import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { Check, MessageCircle, ArrowUpRight } from "lucide-react"
import { GROUPS, PRESTATIONS, priceLabel, whatsappOrderUrl, type Prestation } from "@/lib/prestations"
import { KSTA_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Prestations — CV, LinkedIn, portfolio et coaching | ArtiVisio",
  description:
    "CV et lettre de motivation, profil LinkedIn, portfolio en ligne, préparation aux entretiens, orientation de carrière : ce qui est livré, le format et comment commander.",
  alternates: { canonical: "/services" },
}

/** Fiche de prestation : à qui, ce qui est livré, format, prix, commande. */
function Fiche({ p, n }: { p: Prestation; n: number }) {
  return (
    <article id={p.slug} className="scroll-mt-28 grid gap-8 border-t border-[#d6bfae] py-12 lg:grid-cols-12 lg:gap-8">
      <div className="lg:col-span-5">
        <p className="font-display text-xl font-semibold tabular-nums text-amber-700">{String(n).padStart(2, "0")}</p>
        <h3 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#2b2016] sm:text-4xl">{p.title}</h3>
        <p className="mt-4 text-lg leading-relaxed text-[#5b4a39]">{p.promise}</p>
        <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-[#5b4a39] ring-1 ring-amber-200/70">
          <span className="font-semibold text-[#b45309]">Pour vous si : </span>
          {p.forWho.charAt(0).toLowerCase() + p.forWho.slice(1)}
        </p>
        {p.image && (
          <div className="relative mt-8 hidden aspect-[4/3] w-4/5 overflow-hidden rounded-2xl border border-[#ecdfcf] lg:block">
            <Image src={p.image.src} alt={p.image.alt} fill sizes="30vw" className="object-cover object-top" />
          </div>
        )}
      </div>

      <div className="lg:col-span-4">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7d6b5a]">Ce qui est livré</p>
        <ul className="mt-4 space-y-3">
          {p.deliverables.map((d) => (
            <li key={d} className="flex gap-3 text-[#2b2016]">
              <Check className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{d}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-3">
        <div className="rounded-2xl border border-[#ecdfcf] bg-white p-6 lg:sticky lg:top-28">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7d6b5a]">Format</p>
          <p className="mt-1 font-semibold text-[#2b2016]">{p.format}</p>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-[#7d6b5a]">Tarif</p>
          <p className="mt-1 font-semibold text-[#2b2016]">{priceLabel(p)}</p>
          <a
            href={whatsappOrderUrl(p.title)}
            target="_blank"
            rel="noopener noreferrer"
            className="av-cta mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 font-semibold text-white"
          >
            <MessageCircle className="h-5 w-5" /> Commander
          </a>
        </div>
      </div>
    </article>
  )
}

export default function PrestationsPage() {
  let n = 0
  return (
    <div className="bg-[#fcfaf6]">
      {/* En-tête : sommaire du dossier */}
      <section className="relative overflow-hidden border-b border-[#ecdfcf] av-page-top pb-16 lg:pb-20">
        <div aria-hidden="true" className="av-grid-paper absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <p className="av-eyebrow">Prestations</p>
            <h1 className="mt-4 font-display text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.025em] text-[#2b2016] sm:text-6xl text-balance">
              Ce que nous faisons, <span className="av-brand-text">et rien d&apos;autre.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#5b4a39]">
              Cinq prestations pour être vu et être prêt. Chacune commence par un échange sur WhatsApp : vous recevez le
              tarif et le délai adaptés à votre situation avant de vous engager.
            </p>
          </div>
          <nav aria-label="Sommaire des prestations" className="lg:col-span-4 lg:col-start-9 lg:self-end">
            {(["etre-vu", "etre-pret"] as const).map((g) => (
              <div key={g} className="mb-6">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7d6b5a]">{GROUPS[g].label}</p>
                <ul className="mt-2 divide-y divide-[#ecdfcf] border-y border-[#ecdfcf]">
                  {PRESTATIONS.filter((p) => p.group === g).map((p) => (
                    <li key={p.slug}>
                      <a href={`#${p.slug}`} className="flex items-center justify-between py-2.5 font-semibold text-[#2b2016] hover:text-amber-800">
                        {p.title} <ArrowUpRight className="h-4 w-4 rotate-90 text-amber-700" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        {(["etre-vu", "etre-pret"] as const).map((g) => (
          <section key={g} aria-labelledby={`groupe-${g}`} className="mb-16 last:mb-0">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:gap-6">
              <h2 id={`groupe-${g}`} className="font-display text-4xl font-semibold tracking-tight text-[#2b2016] sm:text-5xl">
                {GROUPS[g].label}
              </h2>
              <p className="text-[#5b4a39]">{GROUPS[g].intro}</p>
            </div>
            <div className="mt-6">
              {PRESTATIONS.filter((p) => p.group === g).map((p) => {
                n += 1
                return <Fiche key={p.slug} p={p} n={n} />
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Ce qui ne relève pas d'ArtiVisio */}
      <section className="border-t border-[#ecdfcf] bg-[#f6efe5]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-12 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <p className="max-w-2xl text-[#5b4a39]">
            <span className="font-semibold text-[#2b2016]">Site d&apos;entreprise, hébergement, logo, documents bureautiques ?</span>{" "}
            Ces prestations sont assurées par notre partenaire technologique KSTA GROUP.
          </p>
          <a
            href={KSTA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 font-semibold text-[#b45309] underline decoration-amber-600/30 underline-offset-4 hover:decoration-amber-600"
          >
            Découvrir KSTA GROUP <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-[#5b4a39]">
          Une question avant de commander ? <Link href="/faq" className="font-semibold text-[#b45309] underline underline-offset-4">Consultez la FAQ</Link> ou{" "}
          <Link href="/contact" className="font-semibold text-[#b45309] underline underline-offset-4">écrivez-nous</Link>.
        </p>
      </section>
    </div>
  )
}
