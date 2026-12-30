"use client"

import AdminShell, { PublishButton } from "@/components/admin/admin-shell"
import DashboardView from "@/components/admin/dashboard-view"

export default function AdminDashboardPage() {
  return (
    <AdminShell
      title="Tableau de bord"
      subtitle="Offres d'emploi publiées sur artivisio.com et transmises à ArtiVisio Pro."
      actions={<PublishButton />}
    >
      <DashboardView />
    </AdminShell>
  )
}
