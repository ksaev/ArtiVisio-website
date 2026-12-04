import type { Metadata } from "next"
import RealisationsGallery from "@/components/realisations/gallery"

export const metadata: Metadata = {
  title: "Nos réalisations : CV, lettres et portfolios | ArtiVisio",
  description:
    "Exemples de CV, lettres de motivation et portfolios en ligne conçus par ArtiVisio : le besoin, le support et ce qu'il apporte au candidat.",
  alternates: { canonical: "/realisations" },
}

export default function RealisationsPage() {
  return <RealisationsGallery />
}
