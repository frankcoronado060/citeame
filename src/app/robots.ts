import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/tokens";

/** Buscadores: sí a las páginas públicas; no al panel, al administrador, a la API ni a los links privados de citas. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/panel", "/admin", "/api/", "/cita/", "/activar", "/cambiar-clave", "/recuperar", "/salir"] },
    host: appUrl(),
  };
}
