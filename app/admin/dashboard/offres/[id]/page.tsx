"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useState } from "react"
import AdminShell, { adminFetch } from "@/components/admin/admin-shell"
import OfferForm, { toFormValues, type OfferFormValues } from "@/components/admin/offer-form"

export default function EditOfferPage() {
  const { id } = useParams<{ id: string }>()
  const offerId = Number(id)
  const [initial, setInitial] = useState<OfferFormValues | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    if (!Number.isInteger(offerId) || offerId <= 0) {
      setMissing(true)
      return
    }
    adminFetch(`/api/control/authentification/offers-control?id=${offerId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error()
        const { offer } = await res.json()
        setInitial(toFormValues(offer))
      })
      .catch(() => setMissing(true))
  }, [offerId])

  return (
    <AdminShell title="Modifier l'offre" subtitle={initial ? `${initial.title} · ${initial.company}` : undefined}>
      {missing ? (
        <div className="rounded-2xl border border-[#e7dccf] bg-white p-8 text-center">
          <p className="font-semibold">Offre introuvable.</p>
          <Link href="/admin/dashboard" className="mt-3 inline-block text-sm font-semibold text-amber-800 underline">Retour au tableau de bord</Link>
        </div>
      ) : initial ? (
        <OfferForm mode="edit" id={offerId} initial={initial} />
      ) : (
        <div className="h-96 animate-pulse rounded-2xl bg-white" aria-busy="true" />
      )}
    </AdminShell>
  )
}
