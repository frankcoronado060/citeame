import { NextResponse } from "next/server";

/**
 * Cierra la sesión del doctor borrando la cookie y manda a iniciar sesión.
 * Se usa cuando la sesión ya no es válida (cambió la contraseña, se borró el usuario...):
 * sin borrar la cookie, el proxy y la página se rebotarían en un ciclo infinito.
 */
export async function GET(req: Request) {
  const res = NextResponse.redirect(new URL("/ingresar", req.url));
  res.cookies.delete("citeame_session");
  return res;
}
