import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

// Revisión optimista: solo mira si la cookie es válida. La verificación real contra la
// base de datos se hace en cada página (requireUser / requireAdmin).
async function validToken(token: string | undefined, audience?: string) {
  const secret = process.env.SESSION_SECRET;
  if (!token || !secret) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"], ...(audience ? { audience } : {}) });
    return true;
  } catch {
    return false;
  }
}

const ADMIN_PUBLIC = ["/admin/ingresar", "/admin/configurar"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/admin")) {
    if (ADMIN_PUBLIC.includes(pathname)) return NextResponse.next();
    const isAdmin = await validToken(req.cookies.get("citeame_admin")?.value, "citeame-admin");
    return isAdmin ? NextResponse.next() : NextResponse.redirect(new URL("/admin/ingresar", req.nextUrl));
  }

  const loggedIn = await validToken(req.cookies.get("citeame_session")?.value);
  if ((pathname.startsWith("/panel") || pathname.startsWith("/activar") || pathname === "/cambiar-clave") && !loggedIn) {
    return NextResponse.redirect(new URL("/ingresar", req.nextUrl));
  }
  if ((pathname === "/ingresar" || pathname === "/registro") && loggedIn) {
    return NextResponse.redirect(new URL("/panel", req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/panel/:path*", "/activar", "/activar/:path*", "/cambiar-clave", "/ingresar", "/registro", "/admin", "/admin/:path*"],
};
