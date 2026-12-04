import type { Metadata } from "next"
import { prisma } from "@/lib/prisma"
import OfferDetail from "@/components/offres/offer-detail"

// Titre et description pour les moteurs de recherche ; le contenu est lu côté client
// par /api/jobs/get-offers (même source que la liste).
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const id = Number(slug.split("-")[0])
  const fallback: Metadata = { title: "Offre d'emploi | ArtiVisio" }
  if (!Number.isInteger(id) || id <= 0) return fallback
  try {
    const job = await prisma.jobOffer.findUnique({
      where: { id },
      select: { title: true, company: true, location: true, description: true },
    })
    if (!job) return fallback
    const description = `${job.company}${job.location ? `, ${job.location}` : ""}. ${job.description}`.replace(/\s+/g, " ").slice(0, 160)
    return {
      title: `${job.title} · ${job.company} | Offres d'emploi ArtiVisio`,
      description,
      alternates: { canonical: `/offres-emploi/${slug}` },
      openGraph: { title: `${job.title} · ${job.company}`, description, type: "article" },
    }
  } catch {
    return fallback
  }
}

export default async function JobOfferPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <OfferDetail slug={slug} />
}
