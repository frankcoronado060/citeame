"use client";

import { useEffect, useState, useTransition } from "react";
import { sendTestPush, subscribePush, unsubscribePush } from "@/app/actions/push";
import { Button } from "@/components/ui";
import { useMessages } from "@/i18n/client";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type Status = "cargando" | "no_soportado" | "ios_instalar" | "bloqueado" | "apagado" | "activo";

/** Activar avisos en este celular o computador, y cómo instalar el panel como app. */
export function PushSettings({ publicKey }: { publicKey: string }) {
  const [status, setStatus] = useState<Status>("cargando");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const t = useMessages().m.settings.settings.push;

  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    let cancelled = false;
    const done = (s: Status) => !cancelled && setStatus(s);
    if (!supported) {
      done(isIOS && !standalone ? "ios_instalar" : "no_soportado");
      return;
    }
    if (Notification.permission === "denied") {
      done("bloqueado");
      return;
    }
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => done(sub ? "activo" : "apagado"))
      .catch(() => done("no_soportado"));
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = () =>
    start(async () => {
      setMsg(null);
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setStatus(perm === "denied" ? "bloqueado" : "apagado");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });
      const res = await subscribePush(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
      if (res.ok) {
        setStatus("activo");
        setMsg(t.enabledMsg);
      } else setMsg(t.enableFailed);
    });

  const disable = () =>
    start(async () => {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await unsubscribePush(sub.endpoint);
        await sub.unsubscribe();
      }
      setStatus("apagado");
      setMsg(t.disabledMsg);
    });

  const test = () =>
    start(async () => {
      const { sent } = await sendTestPush();
      setMsg(sent ? t.testSent : t.testNotDelivered);
    });

  return (
    <div className="space-y-3 px-5 py-4 text-sm">
      {status === "cargando" && <p className="text-muted">{t.checking}</p>}
      {status === "no_soportado" && <p className="text-muted">{t.unsupported}</p>}
      {status === "ios_instalar" && (
        <p className="text-muted">
          {t.iosBefore}
          <strong>{t.iosShare}</strong>
          {t.iosMiddle}
          <strong>{t.iosAddHome}</strong>
          {t.iosAfter}
        </p>
      )}
      {status === "bloqueado" && <p className="text-muted">{t.blocked}</p>}
      {status === "apagado" && (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={enable} disabled={pending}>
            {pending ? t.enabling : t.enable}
          </Button>
          <span className="text-muted">{t.enableHint}</span>
        </div>
      )}
      {status === "activo" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-brand-700">{t.activeHere}</span>
          <Button variant="secondary" size="sm" onClick={test} disabled={pending}>
            {t.sendTest}
          </Button>
          <Button variant="ghost" size="sm" onClick={disable} disabled={pending}>
            {t.disable}
          </Button>
        </div>
      )}
      {msg && <p className="text-muted">{msg}</p>}
      <p className="border-t border-line pt-3 text-xs text-muted">
        <strong>{t.appTitle}</strong>
        {t.appAndroidBefore}
        <strong>{t.appInstall}</strong>
        {t.appOr}
        <strong>{t.appAddHome}</strong>
        {t.appIosBefore}
        <strong>{t.appIos}</strong>
        {t.appAfter}
      </p>
    </div>
  );
}
