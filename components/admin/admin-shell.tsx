"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { AlertTriangle, ArrowUpRight, CheckCircle2, LayoutDashboard, LogOut, Menu, PlusCircle, ShieldCheck, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { PRO_URL } from "@/lib/site"
import type { AdminPermission } from "@/lib/centrale"

/* ─────────────────────────── Notifications ─────────────────────────── */

type Notice = { id: number; tone: "success" | "error"; text: string }
const NoticeContext = createContext<(tone: Notice["tone"], text: string) => void>(() => {})
export const useNotice = () => useContext(NoticeContext)

/** Droits de la session, pour masquer ce qui serait refusé. Le contrôle réel est fait par le serveur. */
const PermissionContext = createContext<AdminPermission[]>([])
export const useCan = () => {
  const permissions = useContext(PermissionContext)
  return (p: AdminPermission) => permissions.includes(p)
}

/* ─────────────────────────── Requêtes ─────────────────────────── */

/** fetch pour l'administration : même origine, sans cache, retour à la connexion si la session a expiré. */
export async function adminFetch(input: string, init: RequestInit = {}) {
  const res = await fetch(input, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...(init.headers ?? {}) },
  })
  if (res.status === 401) {
    window.location.href = "/admin/login?expired=1"
    throw new Error("Session expirée")
  }
  return res
}

/* ─────────────────────────── Coquille ─────────────────────────── */

const NAV = [
  { href: "/admin/dashboard", label: "Tableau de bord", icon: LayoutDashboard },
  { href: "/admin/dashboard/create-offer", label: "Publier une offre", icon: PlusCircle },
]

const ECOSYSTEM = [
  { href: "/offres-emploi", label: "Offres sur le site" },
  { href: PRO_URL, label: "ArtiVisio Pro" },
]

/** Contenu de la barre latérale, partagé entre l'écran large (fixe) et le menu mobile (tiroir). */
function SidebarContent({ pathname, email, canWrite, centrale, onLogout, onNavigate }: { pathname: string; email: string | null; canWrite: boolean; centrale: string | null; onLogout: () => void; onNavigate?: () => void }) {
  return (
    <>
      <nav aria-label="Administration" className="min-h-0 flex-1 overflow-y-auto">
        <ul className="space-y-1">
          {NAV.filter((n) => canWrite || n.href === "/admin/dashboard").map(({ href, label, icon: Icon }) => {
            const active = pathname === href
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    active ? "bg-[#f5ebdf]/10 text-white" : "text-[#d9c7b3] hover:bg-[#f5ebdf]/5 hover:text-white",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                </Link>
              </li>
            )
          })}
        </ul>
        <p className="mt-8 px-3 text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[#a8927c]">Écosystème</p>
        <ul className="mt-2 space-y-1">
          {[...ECOSYSTEM, ...(centrale ? [{ href: centrale, label: "Administration centrale" }] : [])].map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm text-[#d9c7b3] transition-colors hover:bg-[#f5ebdf]/5 hover:text-white"
              >
                {l.label} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="shrink-0 pt-4">
        {email && (
          <p className="flex items-center gap-2 rounded-xl bg-[#f5ebdf]/5 px-3 py-2.5 text-xs text-[#d9c7b3]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-[0.65rem] uppercase tracking-[0.14em] text-[#a8927c]">Session sécurisée</span>
              <span className="block truncate text-[#f5ebdf]">{email}</span>
            </span>
          </p>
        )}
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full text-xs font-semibold text-[#d9c7b3] ring-1 ring-[#f5ebdf]/15 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Déconnexion
        </button>
      </div>
    </>
  )
}

function Brand() {
  return (
    <Link href="/admin/dashboard" className="flex items-center gap-2.5">
      <Image src="/artivisio/svg/logo-monogram.svg" alt="" width={28} height={28} className="h-7 w-7" />
      <span className="leading-tight">
        <span className="block text-sm font-bold">ArtiVisio</span>
        <span className="block text-[0.68rem] uppercase tracking-[0.18em] text-amber-300/80">Administration</span>
      </span>
    </Link>
  )
}

export default function AdminShell({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  const pathname = usePathname()
  const [email, setEmail] = useState<string | null>(null)
  const [permissions, setPermissions] = useState<AdminPermission[]>([])
  const [centrale, setCentrale] = useState<string | null>(null)
  const canWrite = permissions.includes("artivisio.offres.ecrire")
  const [notices, setNotices] = useState<Notice[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    adminFetch("/api/control/authentification")
      .then((r) => r.json())
      .then((d) => {
        setEmail(d?.email ?? null)
        setCentrale(typeof d?.centrale === "string" ? d.centrale : null)
        setPermissions(Array.isArray(d?.permissions) ? d.permissions : [])
      })
      .catch(() => {})
  }, [])

  // Menu mobile : Échap pour fermer, défilement de la page bloqué pendant l'ouverture.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false)
    document.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [menuOpen])

  const push = useCallback((tone: Notice["tone"], text: string) => {
    const id = ++seq.current
    setNotices((n) => [...n, { id, tone, text }])
    setTimeout(() => setNotices((n) => n.filter((x) => x.id !== id)), 5000)
  }, [])

  const logout = async () => {
    await fetch("/api/control/authentification", { method: "DELETE", credentials: "same-origin" }).catch(() => {})
    window.location.href = "/admin/login"
  }

  return (
    <PermissionContext.Provider value={permissions}>
    <NoticeContext.Provider value={push}>
      <div className="min-h-screen bg-[#f7f3ee] text-[#2b2016]">
        {/* Barre latérale fixe (écran large) : toujours visible, hauteur de l'écran, défilement interne si besoin. */}
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-[#1f150d] px-5 py-6 text-[#f5ebdf] lg:flex">
          <Brand />
          <div className="mt-10 flex min-h-0 flex-1 flex-col">
            <SidebarContent pathname={pathname} email={email} canWrite={canWrite} centrale={centrale} onLogout={logout} />
          </div>
        </aside>

        {/* Barre du haut (mobile et tablette) */}
        <div className="sticky top-0 z-40 flex items-center justify-between gap-3 bg-[#1f150d] px-4 py-3 text-[#f5ebdf] sm:px-6 lg:hidden">
          <Brand />
          <div className="flex items-center gap-2">
            {canWrite && (
              <Link href="/admin/dashboard/create-offer" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-amber-600 px-3.5 text-xs font-semibold text-white">
                <PlusCircle className="h-4 w-4" aria-hidden="true" /> <span className="hidden min-[400px]:inline">Publier</span>
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Ouvrir le menu"
              aria-expanded={menuOpen}
              aria-controls="admin-menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-[#f5ebdf]/20 hover:bg-[#f5ebdf]/10"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Menu mobile (tiroir) */}
        {menuOpen && (
          <div className="fixed inset-0 z-[120] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu d'administration" id="admin-menu">
            <div aria-hidden="true" onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-black/50" />
            <div className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] flex-col bg-[#1f150d] px-5 py-5 text-[#f5ebdf] shadow-2xl">
              <div className="flex items-center justify-between">
                <Brand />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Fermer le menu"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-[#f5ebdf]/10"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-8 flex min-h-0 flex-1 flex-col">
                <SidebarContent pathname={pathname} email={email} canWrite={canWrite} centrale={centrale} onLogout={logout} onNavigate={() => setMenuOpen(false)} />
              </div>
            </div>
          </div>
        )}

        {/* Contenu : toute la largeur disponible à droite de la barre latérale */}
        <div className="min-w-0 lg:pl-64">
          <header className="flex flex-col gap-4 border-b border-[#e7dccf] bg-white/70 px-4 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8 lg:py-7 2xl:px-10">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
              {subtitle && <p className="mt-1 text-sm text-[#7a6554]">{subtitle}</p>}
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </header>
          <main className="w-full px-4 py-6 sm:px-6 lg:px-8 lg:py-8 2xl:px-10">{children}</main>
        </div>

        {/* Messages */}
        <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-[200] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
          {notices.map((n) => (
            <div
              key={n.id}
              role={n.tone === "error" ? "alert" : "status"}
              className={cn(
                "pointer-events-auto flex items-start gap-3 rounded-2xl border bg-white p-4 text-sm shadow-lg",
                n.tone === "error" ? "border-red-200" : "border-emerald-200",
              )}
            >
              {n.tone === "error" ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              )}
              <span className="flex-1">{n.text}</span>
              <button type="button" onClick={() => setNotices((x) => x.filter((y) => y.id !== n.id))} aria-label="Fermer" className="text-[#7a6554] hover:text-[#2b2016]">
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </NoticeContext.Provider>
    </PermissionContext.Provider>
  )
}

/** Bouton « Publier une offre » : absent pour un accès en lecture seule. */
export function PublishButton() {
  const can = useCan()
  if (!can("artivisio.offres.ecrire")) return null
  return (
    <Link href="/admin/dashboard/create-offer" className="inline-flex h-10 items-center gap-2 rounded-full bg-amber-700 px-4 text-sm font-semibold text-white hover:bg-amber-800">
      <PlusCircle className="h-4 w-4" /> Publier une offre
    </Link>
  )
}

/* ─────────────────────────── Confirmation ─────────────────────────── */

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  body?: ReactNode
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel()
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, onCancel])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div aria-hidden="true" onClick={onCancel} className="absolute inset-0 bg-[#1f150d]/50 backdrop-blur-[2px]" />
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <h2 id="confirm-title" className="text-lg font-bold">{title}</h2>
        {body && <div className="mt-2 text-sm leading-relaxed text-[#5c4a3c]">{body}</div>}
        <div className="mt-6 flex justify-end gap-2">
          <button ref={ref} type="button" onClick={onCancel} className="h-10 rounded-full px-4 text-sm font-semibold text-[#5c4a3c] ring-1 ring-[#e7dccf] hover:bg-[#f7f3ee]">
            Annuler
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={cn("h-10 rounded-full px-4 text-sm font-semibold text-white", danger ? "bg-red-600 hover:bg-red-700" : "bg-amber-700 hover:bg-amber-800")}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
