import { ImageResponse } from "next/og";
import { getMessages } from "@/i18n/server";
import { clinicBySlug } from "@/lib/queries";

// Texto fijo: `alt` es una exportación estática y no puede depender del idioma (ver m.patient.og.alt).
export const alt = "Agenda tu cita en línea";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Vista previa al compartir el link del doctor en WhatsApp, Instagram o Facebook. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { m } = await getMessages();
  const t = m.patient.og;
  const clinic = await clinicBySlug(slug);
  const name = clinic?.doctorName ?? "Citéame";
  const specialty = clinic?.specialty ?? t.defaultSpecialty;
  const city = clinic?.city ?? "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "linear-gradient(135deg, #06322b 0%, #0e6b5c 60%, #13806d 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, opacity: 0.8 }}>{[specialty, city].filter(Boolean).join(" · ")}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>{name}</div>
          <div style={{ marginTop: 28, display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ background: "#f26b4b", color: "white", fontSize: 34, padding: "14px 28px", borderRadius: 16, fontWeight: 700 }}>
              {t.cta}
            </div>
            <div style={{ fontSize: 30, opacity: 0.85 }}>{t.sub}</div>
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 28, opacity: 0.7 }}>citeame.co/{slug}</div>
      </div>
    ),
    size,
  );
}
