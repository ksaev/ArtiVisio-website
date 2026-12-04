"use client"

import Link from "next/link"
import { PlusCircle } from "lucide-react"
import AdminShell from "@/components/admin/admin-shell"
import DashboardView from "@/components/admin/dashboard-view"

export default function AdminDashboardPage() {
  return (
    <AdminShell
      title="Tableau de bord"
      subtitle="Offres d'emploi publiées sur artivisio.com et transmises à ArtiVisio Pro."
      actions={
        <Link href="/admin/dashboard/create-offer" className="inline-flex h-10 items-center gap-2 rounded-full bg-amber-700 px-4 text-sm font-semibold text-white hover:bg-amber-800">
          <PlusCircle className="h-4 w-4" /> Publier une offre
        </Link>
      }
    >
      <DashboardView />
    </AdminShell>
  )
}
