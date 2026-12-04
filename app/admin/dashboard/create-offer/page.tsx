"use client"

import AdminShell from "@/components/admin/admin-shell"
import OfferForm, { EMPTY_OFFER } from "@/components/admin/offer-form"

export default function CreateOfferPage() {
  return (
    <AdminShell title="Publier une offre" subtitle="Relisez chaque champ : l'offre est visible immédiatement sur le site et dans ArtiVisio Pro.">
      <OfferForm mode="create" initial={EMPTY_OFFER} />
    </AdminShell>
  )
}
