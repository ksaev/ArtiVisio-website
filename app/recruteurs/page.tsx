import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  FileLock2,
  Flag,
  HandCoins,
  Inbox,
  PhoneCall,
  ScanSearch,
  ShieldCheck,
  UserPlus,
  UserRoundCheck,
} from "lucide-react"
import { PRO_RECRUITER_SIGNUP_URL, PRO_RECRUITER_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Recruteurs : publiez vos offres avec un compte vérifié | ArtiVisio",
  description:
    "Créez votre espace recruteur sur ArtiVisio Pro : entreprise vérifiée par notre équipe, offres relues, candidatures reçues avec l'accord des candidats.",
  alternates: { canonical: "/recruteurs" },
}

const STEPS = [
  { icon: UserPlus, title: "Créez votre compte", text: "Un compte ArtiVisio Pro, confirmé par e-mail. Vos collaborateurs RH ont chacun le leur." },
  { icon: Building2, title: "Décrivez votre entreprise", text: "Raison sociale, RCCM, site officiel, téléphone public et adresse." },
  { icon: FileLock2, title: "Déposez vos justificatifs", text: "Registre du commerce et mandat du représentant, chiffrés dès l'envoi." },
  { icon: PhoneCall, title: "Vérification par notre équipe", text: "Contrôle au registre et rappel au numéro public de l'entreprise. Deux validations pour les cas sensibles." },
  { icon: Inbox, title: "Publiez et recevez des candidatures", text: "Badge « Recruteur vérifié », candidatures avec le CV choisi par chaque candidat." },
]

const RULES = [
  { icon: HandCoins, text: "Aucune somme ne peut être demandée aux candidats : frais de dossier, formation obligatoire, visite médicale ou badge." },
  { icon: ScanSearch, text: "Chaque offre passe un contrôle automatique ; une offre qui présente un risque est relue par l'équipe avant publication." },
  { icon: UserRoundCheck, text: "Les candidats transmettent leur CV avec leur accord et peuvent retirer leur candidature à tout moment." },
  { icon: Flag, text: "Les offres signalées sont examinées ; une fraude entraîne la suspension du compte et le blocage de ses identifiants." },
]

/** Points contrôlés avant d'accorder le badge (repris des étapes ci-dessous). */
const CHECKS = ["Raison sociale et RCCM", "Site officiel", "Téléphone public rappelé", "Mandat du représentant"]

export default function RecruteursPage() {
  return (
    <main className="bg-[#fcfaf6] av-ink">
      {/* ── Introduction ── */}
      <section className="relative overflow-hidden av-page-top pb-14 lg:pb-20">
        <div aria-hidden="true" className="av-grid-paper absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8">
          <div className="lg:col-span-7">
            <p className="av-eyebrow">Espace recruteur · ArtiVisio Pro</p>
            <h1 className="mt-4 font-display text-[2.3rem] font-semibold leading-[1.04] tracking-[-0.025em] sm:text-5xl lg:text-[3.8rem]">
              Recrutez avec <span className="av-brand-text">un compte vérifié.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed av-ink-soft">
              Les comptes recruteurs sont gérés sur ArtiVisio Pro. Votre entreprise y est vérifiée par notre équipe avant toute
              publication : les candidats savent à qui ils s&apos;adressent.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={PRO_RECRUITER_SIGNUP_URL}
                className="av-cta inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold text-white"
              >
                Créer un compte recruteur <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={PRO_RECRUITER_URL}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#d9c7b3] bg-white px-6 font-semibold transition-colors hover:border-amber-700 hover:text-amber-800"
              >
                Accéder à mon espace recruteur <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm av-muted">
              <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" /> Vérification valable 12 mois.
            </p>
          </div>

          {/* Fiche « Recruteur vérifié » : illustration de ce qui est contrôlé */}
          <div className="lg:col-span-5">
            <figure className="relative mx-auto max-w-md">
              <div aria-hidden="true" className="absolute -inset-3 rotate-2 rounded-[2rem] bg-amber-100/70 sm:-inset-4" />
              <div className="av-paper-shadow relative rounded-[1.75rem] border border-[#eadfce] bg-white p-6 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#2a1d12] text-amber-300">
                      <Building2 className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] av-muted">Fiche entreprise</p>
                      <p className="font-display text-lg font-semibold">Votre entreprise</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Recruteur vérifié
                  </span>
                </div>
                <ul className="mt-6 divide-y divide-[#f0e8dc] border-y border-[#f0e8dc]">
                  {CHECKS.map((c) => (
                    <li key={c} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <span className="av-ink-soft">{c}</span>
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="contrôlé" />
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex items-center gap-2 text-xs av-muted">
                  <FileLock2 className="h-3.5 w-3.5" aria-hidden="true" /> Justificatifs chiffrés dès l&apos;envoi
                </p>
              </div>
              <figcaption className="sr-only">Illustration des points contrôlés avant l&apos;attribution du badge Recruteur vérifié.</figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* ── Étapes ── */}
      <section aria-labelledby="verification" className="border-t border-[#eee4d6] bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="av-eyebrow">En 5 étapes</p>
          <h2 id="verification" className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Comment fonctionne la vérification
          </h2>

          <ol className="relative mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
            <span aria-hidden="true" className="absolute left-6 right-6 top-6 hidden h-px bg-gradient-to-r from-amber-300 via-amber-200 to-emerald-300 lg:block" />
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="relative flex gap-4 rounded-2xl border border-[#eee4d6] bg-[#fcfaf6] p-5 lg:flex-col lg:border-0 lg:bg-transparent lg:p-0">
                <span
                  className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${
                    i === STEPS.length - 1 ? "bg-emerald-600 text-white" : "bg-[#2a1d12] text-amber-300"
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] av-brand-text">Étape {i + 1}</p>
                  <h3 className="mt-1 font-semibold leading-snug">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed av-ink-soft">{text}</p>
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-10 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-4 text-sm leading-relaxed text-amber-950">
            Une adresse Gmail, Yahoo ou Outlook est acceptée : elle entraîne simplement un contrôle renforcé. La vérification
            est valable 12 mois et doit être renouvelée si le nom, le RCCM ou le site de l&apos;entreprise change.
          </p>
        </div>
      </section>

      {/* ── Règles ── */}
      <section aria-labelledby="engagements" className="bg-[#2a1d12] py-16 text-[#f5ebdf] lg:py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-4">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-400">Nos engagements</p>
            <h2 id="engagements" className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">
              Nos règles, <span className="text-amber-400">pour protéger les candidats.</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#dccbb8]">
              L&apos;utilisation de l&apos;espace recruteur est soumise aux{" "}
              <Link href="/conditions" className="font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200">
                conditions d&apos;utilisation
              </Link>{" "}
              et à la{" "}
              <Link href="/politique" className="font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200">
                politique de confidentialité
              </Link>
              .
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
            {RULES.map(({ icon: Icon, text }) => (
              <li key={text} className="rounded-2xl border border-[#f5ebdf]/10 bg-[#f5ebdf]/[0.04] p-5">
                <Icon className="h-5 w-5 text-amber-400" aria-hidden="true" />
                <p className="mt-3 text-[0.95rem] leading-relaxed text-[#efe3d4]">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Appel à l'action ── */}
      <section className="py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-8 rounded-[1.75rem] border border-[#eadfce] bg-white p-7 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Prêt à publier en tant que recruteur vérifié&nbsp;?</h2>
              <p className="mt-2 av-ink-soft">
                Une seule offre à diffuser&nbsp;?{" "}
                <Link href="/add-offres" className="font-semibold text-amber-800 underline underline-offset-4 hover:text-amber-900">
                  Envoyez-la à l&apos;équipe
                </Link>
                , elle la vérifie avant publication.
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
              <a href={PRO_RECRUITER_SIGNUP_URL} className="av-cta inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 font-semibold text-white">
                Créer un compte recruteur <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href={PRO_RECRUITER_URL}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[#d9c7b3] px-6 font-semibold transition-colors hover:border-amber-700 hover:text-amber-800"
              >
                Mon espace <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
