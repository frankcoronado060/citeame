/** Convierte un link de YouTube, TikTok, Instagram o Vimeo en uno que se puede mostrar dentro de la página. */
export type VideoEmbed = { provider: "youtube" | "tiktok" | "instagram" | "vimeo"; embedUrl: string; vertical: boolean };

export function parseVideoUrl(raw: string): VideoEmbed | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^www\.|^m\./, "");

  if (host === "youtu.be") {
    const id = url.pathname.slice(1).split("/")[0];
    return id ? { provider: "youtube", embedUrl: `https://www.youtube-nocookie.com/embed/${id}`, vertical: false } : null;
  }
  if (host === "youtube.com") {
    const shorts = url.pathname.match(/^\/shorts\/([\w-]+)/);
    if (shorts) return { provider: "youtube", embedUrl: `https://www.youtube-nocookie.com/embed/${shorts[1]}`, vertical: true };
    const v = url.searchParams.get("v");
    if (v && /^[\w-]+$/.test(v)) return { provider: "youtube", embedUrl: `https://www.youtube-nocookie.com/embed/${v}`, vertical: false };
    return null;
  }
  if (host === "tiktok.com") {
    const m = url.pathname.match(/\/video\/(\d+)/);
    return m ? { provider: "tiktok", embedUrl: `https://www.tiktok.com/embed/v2/${m[1]}`, vertical: true } : null;
  }
  if (host === "instagram.com") {
    const m = url.pathname.match(/^\/(p|reel|reels|tv)\/([\w-]+)/);
    return m ? { provider: "instagram", embedUrl: `https://www.instagram.com/${m[1] === "reels" ? "reel" : m[1]}/${m[2]}/embed`, vertical: true } : null;
  }
  if (host === "vimeo.com") {
    const m = url.pathname.match(/^\/(\d+)/);
    return m ? { provider: "vimeo", embedUrl: `https://player.vimeo.com/video/${m[1]}`, vertical: false } : null;
  }
  return null;
}
