import type { Metadata } from "next"
import { Suspense } from "react"
import OffersBoard from "@/components/offres/offers-board"

export const metadata: Metadata = {
  title: "Offres d'emploi vérifiées en Afrique et à distance | ArtiVisio",
  description:
    "Offres d'emploi relues par l'équipe ArtiVisio avant publication : Côte d'Ivoire, Afrique francophone et télétravail. Postulez directement auprès de l'employeur.",
  alternates: { canonical: "/offres-emploi" },
}

export default function OffresEmploiPage() {
  return (
    <Suspense fallback={null}>
      <OffersBoard />
    </Suspense>
  )
}
