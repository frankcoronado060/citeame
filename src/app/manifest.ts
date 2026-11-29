import type { MetadataRoute } from "next";

/** Permite instalar el panel como app en el celular (pantalla de inicio). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Citéame",
    short_name: "Citéame",
    description: "Tu agenda, tus pacientes y Ceci, tu asistente virtual.",
    id: "/panel",
    start_url: "/panel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "es-CO",
    background_color: "#f6f4ef",
    theme_color: "#0e6b5c",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
