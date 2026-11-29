import type { GalleryItem, Procedure } from "@/db/schema";
import { Card } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import { formatCop } from "@/lib/format";
import { parseVideoUrl } from "@/lib/video";

/** Procedimientos, fotos y videos del doctor en su página pública. */
export async function Showcase({ procedures, items }: { procedures: Procedure[]; items: GalleryItem[] }) {
  const photos = items.filter((i) => i.kind === "foto" && i.mediaFileId);
  const videos = items.filter((i) => i.kind === "video").map((v) => ({ ...v, embed: parseVideoUrl(v.videoUrl) })).filter((v) => v.embed);
  const photosOf = (procId: string) => photos.filter((p) => p.procedureId === procId);
  if (!procedures.length && !photos.length && !videos.length) return null;
  const { m } = await getMessages();
  const t = m.patient.showcase;

  return (
    <>
      {procedures.length > 0 && (
        <Card className="p-6">
          <h2 className="font-semibold">{t.procedures}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {procedures.map((p) => {
              const cover = photosOf(p.id)[0];
              return (
                <article key={p.id} className="overflow-hidden rounded-xl border border-line">
                  {cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/media/${cover.mediaFileId}`} alt={p.name} className="aspect-[4/3] w-full object-cover" loading="lazy" />
                  )}
                  <div className="p-4">
                    <h3 className="font-medium">{p.name}</h3>
                    <p className="mt-0.5 text-sm text-muted">
                      {[p.durationText, p.priceFromCop ? t.priceFrom(formatCop(p.priceFromCop, m.common.priceOnRequest)) : null].filter(Boolean).join(" · ")}
                    </p>
                    {p.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink/80">{p.description}</p>}
                    <a href="#agendar" className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">
                      {t.bookAssessment}
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </Card>
      )}

      {photos.length > 0 && (
        <Card className="p-6">
          <h2 className="font-semibold">{t.photos}</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {photos.map((ph) => (
              <a key={ph.id} href={`/media/${ph.mediaFileId}`} target="_blank" rel="noreferrer" className="group relative block overflow-hidden rounded-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/${ph.mediaFileId}`} alt={ph.caption || t.photoAlt} className="aspect-square w-full object-cover transition-transform group-hover:scale-105" loading="lazy" />
                {ph.caption && (
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-xs text-white">{ph.caption}</span>
                )}
              </a>
            ))}
          </div>
        </Card>
      )}

      {videos.length > 0 && (
        <Card className="p-6">
          <h2 className="font-semibold">{t.videos}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {videos.map((v) => (
              <figure key={v.id}>
                <div className={v.embed!.vertical ? "mx-auto aspect-[9/16] max-h-[560px] w-full max-w-[320px]" : "aspect-video w-full"}>
                  <iframe
                    src={v.embed!.embedUrl}
                    title={v.caption || t.videoTitle}
                    className="h-full w-full rounded-lg border border-line"
                    loading="lazy"
                    allow="encrypted-media; picture-in-picture; fullscreen"
                    referrerPolicy="strict-origin-when-cross-origin"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-presentation"
                  />
                </div>
                {v.caption && <figcaption className="mt-1.5 text-sm text-muted">{v.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
