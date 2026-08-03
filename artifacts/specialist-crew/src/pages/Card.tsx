import { useState, useEffect } from "react";

/* ─── Types ─────────────────────────────────────────────────── */
type CardLink = { id: string; type: string; label: string; value: string };
type CardData = {
  name: string; title: string; company: string; tagline: string;
  tags: string[]; profileImage: string | null;
  bannerColor: string; accentColor: string; slug: string;
  links: CardLink[];
};

/* ─── Icons (SVG paths, 24×24 viewBox) ─────────────────────── */
const ICON: Record<string, string> = {
  phone:     "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z",
  email:     "M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z",
  url:       "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.9 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z",
  location:  "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
  instagram: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z",
  tiktok:    "M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.22 8.22 0 004.84 1.55V6.79a4.85 4.85 0 01-1.07-.1z",
  whatsapp:  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z",
  cashapp:   "M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm.5 17.5v1h-1v-1.07c-1.77-.28-3-1.38-3-2.93h1.5c0 .83.67 1.5 1.5 1.5h1c.83 0 1.5-.67 1.5-1.5 0-.81-.56-1.38-1.75-1.63l-1.25-.25C9.75 12.27 9 11.24 9 10c0-1.44 1.23-2.54 3-2.82V6h1v1.25c1.77.28 3 1.38 3 2.75h-1.5c0-.83-.67-1.5-1.5-1.5h-1c-.83 0-1.5.67-1.5 1.5 0 .81.56 1.38 1.75 1.63l1.25.25c1.75.35 2.5 1.38 2.5 2.62 0 1.44-1.23 2.54-3 2.5z",
  linkedin:  "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  twitter:   "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.845L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  facebook:  "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z",
  youtube:   "M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
  telegram:  "M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.96 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z",
  custom:    "M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z",
};

/* ─── Link → href ────────────────────────────────────────────── */
function linkHref(link: CardLink): string {
  const v = link.value;
  switch (link.type) {
    case "phone":     return `tel:${v.replace(/\s/g, "")}`;
    case "email":     return `mailto:${v}`;
    case "url":       return v.startsWith("http") ? v : `https://${v}`;
    case "instagram": return `https://instagram.com/${v.replace("@", "")}`;
    case "tiktok":    return `https://tiktok.com/@${v.replace("@", "")}`;
    case "whatsapp":  return `https://wa.me/${v.replace(/[\s+\-()]/g, "")}`;
    case "cashapp":   return `https://cash.app/${v.startsWith("$") ? v : "$" + v}`;
    case "location":  return `https://maps.google.com/?q=${encodeURIComponent(v)}`;
    case "linkedin":  return v.startsWith("http") ? v : `https://linkedin.com/in/${v.replace("@", "")}`;
    case "twitter":   return `https://x.com/${v.replace("@", "")}`;
    case "facebook":  return v.startsWith("http") ? v : `https://facebook.com/${v}`;
    case "youtube":   return v.startsWith("http") ? v : `https://youtube.com/@${v.replace("@", "")}`;
    case "telegram":  return `https://t.me/${v.replace("@", "")}`;
    default:          return v.startsWith("http") ? v : `https://${v}`;
  }
}

/* ─── vCard download ────────────────────────────────────────── */
function downloadVCard(card: CardData) {
  const ph  = card.links.find(l => l.type === "phone");
  const em  = card.links.find(l => l.type === "email");
  const url = card.links.find(l => l.type === "url");
  const lines = [
    "BEGIN:VCARD", "VERSION:3.0",
    `FN:${card.name}`,
    `TITLE:${card.title}`,
    `ORG:${card.company}`,
    ph  ? `TEL;TYPE=CELL:${ph.value}` : "",
    em  ? `EMAIL:${em.value}` : "",
    url ? `URL:${url.value}` : "",
    card.profileImage ? `PHOTO;VALUE=URI:${card.profileImage}` : "",
    "END:VCARD",
  ].filter(Boolean).join("\r\n");
  const blob = new Blob([lines], { type: "text/vcard" });
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(blob),
    download: `${card.name.replace(/\s+/g, "_")}.vcf`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ─── Icon circle ────────────────────────────────────────────── */
function Dot({ type, color }: { type: string; color: string }) {
  return (
    <div style={{ width: 46, height: 46, borderRadius: "50%", background: color, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff">
        <path d={ICON[type] ?? ICON.custom} />
      </svg>
    </div>
  );
}

/* ─── Card page ─────────────────────────────────────────────── */
export default function Card() {
  const [card, setCard] = useState<CardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/card")
      .then(r => r.json())
      .then(d => { setCard(d.card); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (card) document.title = `${card.name} · ${card.company}`;
    return () => { document.title = "Specialist Crew"; };
  }, [card]);

  if (loading) return (
    <div style={{ minHeight: "100dvh", background: "#f5f5f5", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: 40, height: 40, border: "3px solid #FF3C00", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  if (!card) return (
    <div style={{ minHeight: "100dvh", background: "#f5f5f5", display: "flex", alignItems: "center", justifyContent: "center", color: "#666" }}>
      Card not found.
    </div>
  );

  const accent = card.accentColor || "#FF3C00";

  return (
    <div style={{ minHeight: "100dvh", background: "#f0f0f0", display: "flex", justifyContent: "center", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 460, background: "#fff", minHeight: "100dvh", position: "relative", boxShadow: "0 0 40px rgba(0,0,0,0.12)" }}>

        {/* ── Banner ── */}
        <div style={{ background: card.bannerColor, height: 200, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", position: "relative" }}>
          <img src="/brand/icon-w.png" alt="" style={{ height: 130, opacity: 0.92, objectFit: "contain", userSelect: "none" }}
            onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
        </div>

        {/* ── Profile photo ── */}
        <div style={{ padding: "0 24px" }}>
          <div style={{ marginTop: -46, marginBottom: 14 }}>
            {card.profileImage ? (
              <img src={card.profileImage} alt={card.name}
                style={{ width: 92, height: 92, borderRadius: "50%", objectFit: "cover", border: "3.5px solid #fff", boxShadow: "0 2px 12px rgba(0,0,0,0.18)", display: "block" }} />
            ) : (
              <div style={{ width: 92, height: 92, borderRadius: "50%", background: accent, border: "3.5px solid #fff", boxShadow: "0 2px 12px rgba(0,0,0,0.18)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 36, fontWeight: 800 }}>
                {card.name.charAt(0)}
              </div>
            )}
          </div>

          {/* ── Identity ── */}
          <div style={{ marginBottom: 16 }}>
            <h1 style={{ margin: "0 0 4px", fontSize: 26, fontWeight: 800, color: "#111", lineHeight: 1.2 }}>{card.name}</h1>
            <div style={{ fontSize: 17, fontWeight: 700, color: "#111", lineHeight: 1.4 }}>
              {card.title}
              {card.title && card.company && <br />}
              {card.company}
            </div>
            {card.tagline && (
              <div style={{ marginTop: 6, color: "#666", fontSize: 14, lineHeight: 1.5 }}>
                {card.tagline.split("\n").map((line, i) => <div key={i}>{line}</div>)}
              </div>
            )}
            {card.tags.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                {card.tags.map(tag => (
                  <span key={tag} style={{ padding: "3px 10px", border: "1px solid #ccc", borderRadius: 20, fontSize: 13, color: "#444", fontWeight: 500 }}>{tag}</span>
                ))}
              </div>
            )}
          </div>

          {/* ── Divider ── */}
          <div style={{ height: 1, background: "#f0f0f0", margin: "4px 0 16px" }} />

          {/* ── Links ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 28 }}>
            {card.links.map(link => (
              <a key={link.id} href={linkHref(link)} target={link.type !== "phone" && link.type !== "email" ? "_blank" : undefined}
                rel="noopener noreferrer"
                style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 4px", textDecoration: "none", borderRadius: 10, transition: "background 0.15s" }}
                onMouseEnter={e => (e.currentTarget.style.background = "#f9f9f9")}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
              >
                <Dot type={link.type} color={accent} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: "#111", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{link.value}</div>
                  {link.label && <div style={{ fontSize: 12, color: "#888", marginTop: 1 }}>{link.label}</div>}
                </div>
              </a>
            ))}
          </div>

          {/* ── Save Contact ── */}
          <button
            onClick={() => { downloadVCard(card); setSaved(true); setTimeout(() => setSaved(false), 2500); }}
            style={{ width: "100%", padding: "14px", background: saved ? "#22c55e" : accent, color: "#fff", border: "none", borderRadius: 12, fontSize: 16, fontWeight: 700, cursor: "pointer", marginBottom: 32, transition: "background 0.2s", letterSpacing: "0.01em" }}
          >
            {saved ? "✓ Guardado en contactos" : "Guardar contacto"}
          </button>
        </div>
      </div>
    </div>
  );
}
