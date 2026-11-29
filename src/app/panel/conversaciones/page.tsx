import Link from "next/link";
import { Suspense } from "react";
import { replyAsClinic, returnToAssistant, takeConversation } from "@/app/actions/conversations";
import { CONVERSATION_TONE, ChatBubble } from "@/components/chat-bubble";
import { ActionButton, SubmitButton } from "@/components/form-bits";
import { PageHeader, SkeletonBlock } from "@/components/page-header";
import { Badge, Card, EmptyState, Textarea, cx } from "@/components/ui";
import { assistantConfigured } from "@/lib/assistant/engine";
import { getMessages } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { prettyPhone } from "@/lib/format";
import { conversationDetail, listConversations } from "@/lib/queries";
import { formatShortDate, formatTime12, localDateStr, localTimeStr } from "@/lib/time";

export async function generateMetadata() {
  const { m } = await getMessages();
  return { title: m.panel.conversations.title };
}

async function Inbox({ searchParams }: { searchParams: PageProps<"/panel/conversaciones">["searchParams"] }) {
  const { clinic } = await requireUser();
  const { m, locale } = await getMessages();
  const t = m.panel.conversations;
  const sp = await searchParams;
  const tz = clinic.timezone;
  const list = await listConversations(clinic.id);
  const selectedId = typeof sp.c === "string" ? sp.c : list[0]?.id;
  const detail = selectedId ? await conversationDetail(clinic.id, selectedId) : null;
  const today = localDateStr(new Date(), tz);
  const when = (d: Date) => (localDateStr(d, tz) === today ? formatTime12(localTimeStr(d, tz), locale) : formatShortDate(localDateStr(d, tz), locale));

  return (
    <>
      {!assistantConfigured() && (
        <Card className="mb-6 border-amber-ink/20 bg-amber-soft px-5 py-4 text-sm text-amber-ink">
          <p className="font-semibold">{t.noKeyTitle}</p>
          <p className="mt-1">
            {t.noKeyBefore}
            <span className="font-mono">ANTHROPIC_API_KEY</span>
            {t.noKeyAfter}
          </p>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card className="overflow-hidden">
          {list.length === 0 ? (
            <EmptyState title={t.emptyTitle}>{t.emptyBody}</EmptyState>
          ) : (
            <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto">
              {list.map((c) => {
                return (
                  <li key={c.id}>
                    <Link href={`/panel/conversaciones?c=${c.id}`} className={cx("block px-4 py-3 hover:bg-canvas/60", c.id === selectedId && "bg-brand-50/60")}>
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate font-medium">{c.patientName ?? prettyPhone(c.phone)}</p>
                        <span className="shrink-0 text-xs text-muted">{when(c.lastMessageAt)}</span>
                      </div>
                      <p className="mt-0.5 truncate text-sm text-muted">{c.lastBody?.replace(/\*/g, "") ?? ""}</p>
                      {c.status !== "ia" && (
                        <Badge tone={CONVERSATION_TONE[c.status]} className="mt-1.5">
                          {t.status[c.status]}
                        </Badge>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {detail ? (
          <Card className="flex min-h-[60vh] flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
              <div>
                <p className="font-semibold">{detail.patient?.name ?? t.newPatient}</p>
                <p className="text-sm text-muted">
                  {prettyPhone(detail.conversation.phone)}
                  {detail.patient && !detail.patient.dataConsentAt && <span className="ml-2 text-amber-ink">{t.noConsent}</span>}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={CONVERSATION_TONE[detail.conversation.status]}>{t.status[detail.conversation.status]}</Badge>
                {detail.conversation.handoffReason && <Badge>{t.handoff[detail.conversation.handoffReason]}</Badge>}
                {detail.conversation.status === "tomada_por_humano" || detail.conversation.status === "pasada_a_doctor" || detail.conversation.status === "urgente" ? (
                  <form action={returnToAssistant}>
                    <input type="hidden" name="id" value={detail.conversation.id} />
                    <ActionButton variant="secondary">{t.returnToAi}</ActionButton>
                  </form>
                ) : null}
                {detail.conversation.status !== "tomada_por_humano" && (
                  <form action={takeConversation}>
                    <input type="hidden" name="id" value={detail.conversation.id} />
                    <ActionButton variant="secondary">{t.take}</ActionButton>
                  </form>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto bg-canvas/70 px-4 py-4">
              {detail.messages.map((msg) => (
                <ChatBubble key={msg.id} role={msg.role} body={msg.body} label={t.role[msg.role]} time={formatTime12(localTimeStr(msg.createdAt, tz), locale)} />
              ))}
            </div>

            <form action={replyAsClinic} className="flex items-end gap-2 border-t border-line px-4 py-3">
              <input type="hidden" name="id" value={detail.conversation.id} />
              <Textarea name="body" rows={2} placeholder={t.replyPlaceholder} className="flex-1" />
              <SubmitButton pendingText={t.sending}>{t.send}</SubmitButton>
            </form>

            {detail.events.length > 0 && (
              <details className="border-t border-line px-5 py-3 text-sm">
                <summary className="cursor-pointer font-medium text-muted">{t.log(detail.events.length)}</summary>
                <ul className="mt-2 space-y-1.5 font-mono text-xs">
                  {detail.events.map((e) => (
                    <li key={e.id} className="rounded-md bg-canvas px-2 py-1.5">
                      <span className="text-muted">{formatTime12(localTimeStr(e.createdAt, tz), locale)}</span> · <span className="font-semibold">{e.kind}</span> {e.name}
                      {e.input && <div className="truncate text-muted">{t.input} {e.input}</div>}
                      {e.output && <div className="truncate text-muted">{t.output} {e.output}</div>}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Card>
        ) : (
          <Card>
            <EmptyState title={t.choose} />
          </Card>
        )}
      </div>
    </>
  );
}

export default async function ConversacionesPage(props: PageProps<"/panel/conversaciones">) {
  const { m } = await getMessages();
  const t = m.panel.conversations;
  return (
    <>
      <PageHeader
        title={t.title}
        description={t.description}
        action={
          <Link href="/panel/conversaciones/simulador" className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700">
            {t.tryAssistant}
          </Link>
        }
      />
      <Suspense fallback={<SkeletonBlock className="h-[60vh]" />}>
        <Inbox searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
