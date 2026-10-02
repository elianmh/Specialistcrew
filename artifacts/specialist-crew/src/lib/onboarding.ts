export const NETWORKS = [
  ["facebook", "Facebook"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"],
  ["linkedin", "LinkedIn"], ["pinterest", "Pinterest"], ["x", "X"], ["whatsapp", "WhatsApp"], ["other", "Otra"],
] as const;
export const VIDEO_OPTIONS = [
  ["client", "Yo grabo mis propios videos"],
  ["crew", "Quiero que Specialist Crew produzca los videos"],
  ["both", "Ambos: yo grabo y el Crew produce"],
  ["none", "No necesito videos"],
  ["undecided", "Aun no lo he decidido"],
] as const;
export const AD_PLATFORMS = [
  ["meta", "Meta: Facebook, Instagram y todo su ecosistema"], ["google", "Google"], ["pinterest", "Pinterest"],
  ["tiktok", "TikTok"], ["linkedin", "LinkedIn"], ["other", "Otra"],
] as const;
export const SERVICES = [
  ["social_media", "Redes sociales"], ["video", "Video"], ["advertising", "Publicidad"], ["website", "Sitio web"],
  ["whatsapp_ai", "WhatsApp con IA"], ["email_automation", "Automatizacion de email"],
  ["social_automation", "Automatizacion de redes"], ["blog", "Blog"], ["seo", "SEO"], ["crm", "CRM"], ["other", "Otro"],
] as const;

export const label = (list: readonly (readonly [string, string])[], v: string) => list.find(x => x[0] === v)?.[1] ?? v;

export function apiErrorMessage(err: unknown, fallback = "No pudimos completar la accion. Intenta de nuevo."): string {
  const e = err as { status?: number; data?: { error?: string } | null; message?: string } | null;
  if (e?.data && typeof e.data === "object" && typeof e.data.error === "string") return e.data.error;
  if (e?.status === 401) return "Tu sesion no es valida. Inicia sesion de nuevo.";
  if (e?.status === 403) return "No tienes permiso para esta accion.";
  if (e?.status === 404) return "No encontramos el recurso solicitado.";
  if (e?.status === 429) return "Demasiados intentos. Espera un momento.";
  if (e?.message && !/^HTTP \d+/.test(e.message)) return e.message;
  return fallback;
}

export function invitationUrl(token: string) {
  const u = new URL(import.meta.env.BASE_URL + "bienvenida", window.location.origin);
  u.hash = `invite=${token}`;
  return u.toString();
}
