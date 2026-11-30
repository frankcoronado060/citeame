import type { Instrumentation } from "next";

/** Cada error del servidor queda en los logs y, si ALERT_EMAIL está configurado, llega por correo. */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportServerError } = await import("@/lib/error-alerts");
  // Solo la ruta, sin parámetros, y con los links privados tapados (/cita/<token>, /api/calendario/<token>).
  const path = request.path
    .split("?")[0]
    .split("/")
    .map((seg) => (seg.length >= 20 ? "[link]" : seg))
    .join("/");
  await reportServerError(err, { path, method: request.method, routeType: context.routeType });
};
