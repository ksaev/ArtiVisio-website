// proxy.ts (Next.js 16 : remplace middleware.ts)
// Contrôle optimiste des pages d'administration. Chaque route /api d'administration
// revérifie la session elle-même (requireAdmin) : ce fichier n'est pas la seule barrière.
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, LEGACY_ADMIN_COOKIE, verifyToken } from "./lib/auth";

export async function proxy(req: NextRequest) {
  const token = req.cookies.get(ADMIN_COOKIE)?.value;
  const payload = token ? await verifyToken(token) : null;

  if (payload?.role !== "admin") {
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    const response = NextResponse.redirect(url);
    if (token) response.cookies.delete(ADMIN_COOKIE);
    response.cookies.delete(LEGACY_ADMIN_COOKIE);
    return response;
  }

  // Pages d'administration : jamais mises en cache, jamais indexées, jamais encadrées.
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store, max-age=0");
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}

export const config = {
  matcher: ["/admin/dashboard/:path*"],
};
