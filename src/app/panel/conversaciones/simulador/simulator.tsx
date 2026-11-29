"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { simulateIncoming } from "@/app/actions/conversations";
import { CONVERSATION_TONE, ChatBubble } from "@/components/chat-bubble";
import { Badge, Button, Input } from "@/components/ui";
import { useMessages } from "@/i18n/client";

type Msg = { role: "paciente" | "asistente"; body: string };

export function Simulator({ assistantName, staff }: { assistantName: string; staff: { name: string; phone: string }[] }) {
  const { m: msg } = useMessages();
  const t = msg.panel.simulator;
  const [phone, setPhone] = useState("300 000 0001");
  const [text, setText] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const endRef = useRef<HTMLDivElement>(null);

  function send(body: string) {
    const clean = body.trim();
    if (!clean || pending) return;
    setError(null);
    setMsgs((m) => [...m, { role: "paciente", body: clean }]);
    setText("");
    start(async () => {
      const res = await simulateIncoming(phone, clean);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setConversationId(res.conversationId);
      setStatus(res.status);
      setMsgs((m) => [...m, ...res.replies.map((r) => ({ role: "asistente" as const, body: r }))]);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="mx-auto flex h-[70vh] w-full max-w-md flex-col overflow-hidden rounded-[28px] border-8 border-ink bg-[#efeae2] shadow-xl">
        <div className="flex items-center gap-3 bg-brand-700 px-4 py-3 text-white">
          <div className="grid h-9 w-9 place-items-center rounded-full bg-white/20 font-semibold">{assistantName[0]}</div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{t.virtualAssistant(assistantName)}</p>
            <p className="text-xs text-white/70">{pending ? t.typing : t.online}</p>
          </div>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
          {msgs.length === 0 && (
            <p className="mx-auto mt-6 max-w-[80%] rounded-lg bg-amber-soft px-3 py-2 text-center text-xs text-amber-ink">
              {t.intro}
            </p>
          )}
          {msgs.map((m, i) => (
            <ChatBubble key={i} role={m.role} body={m.body} label={msg.panel.conversations.role[m.role]} />
          ))}
          {pending && (
            <div className="flex justify-end">
              <span className="rounded-2xl bg-brand-50 px-3 py-2 text-sm text-muted">…</span>
            </div>
          )}
          <div ref={endRef} />
        </div>
        <form
          className="flex gap-2 bg-[#f0f0f0] px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t.messagePlaceholder} className="rounded-full" aria-label={t.messageLabel} />
          <Button type="submit" disabled={pending || !text.trim()} className="rounded-full">
            {t.send}
          </Button>
        </form>
      </div>

      <div className="space-y-4">
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <label htmlFor="sim-phone" className="text-sm font-medium">
            {t.testPhone}
          </label>
          <Input
            id="sim-phone"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setMsgs([]);
              setStatus(null);
              setConversationId(null);
            }}
            className="mt-1.5"
            inputMode="tel"
          />
          <p className="mt-1.5 text-xs text-muted">{t.testPhoneHint}</p>
          {staff.length > 0 && (
            <div className="mt-3 border-t border-line pt-3">
              <p className="text-xs font-medium text-muted">{t.staffTitle}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {staff.map((c) => (
                  <button
                    key={c.phone}
                    type="button"
                    onClick={() => {
                      setPhone(c.phone.slice(-10));
                      setMsgs([]);
                      setStatus(null);
                      setConversationId(null);
                    }}
                    className="rounded-full border border-brand-500 px-2.5 py-1 text-xs text-brand-700 hover:bg-brand-50"
                  >
                    {t.writeAs(c.name)}
                  </button>
                ))}
              </div>
            </div>
          )}
          {status && (
            <div className="mt-3 flex items-center gap-2 text-sm">
              {t.status} <Badge tone={CONVERSATION_TONE[status] ?? "brand"}>{msg.panel.conversations.status[status] ?? status}</Badge>
            </div>
          )}
          {conversationId && (
            <Link href={`/panel/conversaciones?c=${conversationId}`} className="mt-3 inline-block text-sm font-medium text-brand-600 hover:underline">
              {t.seeInConversations}
            </Link>
          )}
          {error && <p className="mt-3 rounded-lg bg-red-soft px-3 py-2 text-sm text-red-ink">{error}</p>}
        </div>
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <p className="text-sm font-medium">{t.tryThese}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {t.suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                disabled={pending}
                className="rounded-full border border-line-strong px-2.5 py-1 text-left text-xs hover:border-brand-500 disabled:opacity-50"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
