import type { Metadata } from "next"
import { SubmitOffer } from "@/components/offres/submit-offer"

export const metadata: Metadata = {
  title: "Publier une offre d'emploi gratuitement | ArtiVisio",
  description: "Collez votre annonce telle quelle : la fiche se remplit toute seule. Notre équipe l'analyse, puis vous contacte avant la publication.",
  alternates: { canonical: "/add-offres" },
}

export default function AddOffrePage() {
  return <SubmitOffer />
}
