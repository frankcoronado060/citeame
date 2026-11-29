import { Suspense } from "react";
import { deleteGalleryItem, deleteProcedure, setItemProcedure, toggleProcedure } from "@/app/actions/gallery";
import { ActionButton } from "@/components/form-bits";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, CardHeader, EmptyState, cx } from "@/components/ui";
import { getMessages } from "@/i18n/server";
import type { Messages } from "@/i18n/messages";
import { requireUser } from "@/lib/auth";
import { formatCop } from "@/lib/format";
import { clinicGallery, clinicProcedures } from "@/lib/queries";
import { parseVideoUrl } from "@/lib/video";
import { PageTabs } from "../page-tabs";
import { AddProcedureForm, AddVideoForm, PhotoUploader } from "./gallery-forms";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.settings.gallery.title };
}

async function Gallery() {
  const { clinic } = await requireUser();
  const { m } = await getMessages();
  const t = m.settings.gallery;
  const [procedures, items] = await Promise.all([clinicProcedures(clinic.id), clinicGallery(clinic.id)]);
  const procOptions = procedures.map((p) => ({ id: p.id, name: p.name }));
  const photos = items.filter((i) => i.kind === "foto");
  const videos = items.filter((i) => i.kind === "video");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title={t.proceduresTitle} description={t.proceduresDescription} />
        {procedures.length > 0 && (
          <ul className="divide-y divide-line">
            {procedures.map((p) => (
              <li key={p.id} className={cx("flex items-start justify-between gap-4 px-5 py-3", !p.active && "opacity-55")}>
                <div className="min-w-0">
                  <p className="font-medium">
                    {p.name} {!p.active && <Badge>{t.hiddenBadge}</Badge>}
                  </p>
                  <p className="text-sm text-muted">
                    {[p.durationText, p.priceFromCop ? t.priceFrom(formatCop(p.priceFromCop, m.common.priceOnRequest)) : null].filter(Boolean).join(" · ") || t.noDurationNoPrice}
                  </p>
                  {p.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{p.description}</p>}
                </div>
                <div className="flex shrink-0 gap-1">
                  <form action={toggleProcedure}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="active" value={p.active ? "0" : "1"} />
                    <ActionButton variant="secondary">{p.active ? t.hide : t.show}</ActionButton>
                  </form>
                  <form action={deleteProcedure}>
                    <input type="hidden" name="id" value={p.id} />
                    <ActionButton variant="danger" confirmText={t.deleteProcedureConfirm}>
                      {m.common.delete}
                    </ActionButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
        <AddProcedureForm />
      </Card>

      <Card>
        <CardHeader title={t.photosTitle} description={t.photosDescription(photos.length)} />
        <PhotoUploader procedures={procOptions} />
        {photos.length === 0 ? (
          <EmptyState title={t.noPhotos} />
        ) : (
          <ul className="grid gap-3 border-t border-line p-5 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((ph) => (
              <li key={ph.id} className="overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/${ph.mediaFileId}`} alt={ph.caption || t.photoAlt} className="aspect-square w-full object-cover" loading="lazy" />
                <div className="space-y-1.5 p-2 text-xs">
                  {ph.caption && <p className="line-clamp-2">{ph.caption}</p>}
                  {ph.showsPatient && <Badge tone="amber">{t.patientBadge}</Badge>}
                  <ItemControls id={ph.id} procedureId={ph.procedureId} procedures={procOptions} m={m} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title={t.videosTitle} description={t.videosDescription} />
        {videos.length > 0 && (
          <ul className="divide-y divide-line">
            {videos.map((v) => {
              const embed = parseVideoUrl(v.videoUrl);
              return (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{v.caption || t.videoFallback}</p>
                    <a href={v.videoUrl} target="_blank" rel="noreferrer" className="block max-w-md truncate text-muted hover:text-brand-600">
                      {embed?.provider ?? t.linkFallback} · {v.videoUrl}
                    </a>
                  </div>
                  <ItemControls id={v.id} procedureId={v.procedureId} procedures={procOptions} m={m} />
                </li>
              );
            })}
          </ul>
        )}
        <AddVideoForm procedures={procOptions} />
      </Card>
    </div>
  );
}

function ItemControls({ id, procedureId, procedures, m }: { id: string; procedureId: string | null; procedures: { id: string; name: string }[]; m: Messages }) {
  const t = m.settings.gallery;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {procedures.length > 0 && (
        <form action={setItemProcedure} className="flex items-center gap-1">
          <input type="hidden" name="id" value={id} />
          <select name="procedureId" defaultValue={procedureId ?? ""} className="h-7 max-w-36 rounded-md border border-line-strong bg-surface px-1 text-xs" aria-label={t.procedureAria}>
            <option value="">{t.noProcedure}</option>
            {procedures.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <ActionButton variant="secondary">{t.assign}</ActionButton>
        </form>
      )}
      <form action={deleteGalleryItem}>
        <input type="hidden" name="id" value={id} />
        <ActionButton variant="danger" confirmText={t.deleteItemConfirm}>
          {m.common.delete}
        </ActionButton>
      </form>
    </div>
  );
}

export default async function GaleriaPage() {
  const { m } = await getMessages();
  return (
    <>
      <PageHeader title={m.settings.page.title} description={m.settings.page.description} />
      <PageTabs active="galeria" />
      <Suspense fallback={<SkeletonBlock className="h-[520px]" />}>
        <Gallery />
      </Suspense>
    </>
  );
}
