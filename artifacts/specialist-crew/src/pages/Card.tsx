import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import Seo from "../components/Seo";
import { CardPreview, type CardPreviewData, type CardPreviewLink } from "../components/CardPreview";

/* ─── vCard download ────────────────────────────────────────── */
function downloadVCard(card: CardPreviewData) {
  const ph  = card.links.find((l: CardPreviewLink) => l.type === "phone");
  const em  = card.links.find((l: CardPreviewLink) => l.type === "email");
  const url = card.links.find((l: CardPreviewLink) => l.type === "url");
  const lines = [
    "BEGIN:VCARD", "VERSION:3.0",
    `FN:${card.name}`,
    `TITLE:${card.title}`,
    `ORG:${card.company}`,
    ph  ? `TEL;TYPE=CELL:${ph.value}` : "",
    em  ? `EMAIL:${em.value}` : "",
    url ? `URL:${url.value}` : "",
    card.profileImage && !card.profileImage.startsWith("data:") ? `PHOTO;VALUE=URI:${card.profileImage}` : "",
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

/* ─── Card page ─────────────────────────────────────────────── */
export default function Card() {
  const [location] = useLocation();
  const slug = location.startsWith("/em/") ? decodeURIComponent(location.slice("/em/".length)) : "";
  const [card, setCard] = useState<CardPreviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(slug ? `/api/card/member/${encodeURIComponent(slug)}` : "/api/card")
      .then(r => r.json())
      .then(d => { setCard(d.card); setLoading(false); })
      .catch(() => setLoading(false));
  }, [slug]);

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

  return (
    <div style={{ minHeight: "100dvh", background: "#f0f0f0", display: "flex", justifyContent: "center", fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}>
      <Seo
        title={`${card.name} · ${card.company}`}
        description="Connect with Specialist Crew through our digital business card. Find contact details, explore business and social links, and save our contact information."
        path={slug ? `/em/${encodeURIComponent(slug)}` : "/me"}
      />
      <div style={{ width: "100%", maxWidth: 460, background: "#fff", minHeight: "100dvh", boxShadow: "0 0 40px rgba(0,0,0,0.12)" }}>
        <CardPreview data={card} onSave={() => downloadVCard(card!)} />
      </div>
    </div>
  );
}
