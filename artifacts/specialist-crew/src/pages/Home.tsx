import { useRef, useState, useEffect } from "react";
import { Link } from "wouter";
import type { IconType } from "react-icons";
import {
  FaFacebookF, FaInstagram, FaTiktok, FaGoogle, FaYoutube, FaLinkedinIn,
  FaPinterestP, FaFigma, FaWordpress, FaShopify, FaGithub, FaChrome, FaGlobe,
} from "react-icons/fa6";
import { trackEvent } from "../hooks/useTrack";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Chatbot from "../components/Chatbot";
import ParticleCanvas from "../components/ParticleCanvas";
import Seo from "../components/Seo";
import styles from "../styles/page.module.css";
import SCLogo from "../components/SCLogo";

type PortfolioItem = {
  id: string;
  title: string;
  description: string | null;
  url: string;
  imageUrl: string | null;
  videoUrl: string | null;
  category: string | null;
  tags: string | null;
  featured: boolean;
};

type MetaAdsResult = {
  id: string;
  sector: string;
  reach: string;
  impressions: string;
  clicks: string;
  ctr: string;
  conversions: string;
  spend: string;
  imageUrl: string;
  sortOrder: number;
};

const MENU_LINKS = [
  { label: "About", href: "/about" },
  { label: "Services", href: "#services" },
  { label: "Meta Ads Fort Myers", href: "/meta-ads-fort-myers" },
  { label: "Web Design Fort Myers", href: "/web-design-fort-myers" },
  { label: "Auto Dealer Marketing", href: "/auto-dealer-marketing" },
  { label: "Contractor Marketing", href: "/contractor-marketing-fort-myers" },
  { label: "FAQ", href: "/faq" },
  { label: "Pricing", href: "/pricing" },
  { label: "Español", href: "/agencia-de-marketing-fort-myers" },
  { label: "Our Work", href: "#work" },
  { label: "Get Started", href: "#funnel" },
  { label: "Client Portal", href: "/portal" },
  { label: "Contact", href: "/contact" },
];

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

const CYCLE_WORDS = [
  "WEB DESIGN", "AI DEV", "VOICE AGENTS", "META ADS",
  "SEO", "CRM SETUP", "AUTOMATION", "CODING", "GROWTH",
];

const TICKER_SERVICES = [
  "AI Development", "Claude AI", "ChatGPT Automation", "Gemini Integration",
  "Meta Ads", "Voice Agents", "Business AI", "Web Design",
  "SEO Strategy", "CRM Setup", "Coding", "Google Ads", "TikTok Ads",
  "E-commerce", "Email Marketing", "Automation Workflows", "Social Media",
  "Branding", "Landing Pages", "Lead Generation",
];
const TICKER_CELL_COUNT = 8;

function ServiceTicker({ onServiceClick }: { onServiceClick: (service: string) => void }) {
  const [services, setServices] = useState(() => TICKER_SERVICES.slice(0, TICKER_CELL_COUNT));
  const [rollingCells, setRollingCells] = useState<number[]>([]);
  const resetTimer = useRef<number | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const changeCount = Math.random() < 0.5 ? 2 : 3;
      const cellIndexes = Array.from({ length: TICKER_CELL_COUNT }, (_, index) => index)
        .sort(() => Math.random() - 0.5)
        .slice(0, changeCount);

      setServices(current => {
        return current.map((service, index) => {
          if (!cellIndexes.includes(index)) return service;
          const options = TICKER_SERVICES.filter(option => option !== service);
          return options[Math.floor(Math.random() * options.length)];
        });
      });

      setRollingCells(cellIndexes);
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => setRollingCells([]), 650);
    }, 2600);

    return () => {
      window.clearInterval(interval);
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    };
  }, []);

  return (
    <div className={styles.tickerBar}>
      <div className={styles.tickerTrack}>
        {services.map((service, index) => (
          <button
            key={index}
            className={styles.tickerItem}
            onClick={() => onServiceClick(service)}
            aria-label={`Ir al formulario: ${service}`}
          >
            <span className={`${styles.tickerCube} ${rollingCells.includes(index) ? styles.tickerCubeRolling : ""}`}>
              {service}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

const FUNNEL_CATEGORIES = [
  {
    label: "AI & Automation",
    services: ["AI Development", "Voice Agents", "ChatGPT Automation", "Claude AI", "Gemini Integration", "Business AI", "Automation Workflows"],
  },
  {
    label: "Web & Design",
    services: ["Web Design", "Landing Pages", "E-commerce", "Branding"],
  },
  {
    label: "Paid Advertising",
    services: ["Meta Ads", "Google Ads", "TikTok Ads", "Lead Generation"],
  },
  {
    label: "Growth & Strategy",
    services: ["SEO Strategy", "Email Marketing", "Social Media", "CRM Setup", "Coding"],
  },
];
const FUNNEL_SERVICES = FUNNEL_CATEGORIES.flatMap(c => c.services);

type MarketingServiceKey = "web" | "seo" | "paid";

const MARKETING_SERVICES: { title: string; key: MarketingServiceKey; desc: string }[] = [
  {
    title: "Web Design & Development",
    key: "web",
    desc: "Custom, high-converting websites and web apps engineered for speed, aesthetics, and results.",
  },
  {
    title: "SEO",
    key: "seo",
    desc: "Technical and content SEO to rank higher on Google and drive consistent, compounding organic traffic.",
  },
  {
    title: "Paid Ads Setup",
    key: "paid",
    desc: "Campaign strategy, tracking, and setup across Meta, Google, TikTok, and every platform your customers are on.",
  },
];

const MARKETING_REFERENCE_ICONS: {
  name: string;
  Icon: IconType;
  color: string;
  services: MarketingServiceKey[];
  primaryService: MarketingServiceKey;
}[] = [
  { name: "Facebook", Icon: FaFacebookF, color: "#1877F2", services: ["paid"], primaryService: "paid" },
  { name: "Instagram", Icon: FaInstagram, color: "#E4405F", services: ["paid"], primaryService: "paid" },
  { name: "TikTok", Icon: FaTiktok, color: "#111111", services: ["paid"], primaryService: "paid" },
  { name: "Google", Icon: FaGoogle, color: "#4285F4", services: ["paid", "seo"], primaryService: "paid" },
  { name: "YouTube", Icon: FaYoutube, color: "#FF0000", services: ["paid", "seo"], primaryService: "paid" },
  { name: "LinkedIn", Icon: FaLinkedinIn, color: "#0A66C2", services: ["paid"], primaryService: "paid" },
  { name: "Pinterest", Icon: FaPinterestP, color: "#BD081C", services: ["seo"], primaryService: "seo" },
  { name: "Figma", Icon: FaFigma, color: "#F24E1E", services: ["web"], primaryService: "web" },
  { name: "WordPress", Icon: FaWordpress, color: "#21759B", services: ["web", "seo"], primaryService: "web" },
  { name: "Shopify", Icon: FaShopify, color: "#95BF47", services: ["web"], primaryService: "web" },
  { name: "GitHub", Icon: FaGithub, color: "#181717", services: ["web"], primaryService: "web" },
  { name: "Chrome", Icon: FaChrome, color: "#4285F4", services: ["seo", "web"], primaryService: "seo" },
  { name: "Web", Icon: FaGlobe, color: "#111111", services: ["seo", "web"], primaryService: "seo" },
];

function LeadFunnel({ selectedServices }: { selectedServices: string[] }) {
  const [step, setStep] = useState(1);
  const params = new URLSearchParams(window.location.search);
  const [form, setForm] = useState({
    name: params.get("name") || params.get("full_name") || "",
    email: params.get("email") || params.get("email_address") || "",
    phone: params.get("phone") || params.get("phone_number") || "",
    notes: params.get("notes") || "",
    budget: params.get("budget") || "",
    timeframe: params.get("timeframe") || "",
  });
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleNext = () => {
    if (!form.name.trim()) { setError("Your name is required."); return; }
    if (!form.email.trim()) { setError("Your email is required."); return; }
    if (!form.phone.trim()) { setError("Your phone number is required."); return; }
    setError("");
    setStep(2);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError("");
    try {
      const tags = selectedServices.length > 0
        ? "\n\n" + selectedServices.map(s => `#${s.replace(/\s+/g, "")}`).join(" ")
        : "";
      const notes = form.notes.trim() + tags;
      const service = selectedServices[0] || "";
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, notes, service }),
      });
      if (!res.ok) throw new Error();
      setSubmitted(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className={styles.funnelSuccess}>
        <div className={styles.funnelSuccessIcon}>✓</div>
        <h3 className={styles.funnelSuccessTitle}>Message received!</h3>
        <p className={styles.funnelSuccessText}>We'll reach out shortly to help you grow.</p>
      </div>
    );
  }

  return (
    <div className={styles.funnelCard}>
      <div className={styles.funnelStepsRow}>
        <div className={`${styles.funnelStepDot} ${step >= 1 ? styles.funnelStepActive : ""}`}>1</div>
        <div className={`${styles.funnelStepLine} ${step >= 2 ? styles.funnelStepLineFilled : ""}`} />
        <div className={`${styles.funnelStepDot} ${step >= 2 ? styles.funnelStepActive : ""}`}>2</div>
      </div>

      {selectedServices.length > 0 && (
        <div className={styles.funnelTagsRow}>
          {selectedServices.map(s => (
            <span key={s} className={styles.funnelServiceTag}>{s}</span>
          ))}
        </div>
      )}

      {step === 1 ? (
        <form className={styles.funnelBody} autoComplete="on" onSubmit={e => { e.preventDefault(); handleNext(); }}>
          <h3 className={styles.funnelStepTitle}>Your information</h3>
          <p className={styles.funnelStepSub}>Tell us who you are so we can reach out.</p>
          <div className={styles.funnelFields}>
            <input
              className={styles.funnelInput}
              placeholder="Full name *"
              name="name"
              id="lead-name"
              autoComplete="name"
              inputMode="text"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
            />
            <input
              className={styles.funnelInput}
              placeholder="Email address *"
              type="email"
              name="email"
              id="lead-email"
              autoComplete="email"
              inputMode="email"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
            />
            <input
              className={styles.funnelInput}
              placeholder="Phone number *"
              type="tel"
              name="tel"
              id="lead-phone"
              autoComplete="tel"
              inputMode="tel"
              value={form.phone}
              onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
            />
          </div>
          {error && <p className={styles.funnelError}>{error}</p>}
          <button type="submit" className={styles.funnelBtn}>
            Next →
          </button>
        </form>
      ) : (
        <div className={styles.funnelBody}>
          <h3 className={styles.funnelStepTitle}>Tell us your situation</h3>
          <p className={styles.funnelStepSub}>What do you have in mind? Tell us everything.</p>
          <div className={styles.funnelFields}>
            <textarea
              className={styles.funnelTextarea}
              placeholder="What do you need? Describe your business, your goals, your current situation..."
              rows={5}
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            />
            <input
              className={styles.funnelInput}
              placeholder="Approximate budget (optional)"
              value={form.budget}
              onChange={e => setForm(f => ({ ...f, budget: e.target.value }))}
            />
            <select
              className={styles.funnelSelect}
              value={form.timeframe}
              onChange={e => setForm(f => ({ ...f, timeframe: e.target.value }))}
            >
              <option value="">How soon do you need it? (optional)</option>
              <option value="ASAP">As soon as possible</option>
              <option value="1_MONTH">Within 1 month</option>
              <option value="3_MONTHS">Within 1–3 months</option>
              <option value="6_MONTHS">Within 3–6 months</option>
              <option value="FLEXIBLE">I'm flexible</option>
            </select>
          </div>
          {error && <p className={styles.funnelError}>{error}</p>}
          <div className={styles.funnelBtnRow}>
            <button className={styles.funnelBtnBack} onClick={() => setStep(1)}>← Back</button>
            <button className={styles.funnelBtn} onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Sending..." : "Send message →"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── helpers ────────────────────────────────────── */
function getVideoThumb(item: PortfolioItem): { kind: "mp4"; src: string } | { kind: "yt"; thumb: string; embed: string } | { kind: "vimeo"; id: string } | null {
  const v = item.videoUrl;
  if (!v) return null;
  const ytMatch = v.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) return { kind: "yt", thumb: `https://img.youtube.com/vi/${ytMatch[1]}/mqdefault.jpg`, embed: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&mute=1&loop=1&playlist=${ytMatch[1]}&controls=0` };
  const vmMatch = v.match(/vimeo\.com\/(\d+)/);
  if (vmMatch) return { kind: "vimeo", id: vmMatch[1] };
  if (v.match(/\.(mp4|webm|ogg)(\?|$)/i)) return { kind: "mp4", src: v };
  return null;
}

/* ── Portfolio Mosaic ───────────────────────────── */
function PortfolioMosaicCard({ item }: { item: PortfolioItem }) {
  const [playing, setPlaying] = useState(false);
  const thumb = getVideoThumb(item);
  const isLinked = item.url && item.url !== "#";
  let hostname = "";
  if (isLinked) { try { hostname = new URL(item.url).hostname; } catch { hostname = item.url; } }

  // needsFixedRatio = true when media has no intrinsic height (iframe/video)
  const needsFixedRatio = thumb?.kind === "mp4" || (thumb?.kind === "yt" && playing);

  const media = (() => {
    if (!thumb && !item.imageUrl) return null;
    if (thumb?.kind === "mp4") {
      return (
        <video
          src={thumb.src}
          autoPlay muted loop playsInline
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      );
    }
    if (thumb?.kind === "yt") {
      return playing ? (
        <iframe src={thumb.embed} style={{ width: "100%", height: "100%", border: "none", display: "block" }} allow="autoplay; fullscreen" title={item.title} />
      ) : (
        <div style={{ position: "relative", cursor: "pointer" }} onClick={e => { e.preventDefault(); setPlaying(true); }}>
          <img src={thumb.thumb} alt={item.title} style={{ width: "100%", height: "auto", display: "block" }} />
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.25)" }}>
            <div style={{ width: 48, height: 48, borderRadius: "50%", background: "rgba(255,255,255,0.92)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>▶</div>
          </div>
        </div>
      );
    }
    // vimeo or image fallback
    if (item.imageUrl) {
      return thumb?.kind === "vimeo" ? (
        <div style={{ position: "relative" }}>
          <img src={item.imageUrl} alt={item.title} style={{ width: "100%", height: "auto", display: "block" }} loading="lazy" />
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.18)" }}>
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(255,255,255,0.88)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>▶</div>
          </div>
        </div>
      ) : (
        <img src={item.imageUrl} alt={item.title} loading="lazy" style={{ width: "100%", height: "auto", display: "block" }} />
      );
    }
    return null;
  })();

  const inner = (
    <>
      {media && (
        <div
          className={styles.workCardImg}
          style={needsFixedRatio ? { aspectRatio: "16/9" } : undefined}
        >{media}</div>
      )}
      <div className={styles.workCardTop}>
        {item.category && <span className={styles.workCategory}>{item.category}</span>}
        {isLinked && <span className={styles.workArrow}>↗</span>}
      </div>
      <h3 className={styles.workTitle}>{item.title}</h3>
      {item.description && <p className={styles.workDesc}>{item.description}</p>}
      {item.tags && (
        <div className={styles.workTags}>
          {item.tags.split(",").map(t => t.trim()).filter(Boolean).map(tag => (
            <span key={tag} className={styles.workTag}>{tag}</span>
          ))}
        </div>
      )}
      {isLinked && <div className={styles.workUrl}>{hostname}</div>}
    </>
  );

  return isLinked ? (
    <a href={item.url} target="_blank" rel="noopener noreferrer" className={`${styles.workCard} ${item.featured ? styles.workCardFeatured : ""}`}>{inner}</a>
  ) : (
    <div className={`${styles.workCard} ${styles.workCardInactive} ${item.featured ? styles.workCardFeatured : ""}`}>{inner}</div>
  );
}

function PortfolioCarousel({ items }: { items: PortfolioItem[] }) {
  const [idx, setIdx] = useState(0);
  const total = items.length;
  const prev = () => setIdx(i => (i - 1 + total) % total);
  const next = () => setIdx(i => (i + 1) % total);

  useEffect(() => {
    if (total <= 1) return;
    const t = setInterval(() => setIdx(i => (i + 1) % total), 5000);
    return () => clearInterval(t);
  }, [total]);

  const item = items[idx];
  const isLinked = item.url && item.url !== "#";
  let hostname = "";
  if (isLinked) { try { hostname = new URL(item.url).hostname; } catch { hostname = item.url; } }

  // Detect video type and build embed URL
  const videoEmbed = (() => {
    const v = item.videoUrl;
    if (!v) return null;
    const ytMatch = v.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&mute=1&loop=1&playlist=${ytMatch[1]}&controls=0&modestbranding=1`;
    const vmMatch = v.match(/vimeo\.com\/(\d+)/);
    if (vmMatch) return `https://player.vimeo.com/video/${vmMatch[1]}?autoplay=1&muted=1&loop=1&background=1`;
    if (v.match(/\.(mp4|webm|ogg)(\?|$)/i) || v.startsWith("/api/storage/objects/")) return v; // direct video
    return null;
  })();
  const isMp4 = videoEmbed && (item.videoUrl?.match(/\.(mp4|webm|ogg)(\?|$)/i) || item.videoUrl?.startsWith("/api/storage/objects/"));

  const inner = (
    <>
      {(videoEmbed || item.imageUrl) && (
        <div
          className={styles.workCardImg}
          style={videoEmbed ? { aspectRatio: "16/9" } : undefined}
        >
          {videoEmbed ? (
            isMp4 ? (
              <video src={videoEmbed} autoPlay muted loop playsInline style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            ) : (
              <iframe
                src={videoEmbed}
                style={{ width: "100%", height: "100%", border: "none", display: "block" }}
                allow="autoplay; fullscreen"
                title={item.title}
              />
            )
          ) : (
            <img src={item.imageUrl!} alt={item.title} loading="lazy" style={{ width: "100%", height: "auto", display: "block" }} />
          )}
        </div>
      )}
      <div className={styles.workCardTop}>
        {item.category && <span className={styles.workCategory}>{item.category}</span>}
        {isLinked && <span className={styles.workArrow}>↗</span>}
      </div>
      <h3 className={styles.workTitle}>{item.title}</h3>
      {item.description && <p className={styles.workDesc}>{item.description}</p>}
      {item.tags && (
        <div className={styles.workTags}>
          {item.tags.split(",").map(t => t.trim()).filter(Boolean).map(tag => (
            <span key={tag} className={styles.workTag}>{tag}</span>
          ))}
        </div>
      )}
      {isLinked && <div className={styles.workUrl}>{hostname}</div>}
    </>
  );

  return (
    <div className={styles.carouselWrap}>
      {/* Card */}
      <div className={styles.carouselStage}>
        {total > 1 && (
          <button className={`${styles.carouselArrow} ${styles.carouselArrowLeft}`} onClick={prev} aria-label="Previous">‹</button>
        )}
        <div className={styles.carouselCard}>
          {isLinked ? (
            <a href={item.url} target="_blank" rel="noopener noreferrer"
              className={`${styles.workCard} ${item.featured ? styles.workCardFeatured : ""}`}>
              {inner}
            </a>
          ) : (
            <div className={`${styles.workCard} ${styles.workCardInactive} ${item.featured ? styles.workCardFeatured : ""}`}>
              {inner}
            </div>
          )}
        </div>
        {total > 1 && (
          <button className={`${styles.carouselArrow} ${styles.carouselArrowRight}`} onClick={next} aria-label="Next">›</button>
        )}
      </div>

      {/* Dots */}
      {total > 1 && (
        <div className={styles.carouselDots}>
          {items.map((_, i) => (
            <button
              key={i}
              className={`${styles.carouselDot} ${i === idx ? styles.carouselDotActive : ""}`}
              onClick={() => setIdx(i)}
              aria-label={`Go to project ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function Home() {
  const container = useRef<HTMLDivElement>(null);
  const maskAdvRef = useRef<HTMLSpanElement>(null);
  const solidAdvRef = useRef<HTMLSpanElement>(null);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const toggleService = (s: string) =>
    setSelectedServices(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);
  const scrollToFunnel = () => {
    trackEvent("cta_click", { label: "Request a Project", location: "hero" });
    document.getElementById("funnel")?.scrollIntoView({ behavior: "smooth" });
  };
  const [menuOpen, setMenuOpen] = useState(false);
  const [portfolioItems, setPortfolioItems] = useState<PortfolioItem[]>([]);
  const portfolioSectionRef = useRef<HTMLElement>(null);
  const [shouldLoadPortfolio, setShouldLoadPortfolio] = useState(false);
  const [portfolioLoading, setPortfolioLoading] = useState(false);
  const [metaDisc, setMetaDisc] = useState(false);
  const [metaAdsRows, setMetaAdsRows] = useState<MetaAdsResult[]>([]);
  const [metaAdsLoading, setMetaAdsLoading] = useState(true);
  const [hoveredMarketingService, setHoveredMarketingService] = useState<MarketingServiceKey | null>(null);
  const [hoveredMarketingIcon, setHoveredMarketingIcon] = useState<string | null>(null);

  useEffect(() => {
    const section = portfolioSectionRef.current;
    if (!section || shouldLoadPortfolio) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          setShouldLoadPortfolio(true);
          observer.disconnect();
        }
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [shouldLoadPortfolio]);

  useEffect(() => {
    if (!shouldLoadPortfolio) return;
    setPortfolioLoading(true);
    fetch("/api/portfolio")
      .then(r => r.json())
      .then(d => setPortfolioItems(d.items || []))
      .catch(() => {})
      .finally(() => setPortfolioLoading(false));
  }, [shouldLoadPortfolio]);

  useEffect(() => {
    fetch("/api/portfolio/meta-ads-results")
      .then(r => r.json())
      .then(d => { setMetaAdsRows(d.rows || []); setMetaAdsLoading(false); })
      .catch(() => setMetaAdsLoading(false));
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  useEffect(() => {
    const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const words = CYCLE_WORDS;
    let wordIdx = 0;
    let active = true;

    const setDisplay = (text: string) => {
      if (maskAdvRef.current) maskAdvRef.current.textContent = text;
      if (solidAdvRef.current) solidAdvRef.current.textContent = text;
    };

    const rand = () => CHARS[Math.floor(Math.random() * CHARS.length)];

    const scrambleTo = (target: string, onDone: () => void) => {
      const len = target.length;
      const chars = Array.from({ length: len }, rand);
      const resolved = new Array(len).fill(false);
      const intervals: ReturnType<typeof setInterval>[] = [];
      const timeouts: ReturnType<typeof setTimeout>[] = [];
      let resolvedCount = 0;

      setDisplay(chars.join(""));

      for (let i = 0; i < len; i++) {
        const iv = setInterval(() => {
          if (!resolved[i]) {
            chars[i] = rand();
            setDisplay(chars.join(""));
          }
        }, 45);
        intervals.push(iv);

        const t = setTimeout(() => {
          if (!active) return;
          clearInterval(intervals[i]);
          resolved[i] = true;
          chars[i] = target[i];
          setDisplay(chars.join(""));
          resolvedCount++;
          if (resolvedCount === len) onDone();
        }, 200 + i * 110);
        timeouts.push(t);
      }

      return () => {
        intervals.forEach(clearInterval);
        timeouts.forEach(clearTimeout);
      };
    };

    let cleanup: (() => void) | null = null;
    let holdTimeout: ReturnType<typeof setTimeout> | null = null;

    const cycleNext = () => {
      if (!active) return;
      const target = words[wordIdx];
      wordIdx = (wordIdx + 1) % words.length;
      cleanup = scrambleTo(target, () => {
        if (!active) return;
        holdTimeout = setTimeout(cycleNext, 2600);
      });
    };

    const startTimeout = setTimeout(cycleNext, 600);

    return () => {
      active = false;
      cleanup?.();
      if (holdTimeout) clearTimeout(holdTimeout);
      clearTimeout(startTimeout);
    };
  }, []);

  useGSAP(() => {
    const maskSpans = gsap.utils.toArray(`.${styles.maskLayer} .heroTitle span`);
    const solidSpans = gsap.utils.toArray(`.${styles.solidLayer} .heroTitle span`);

    maskSpans.forEach((span: any, i) => {
      gsap.from([span, solidSpans[i] as any], {
        y: 100,
        opacity: 0,
        duration: 1,
        delay: 0.2 + i * 0.1,
        ease: "power4.out",
      });
    });

    const bentoCards = gsap.utils.toArray(".bentoCard");
    bentoCards.forEach((card: any, i) => {
      gsap.fromTo(
        card,
        { opacity: 0, x: i % 2 === 0 ? -300 : 300, y: 50 },
        {
          scrollTrigger: {
            trigger: card,
            start: "top 90%",
            end: "top 50%",
            scrub: 1,
          },
          opacity: 1,
          x: 0,
          y: 0,
        }
      );
    });
  }, { scope: container });

  const handleServiceClick = (service: string) => {
    toggleService(service);
    trackEvent("service_select", { service });
    const funnel = document.getElementById("funnel");
    if (funnel) funnel.scrollIntoView({ behavior: "smooth" });
  };

  const hoveredIconData = hoveredMarketingIcon
    ? MARKETING_REFERENCE_ICONS.find(icon => icon.name === hoveredMarketingIcon) ?? null
    : null;

  return (
    <main className={styles.container} ref={container}>
      <Seo
        title="Meta Ads & Web Design for SWFL | Specialist Crew"
        description="Digital marketing for SWFL businesses in Fort Myers and Cape Coral: Meta Ads, web design, CRM setup, and AI automation for organized lead generation."
        path="/"
      />
      {/* Full-screen menu overlay */}
      <div className={`${styles.menuOverlay} ${menuOpen ? styles.menuOverlayOpen : ""}`}>
        <button className={styles.menuClose} onClick={() => setMenuOpen(false)}>✕ Close</button>
        <nav className={styles.menuNav}>
          {MENU_LINKS.map(link => (
            link.href.startsWith("/") || link.href.startsWith("mailto") ? (
              <a
                key={link.label}
                href={link.href}
                className={styles.menuNavLink}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </a>
            ) : (
              <a
                key={link.label}
                href={link.href}
                className={styles.menuNavLink}
                onClick={(e) => {
                  e.preventDefault();
                  setMenuOpen(false);
                  setTimeout(() => {
                    const el = document.querySelector(link.href);
                    el?.scrollIntoView({ behavior: "smooth" });
                  }, 300);
                }}
              >
                {link.label}
              </a>
            )
          ))}
        </nav>
        <div className={styles.menuFooter}>
          <div className={styles.menuFooterAuth}>
            <Link href="/sign-in" className={styles.menuAuthLink} onClick={() => setMenuOpen(false)}>Sign in</Link>
            <span className={styles.menuAuthDivider}>/</span>
            <Link href="/sign-up" className={styles.menuAuthLink} onClick={() => setMenuOpen(false)}>Sign up</Link>
          </div>
          <div className={styles.menuFooterSocials}>
            <a href="mailto:main@myspecialistcrew.com" className={styles.menuSocialLink} title="Email">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="2,4 12,13 22,4"/></svg>
              <span>main@myspecialistcrew.com</span>
            </a>
            <a href="https://www.instagram.com/elian_madrz/" target="_blank" rel="noopener noreferrer" className={styles.menuSocialLink} title="Instagram">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
              <span>@elian_madrz</span>
            </a>
            <a href="https://wa.me/12397105099" target="_blank" rel="noopener noreferrer" className={styles.menuSocialLink} title="WhatsApp">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.464 3.488"/></svg>
              <span>+1 (239) 710-5099</span>
            </a>
          </div>
          <div className={styles.menuFooterCopy}>© 2026 Specialist Crew. All rights reserved.</div>
        </div>
      </div>

      <header className={styles.header}>
        <button className={styles.brandLogo} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Volver al inicio" style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}>
          <img src="/brand/logo-horizontal.png" alt="Specialist Crew" style={{ height: 34, width: "auto", display: "block" }} />
        </button>
        <div className={styles.headerActions}>
          <div className={styles.authSplitBtn}>
            <Link href="/sign-in" className={`${styles.authHalf} ${styles.authSignIn}`}>Sign in</Link>
            <span className={styles.authSlash}>/</span>
            <Link href="/sign-up" className={`${styles.authHalf} ${styles.authSignUp}`}>Sign up</Link>
          </div>
          <button className={styles.actionBtn} onClick={scrollToFunnel}>Contact</button>
          <button className={styles.menuBtn} onClick={() => setMenuOpen(true)}>Menu</button>
        </div>
      </header>

      <ServiceTicker onServiceClick={handleServiceClick} />

      <section className={`${styles.hero} hero`}>
        <div className={styles.videoMaskWrapper}>
          <video
            className={styles.heroBgVideo}
            src="/smoke-video.mp4"
            autoPlay
            loop
            muted
            playsInline
          />

          <div className={styles.maskLayer}>
            <div className={styles.logoWrapper}>
              <div aria-hidden="true" style={{ margin: "0 0 14px", fontSize: "clamp(0.78rem, 1.6vw, 0.95rem)", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", lineHeight: 1.3, visibility: "hidden" }}>
                Digital Marketing Agency for SWFL
              </div>
              <div aria-hidden="true" className={`${styles.massiveTitle} heroTitle`}>
                <span>Specialist Crew</span>
                <span className={styles.whiteText}>Marketing systems</span>
                <span ref={maskAdvRef}>that generate growth</span>
              </div>
              <div className={styles.heroCtaRow} aria-hidden="true">
                <span className={styles.heroCta} style={{ background: "#fff", color: "#fff" }}>
                  Request a Project →
                </span>
                <span className={styles.heroCtaSecondary} style={{ background: "#fff", color: "#fff", borderColor: "#fff" }}>
                  Pricing
                </span>
              </div>
            </div>
          </div>

          <ParticleCanvas style={{ zIndex: 2 }} />

          <div className={styles.solidLayer}>
            <div className={styles.logoWrapper}>
              <h1 data-testid="text-home-h1" style={{ margin: "0 0 14px", fontSize: "clamp(0.78rem, 1.6vw, 0.95rem)", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: "#f84125", lineHeight: 1.3 }}>
                Digital Marketing Agency for SWFL
              </h1>
              <div aria-hidden="true" className={`${styles.massiveTitle} heroTitle`}>
                <span className={styles.transparentText}>Specialist Crew</span>
                <span className={styles.accent}>Marketing systems</span>
                <span ref={solidAdvRef} className={styles.transparentText}>that generate growth</span>
              </div>
              <div className={styles.heroCtaRow}>
                <button className={styles.heroCta} onClick={scrollToFunnel}>
                  Request a Project →
                </button>
                <Link
                  href="/pricing"
                  className={styles.heroCtaSecondary}
                  onClick={() => trackEvent("cta_click", { label: "Pricing", location: "hero" })}
                >
                  Pricing
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.portfolioSection}>
        <h2 className={styles.sectionTitleCenter}>Marketing Services</h2>
        <p className={styles.sectionSubtitle}>Everything you need to get found, get clicked, and get chosen.</p>

        <div className={styles.marketingGrid}>
          {MARKETING_SERVICES.map((service) => (
            <div
              key={service.title}
              className={`${styles.marketingCard} ${hoveredIconData?.primaryService === service.key ? styles.marketingCardHighlighted : ""} ${hoveredIconData && hoveredIconData.services.includes(service.key) && hoveredIconData.primaryService !== service.key ? styles.marketingCardSecondary : ""}`}
              onClick={() => handleServiceClick(service.title)}
              onMouseEnter={() => setHoveredMarketingService(service.key)}
              onMouseLeave={() => setHoveredMarketingService(null)}
              onFocus={() => setHoveredMarketingService(service.key)}
              onBlur={() => setHoveredMarketingService(null)}
              role="button"
              tabIndex={0}
              style={{ cursor: "pointer" }}
            >
              <h3 className={styles.marketingCardTitle}>{service.title}</h3>
              <p className={styles.marketingCardDesc}>{service.desc}</p>
              <span className={styles.marketingCardCta}>Get started →</span>
            </div>
          ))}
        </div>

        <p style={{ textAlign: "center", margin: "18px 0 0", fontSize: "0.92rem" }}>
          <Link href="/web-design-fort-myers" style={{ color: "#f84125", fontWeight: 600 }} data-testid="link-home-web-design">
            See our web design work in Fort Myers →
          </Link>
        </p>

        <div className={styles.marketingReference} aria-label="Platforms related to our marketing services">
          <p className={styles.marketingReferenceLabel}>Platforms we work with</p>
          <div className={styles.marketingIconRow}>
            {MARKETING_REFERENCE_ICONS.map(({ name, Icon, color, services }) => {
              const isHighlighted = hoveredMarketingService !== null && services.includes(hoveredMarketingService);
              const isDimmed = hoveredMarketingService !== null && !isHighlighted;
              return (
                <button
                  type="button"
                  key={name}
                  className={`${styles.marketingIconCard} ${isHighlighted ? styles.marketingIconCardHighlighted : ""} ${isDimmed ? styles.marketingIconCardDimmed : ""}`}
                  title={name}
                  aria-label={`Platform: ${name}`}
                  onMouseEnter={() => setHoveredMarketingIcon(name)}
                  onMouseLeave={() => setHoveredMarketingIcon(null)}
                  onFocus={() => setHoveredMarketingIcon(name)}
                  onBlur={() => setHoveredMarketingIcon(null)}
                >
                  <Icon aria-hidden="true" size={25} color={color} />
                  <span>{name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.marketingStartWrap}>
          <button className={styles.marketingStartBtn} onClick={scrollToFunnel}>
            Start here →
          </button>
        </div>
      </section>

      <section id="services" className={`${styles.servicesSection} servicesSection`}>
        <div className={`${styles.servicesText} servicesText`}>
          Bringing ideas<br />to reality.
        </div>

        <div className={styles.bentoGrid}>
          <div className={`${styles.bentoCard} ${styles.c1} bentoCard`}>
            <div className={styles.bentoTitle}>Next.js Architecture</div>
            <div className={styles.bentoDesc}>Server-side rendering for lightning-fast load times and unmatched SEO performance. We build on the modern web stack.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c2} bentoCard`}>
            <div className={styles.bentoTitle}>Local SEO Dominance</div>
            <div className={styles.bentoDesc}>Dominate local search results. We optimize your digital presence to capture high-intent customers right in your area.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c3} bentoCard`}>
            <div className={styles.bentoTitle}>Bulletproof Security</div>
            <div className={styles.bentoDesc}>Enterprise-grade protection. Rate limiting, DDoS mitigation, and robust authentication built-in.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c4} bentoCard`}>
            <div className={styles.bentoTitle}>API Integrations</div>
            <div className={styles.bentoDesc}>Seamlessly connect with CRMs, payment gateways (Stripe), and any third-party API your business relies on.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c5} bentoCard`}>
            <div className={styles.bentoTitle}>Conversion Rate Optimization</div>
            <div className={styles.bentoDesc}>Data-driven UI/UX decisions designed exclusively to turn visitors into paying clients through psychological triggers.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c6} bentoCard`}>
            <div className={styles.bentoTitle}>Brand Identity</div>
            <div className={styles.bentoDesc}>Cohesive visual systems that command attention — from logo to landing page, every element is intentional.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c7} bentoCard`}>
            <div className={styles.bentoTitle}>Interaction Design</div>
            <div className={styles.bentoDesc}>Fluid GSAP micro-animations and scroll transitions that make your digital presence feel alive and premium.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c8} bentoCard`}>
            <div className={styles.bentoTitle}>Scalable Database</div>
            <div className={styles.bentoDesc}>Relational databases with Drizzle ORM ready to handle massive traffic spikes without breaking a sweat.</div>
          </div>
          {/* Ads Manager full-width banner */}
          <div className={`${styles.bentoCard} ${styles.c9} bentoCard`}>
            <div className={styles.adsBannerInner}>
              <div className={styles.adsBannerLeft}>
                <div className={styles.adsBannerEyebrow}>Meta Ads · B2B</div>
                <div className={styles.bentoTitle}>We Run Your Ads. In Your Account.</div>
                <div className={styles.bentoDesc}>
                  We manage Meta ad campaigns directly inside your Business account — building custom strategies designed to reach your ideal client. Facebook and Instagram campaigns for Fort Myers, Cape Coral, and beyond, connected to your CRM so every lead gets followed up.
                </div>
                <Link href="/meta-ads-fort-myers" className={styles.faqBannerBtn} style={{ marginTop: 16, display: "inline-flex" }} data-testid="link-home-meta-ads">
                  Meta Ads in Fort Myers →
                </Link>
              </div>
              <div className={styles.adsBannerRight}>
                <div className={styles.adsStat}><span className={styles.adsStatNum}>~3×</span><span className={styles.adsStatLabel}>Approx. ROAS achieved</span></div>
                <div className={styles.adsStat}><span className={styles.adsStatNum}>~40%</span><span className={styles.adsStatLabel}>Lower cost per lead</span></div>
                <div className={styles.adsStat}><span className={styles.adsStatNum}>24/7</span><span className={styles.adsStatLabel}>Live reporting</span></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.storySection}>
        <div className={styles.storyContent}>
          <h2 className={styles.sectionTitle}>The Story</h2>
          <p className={styles.storyText}>
            Forged in an environment where everyday limitations demanded hyper-creative solutions, I learned early on that relentless innovation is the only way to overcome unthinkable challenges. This survival-driven ingenuity is the core of Specialist Crew. I applied this exact mindset to digital engineering, combining raw problem-solving with the deep technical fundamentals I acquired as an Electronics Engineer over the past 5+ years. As a freelancer and entrepreneur, I've architected and launched over 10 proprietary systems across various industries. Today, I don't work alone. I lead an elite unit of 4 highly skilled specialists across different technical fields. Together, we don't just build websites—we engineer ruthless, unfair advantages for our clients.
          </p>
          <img src="/brand/mark.png" alt="Specialist Crew" className={styles.storyLogo} />
        </div>
      </section>

      <section id="funnel" className={styles.funnelSection}>
        <div className={styles.funnelInner}>

          {/* Left column (desktop) / top (mobile): eyebrow + mobile-only title + form */}
          <div className={styles.funnelLeft}>
            <span className={styles.funnelEyebrow}>Start here</span>
            <h2 className={styles.funnelTitleMobile}>
              Let's engineer your<br />
              <span className={styles.funnelTitleAccent}>unfair advantage.</span>
            </h2>
            <p className={styles.funnelDescMobile}>
              Fill out the form and we'll reach out to understand exactly how we can help your business grow — whether it's web, AI, ads, or all of the above.
            </p>
            <LeadFunnel selectedServices={selectedServices} />
          </div>

          {/* Right column (desktop) / bottom (mobile): mosaic */}
          <div className={styles.funnelRight}>
            <p className={styles.funnelMosaicLabel}>
              Select the services you're interested in — pick as many as you want
            </p>
            <div className={styles.funnelMosaic}>
              {FUNNEL_CATEGORIES.map(cat => (
                <div key={cat.label} className={styles.funnelCat}>
                  <span className={styles.funnelCatLabel}>{cat.label}</span>
                  {cat.services.map(s => (
                    <button
                      key={s}
                      className={`${styles.funnelTile} ${selectedServices.includes(s) ? styles.funnelTileActive : ""}`}
                      onClick={() => toggleService(s)}
                    >
                      {selectedServices.includes(s) && <span className={styles.funnelTileCheck}>✓</span>}
                      {s}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>

        </div>
      </section>

      <section id="work" ref={portfolioSectionRef} className={styles.portfolioWorkSection}>
        <div className={styles.portfolioWorkInner}>
          <span className={styles.funnelEyebrow}>Our Work</span>
          <h2 className={styles.sectionTitle}>Projects we've shipped.</h2>
          {!shouldLoadPortfolio || portfolioLoading ? (
            <div className={styles.workEmpty}>
              <p>Loading selected work…</p>
            </div>
          ) : portfolioItems.length === 0 ? (
            <div className={styles.workEmpty}>
              <p>Portfolio coming soon. We're building something great.</p>
            </div>
          ) : (
            <PortfolioCarousel items={portfolioItems} />
          )}
        </div>
      </section>

      {/* ── Meta Ads Results ──────────────────────────────────────── */}
      <section style={{ background: "#ffffff", padding: "80px 0", borderTop: "1px solid #e5e7eb" }}>
        <style>{`
          @keyframes scFadeUp { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:translateY(0) } }
          .sc-meta-row:hover { background: #fafafa !important; }
          .sc-meta-table { width: 100%; border-collapse: collapse; }
          .sc-meta-table thead tr { background: #ffffff !important; }
          .sc-meta-table thead th {
            padding: 12px 16px; text-align: left; font-size: 0.65rem; font-weight: 700;
            color: #6b7280; text-transform: uppercase; letter-spacing: 0.1em;
            white-space: nowrap; border-bottom: 1.5px solid #111; background: #ffffff;
          }
          .sc-meta-table tbody td { background: transparent; padding: 12px 16px; }
          /* Hide secondary columns on mobile — keep Industry, CTR, Key Result, Ad Spend */
          @media (max-width: 640px) {
            .sc-meta-col-reach,
            .sc-meta-col-imp,
            .sc-meta-col-clicks { display: none; }
            .sc-meta-table thead th { padding: 10px 12px; font-size: 0.6rem; }
            .sc-meta-table tbody td { padding: 11px 12px; }
          }
        `}</style>
        <div style={{ maxWidth: 1160, margin: "0 auto", padding: "0 28px" }}>

          {/* Section header */}
          <div style={{ marginBottom: 36, display: "flex", alignItems: "flex-end", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
            <div>
              <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#f84125", letterSpacing: "0.14em", textTransform: "uppercase" }}>Meta Ads · Real Results</span>
              <h2 style={{ margin: "10px 0 8px", fontSize: "clamp(1.7rem, 3vw, 2.4rem)", fontWeight: 800, color: "#111", lineHeight: 1.15 }}>
                Numbers that speak for themselves.
              </h2>
              <p style={{ color: "#6b7280", fontSize: "0.9rem", maxWidth: 480, margin: 0 }}>
                Real campaign results across multiple industries. Client identities are protected to respect their privacy.
              </p>
            </div>
          </div>

          {/* Disclaimer button — outside & above the table */}
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8, position: "relative" }}>
            <button
              onClick={() => setMetaDisc(v => !v)}
              style={{ display: "flex", alignItems: "center", gap: 5, background: "none", border: "1px solid #d1d5db", borderRadius: 20, padding: "4px 12px", cursor: "pointer", fontSize: "0.72rem", color: "#6b7280", transition: "border-color 0.15s, color 0.15s" }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "#f84125"; (e.currentTarget as HTMLButtonElement).style.color = "#f84125"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "#d1d5db"; (e.currentTarget as HTMLButtonElement).style.color = "#6b7280"; }}
            >
              <span style={{ width: 15, height: 15, borderRadius: "50%", border: "1.5px solid currentColor", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: "0.65rem", fontWeight: 700, lineHeight: 1 }}>?</span>
              Disclaimer
            </button>
            {metaDisc && (
              <div style={{
                position: "absolute", top: "calc(100% + 8px)", right: 0, zIndex: 30, width: 340,
                background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12,
                padding: "14px 16px", fontSize: "0.78rem", color: "#4b5563", lineHeight: 1.7,
                boxShadow: "0 8px 32px rgba(0,0,0,0.12)", animation: "scFadeUp 0.15s ease",
              }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, color: "#111", fontSize: "0.82rem" }}>Results Disclaimer</span>
                  <button onClick={() => setMetaDisc(false)} style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "1.1rem", lineHeight: 1, padding: 0 }}>×</button>
                </div>
                These results were obtained with specific companies operating under their own individual market conditions. They are <strong style={{ color: "#f84125" }}>not a guarantee</strong> that identical outcomes are replicable with other businesses, but they are a verified showcase of real achievements by our team.
              </div>
            )}
          </div>

          {/* Table card */}
          <div style={{ border: "1.5px solid #111", borderRadius: 14, overflow: "hidden", background: "#fff", boxShadow: "0 2px 16px rgba(0,0,0,0.06)" }}>
            <div style={{ overflowX: "auto" }}>
              <table className="sc-meta-table">
                <thead>
                  <tr>
                    <th>Industry</th>
                    <th className="sc-meta-col-reach">Reach</th>
                    <th className="sc-meta-col-imp">Impressions</th>
                    <th className="sc-meta-col-clicks">Clicks</th>
                    <th>CTR</th>
                    <th>Key Result</th>
                    <th>Ad Spend</th>
                  </tr>
                </thead>
                <tbody>
                  {metaAdsLoading ? (
                    <tr>
                      <td colSpan={7} style={{ fontSize: "0.85rem", color: "#9ca3af", textAlign: "center", borderTop: "1px solid #111" }}>
                        Loading results…
                      </td>
                    </tr>
                  ) : metaAdsRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", borderTop: "1px solid #111" }}>
                        <div style={{ fontSize: "0.9rem", color: "#374151", marginBottom: 6 }}>Results coming soon.</div>
                        <div style={{ fontSize: "0.78rem", color: "#9ca3af" }}>We're compiling verified campaign data — check back shortly.</div>
                      </td>
                    </tr>
                  ) : (
                    metaAdsRows.map((row, i) => (
                      <tr key={row.id} className="sc-meta-row"
                        style={{ borderTop: "1px solid #111", transition: "background 0.12s" }}>
                        {/* Industry */}
                        <td style={{ fontSize: "0.85rem", color: "#111", fontWeight: 700 }}>{row.sector}</td>
                        {/* Reach — hidden on mobile */}
                        <td className="sc-meta-col-reach" style={{ fontSize: "0.85rem", color: "#374151", fontWeight: 500, whiteSpace: "nowrap" }}>{row.reach || "—"}</td>
                        {/* Impressions — hidden on mobile */}
                        <td className="sc-meta-col-imp" style={{ fontSize: "0.85rem", color: "#374151", whiteSpace: "nowrap" }}>{row.impressions || "—"}</td>
                        {/* Clicks — hidden on mobile */}
                        <td className="sc-meta-col-clicks" style={{ fontSize: "0.85rem", color: "#374151", whiteSpace: "nowrap" }}>{row.clicks || "—"}</td>
                        {/* CTR — orange badge */}
                        <td style={{ whiteSpace: "nowrap" }}>
                          <span style={{ fontSize: "0.79rem", fontWeight: 800, color: "#fff", background: "#f84125", borderRadius: 6, padding: "4px 10px", whiteSpace: "nowrap", letterSpacing: "0.02em" }}>{row.ctr || "—"}</span>
                        </td>
                        {/* Key Result — orange bold */}
                        <td style={{ fontSize: "0.88rem", color: "#f84125", fontWeight: 800 }}>{row.conversions || "—"}</td>
                        {/* Ad Spend */}
                        <td style={{ fontSize: "0.85rem", color: "#6b7280", fontWeight: 500, whiteSpace: "nowrap" }}>{row.spend || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div style={{ padding: "9px 18px", fontSize: "0.69rem", color: "#9ca3af", display: "flex", alignItems: "center", gap: 6, borderTop: "1px solid #111", background: "#fafafa" }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              Verified results · Identities protected · 30-day campaign window per row
            </div>
          </div>
        </div>
      </section>

      <section className={styles.chatSection}>
        <h2 className={styles.chatTitle}>Explore Your Idea</h2>
        <p className={styles.chatSubtitle}>Chat with our AI consultant to build your perfect quote.</p>
        <Chatbot />
        <div className={styles.faqBanner}>
          <div className={styles.faqBannerText}>
            <span className={styles.faqBannerTitle}>Questions about Meta Ads, funnels, or web design?</span>
            <span className={styles.faqBannerSub}>We answer the most common ones. If yours isn't there, we'll answer it directly.</span>
          </div>
          <a href="/faq" className={styles.faqBannerBtn}>View FAQ →</a>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerContent}>
          <button
            className={styles.footerLogoBtn}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Volver al inicio"
          >
            <img src="/brand/logo-horizontal.png" alt="Specialist Crew" className={styles.footerLogo} />
          </button>

          <div className={styles.footerLinksWrapper}>
            <div className={styles.footerContact}>
              {/* Email */}
              <a href="mailto:main@myspecialistcrew.com" className={styles.footerContactItem} title="Email">
                <span className={styles.footerIconBtn}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2"/>
                    <polyline points="2,4 12,13 22,4"/>
                  </svg>
                </span>
                <span className={styles.footerContactLabel}>main@myspecialistcrew.com</span>
              </a>

              {/* WhatsApp */}
              <a href="https://wa.me/12397105099" target="_blank" rel="noopener noreferrer" className={styles.footerContactItem} title="WhatsApp">
                <span className={styles.footerIconBtn} style={{ background: "#25D366" }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.464 3.488"/>
                  </svg>
                </span>
                <span className={styles.footerContactLabel}>+1 (239) 710-5099</span>
              </a>

              {/* Instagram */}
              <a href="https://www.instagram.com/elian_madrz/" target="_blank" rel="noopener noreferrer" className={styles.footerContactItem} title="Instagram">
                <span className={styles.footerIconBtn} style={{ background: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%,#d6249f 60%,#285AEB 90%)" }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="2" width="20" height="20" rx="5"/>
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                  </svg>
                </span>
                <span className={styles.footerContactLabel}>@elian_madrz</span>
              </a>
            </div>

            <div className={styles.footerGrid}>
              <div className={styles.footerCol}>
                <h4>Socials</h4>
                <a href="https://www.instagram.com/elian_madrz/" target="_blank" rel="noopener noreferrer">Instagram</a>
                <a href="https://github.com/elianmh/" target="_blank" rel="noopener noreferrer">GitHub</a>
              </div>
              <div className={styles.footerCol}>
                <h4>Menu</h4>
                <Link href="/portal">Client Portal</Link>
                <a href="#services">Services</a>
                <a href="#story">Our Story</a>
                <a href="#funnel">Get Started</a>
                <Link href="/meta-ads-fort-myers">Meta Ads Fort Myers</Link>
                <Link href="/web-design-fort-myers">Web Design Fort Myers</Link>
                <Link href="/auto-dealer-marketing">Auto Dealer Marketing</Link>
                <Link href="/contractor-marketing-fort-myers">Contractor Marketing</Link>
                <Link href="/faq">FAQ</Link>
                <Link href="/pricing">Pricing</Link>
                <Link href="/contact">Contact</Link>
                <Link href="/agencia-de-marketing-fort-myers" hrefLang="es" lang="es" data-testid="link-footer-espanol">Español</Link>
              </div>
              <div className={styles.footerCol}>
                <h4>Legal</h4>
                <Link href="/terms">Terms & Conditions</Link>
                <Link href="/privacy">Privacy</Link>
                <Link href="/about">About</Link>
                <Link href="/terms#privacy">Privacy Policy</Link>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <div>&copy; 2026 Specialist Crew. All rights reserved.</div>
          <div>Scroll to explore</div>
        </div>
      </footer>
    </main>
  );
}
