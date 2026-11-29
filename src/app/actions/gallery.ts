"use server";

import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getMessages } from "@/i18n/server";
import type { Messages } from "@/i18n/messages";
import { requireUser } from "@/lib/auth";
import { type FormState, formValues, zodFieldErrors } from "@/lib/form";
import { parseVideoUrl } from "@/lib/video";

const MAX_PHOTOS = 60;
const MAX_BYTES = 2_500_000;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

/** Mensajes de la galería en el idioma del doctor. */
type G = Messages["settings"]["gallery"]["actions"];

async function galleryMessages() {
  return (await getMessages()).m.settings.gallery.actions;
}

function refresh(slug: string) {
  revalidatePath("/panel/pagina", "layout");
  revalidatePath(`/${slug}`);
}

async function ownProcedure(clinicId: string, procedureId: string | null) {
  if (!procedureId) return null;
  const db = await getDb();
  const [p] = await db
    .select({ id: schema.procedures.id })
    .from(schema.procedures)
    .where(and(eq(schema.procedures.id, procedureId), eq(schema.procedures.clinicId, clinicId)))
    .limit(1);
  return p?.id ?? null;
}

export type UploadResult = { ok: true } | { ok: false; error: string };

/** Sube una foto (ya reducida en el navegador). Se llama una vez por foto. */
export async function uploadPhoto(formData: FormData): Promise<UploadResult> {
  const { clinic } = await requireUser();
  const g = await galleryMessages();
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: g.noImage };
  if (!ALLOWED.includes(file.type)) return { ok: false, error: g.onlyImages };
  if (file.size > MAX_BYTES) return { ok: false, error: g.tooHeavy };
  const showsPatient = formData.get("showsPatient") === "on";
  const consent = formData.get("patientConsent") === "on";
  if (showsPatient && !consent) return { ok: false, error: g.needConsent };

  const db = await getDb();
  const [{ n }] = await db
    .select({ n: count() })
    .from(schema.galleryItems)
    .where(and(eq(schema.galleryItems.clinicId, clinic.id), eq(schema.galleryItems.kind, "foto")));
  if (n >= MAX_PHOTOS) return { ok: false, error: g.maxPhotos(MAX_PHOTOS) };

  const procedureId = await ownProcedure(clinic.id, String(formData.get("procedureId") || "") || null);
  const caption = String(formData.get("caption") ?? "").trim().slice(0, 200);
  const data = Buffer.from(await file.arrayBuffer());
  const [media] = await db
    .insert(schema.mediaFiles)
    .values({ clinicId: clinic.id, mime: file.type, bytes: data.length, data })
    .returning({ id: schema.mediaFiles.id });
  await db.insert(schema.galleryItems).values({
    clinicId: clinic.id,
    kind: "foto",
    mediaFileId: media.id,
    caption,
    procedureId,
    showsPatient,
    patientConsent: consent,
    position: n,
  });
  refresh(clinic.slug);
  return { ok: true };
}

const videoSchema = (g: G) =>
  z.object({
    videoUrl: z.string().trim().refine((u) => parseVideoUrl(u) !== null, g.invalidVideo),
    caption: z.string().trim().max(200).optional(),
    procedureId: z.string().optional(),
  });

export async function addVideo(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireUser();
  const g = await galleryMessages();
  const values = formValues(formData, ["videoUrl", "caption", "procedureId"]);
  const parsed = videoSchema(g).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const db = await getDb();
  await db.insert(schema.galleryItems).values({
    clinicId: clinic.id,
    kind: "video",
    videoUrl: parsed.data.videoUrl,
    caption: parsed.data.caption ?? "",
    procedureId: await ownProcedure(clinic.id, parsed.data.procedureId || null),
  });
  refresh(clinic.slug);
  return { ok: true, message: g.videoAdded };
}

export async function deleteGalleryItem(formData: FormData) {
  const { clinic } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const db = await getDb();
  const [item] = await db
    .select()
    .from(schema.galleryItems)
    .where(and(eq(schema.galleryItems.id, id), eq(schema.galleryItems.clinicId, clinic.id)))
    .limit(1);
  if (!item) return;
  await db.delete(schema.galleryItems).where(eq(schema.galleryItems.id, item.id));
  if (item.mediaFileId) await db.delete(schema.mediaFiles).where(eq(schema.mediaFiles.id, item.mediaFileId));
  refresh(clinic.slug);
}

export async function setItemProcedure(formData: FormData) {
  const { clinic } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const procedureId = await ownProcedure(clinic.id, String(formData.get("procedureId") || "") || null);
  const db = await getDb();
  await db
    .update(schema.galleryItems)
    .set({ procedureId })
    .where(and(eq(schema.galleryItems.id, id), eq(schema.galleryItems.clinicId, clinic.id)));
  refresh(clinic.slug);
}

const procedureSchema = (g: G) =>
  z.object({
    name: z.string().trim().min(2, g.nameRequired).max(80),
    description: z.string().trim().max(1000).optional(),
    durationText: z.string().trim().max(60).optional(),
    priceFromCop: z.coerce.number().int().min(0).max(100_000_000).optional(),
  });

export async function addProcedure(_prev: FormState, formData: FormData): Promise<FormState> {
  const { clinic } = await requireUser();
  const g = await galleryMessages();
  const values = formValues(formData, ["name", "description", "durationText", "priceFromCop"]);
  const parsed = procedureSchema(g).safeParse({
    ...Object.fromEntries(formData),
    priceFromCop: String(formData.get("priceFromCop") ?? "").replace(/\D/g, "") || "0",
  });
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values };
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(schema.procedures).where(eq(schema.procedures.clinicId, clinic.id));
  await db.insert(schema.procedures).values({
    clinicId: clinic.id,
    name: parsed.data.name,
    description: parsed.data.description ?? "",
    durationText: parsed.data.durationText ?? "",
    priceFromCop: parsed.data.priceFromCop ?? 0,
    position: n,
  });
  refresh(clinic.slug);
  return { ok: true, message: g.procedureAdded };
}

export async function toggleProcedure(formData: FormData) {
  const { clinic } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "1";
  const db = await getDb();
  await db
    .update(schema.procedures)
    .set({ active })
    .where(and(eq(schema.procedures.id, id), eq(schema.procedures.clinicId, clinic.id)));
  refresh(clinic.slug);
}

export async function deleteProcedure(formData: FormData) {
  const { clinic } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const db = await getDb();
  await db.delete(schema.procedures).where(and(eq(schema.procedures.id, id), eq(schema.procedures.clinicId, clinic.id)));
  refresh(clinic.slug);
}
