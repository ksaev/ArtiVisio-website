"use client"

import { useSearchParams } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import AdminShell, { adminFetch } from "@/components/admin/admin-shell"
import OfferForm, { EMPTY_OFFER, toFormValues, type OfferFormValues } from "@/components/admin/offer-form"

/** ?from=<id> : repart d'une offre existante, sauf la date limite, à ressaisir. */
function CreateOffer() {
  const from = Number(useSearchParams().get("from"))
  const copy = Number.isInteger(from) && from > 0
  const [initial, setInitial] = useState<OfferFormValues | null>(copy ? null : EMPTY_OFFER)

  useEffect(() => {
    if (!copy) return setInitial(EMPTY_OFFER)
    setInitial(null)
    adminFetch(`/api/control/authentification/offers-control?id=${from}`)
      .then(async (res) => setInitial(res.ok ? { ...toFormValues((await res.json()).offer), expire: "" } : EMPTY_OFFER))
      .catch(() => setInitial(EMPTY_OFFER))
  }, [copy, from])

  return initial ? <OfferForm key={from} mode="create" initial={initial} /> : <div className="h-96 animate-pulse rounded-2xl bg-white" aria-busy="true" />
}

export default function CreateOfferPage() {
  return (
    <AdminShell title="Publier une offre" subtitle="Collez, vérifiez, publiez : l'offre est visible immédiatement sur le site.">
      <Suspense>
        <CreateOffer />
      </Suspense>
    </AdminShell>
  )
}
