import { useState } from "react";
import { Link } from "wouter";
import { trackEvent } from "../hooks/useTrack";
import Seo from "../components/Seo";
import styles from "../styles/page.module.css";
import contactStyles from "../styles/contact.module.css";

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
        body: JSON.stringify({
          ...form, notes, service, source: "FORM",
          opportunityName: service ? `${form.name.trim()} – ${service}` : form.name.trim(),
        }),
      });
      if (!res.ok) throw new Error();
      setSubmitted(true);
      trackEvent("form_submit", { form: "contact", services: selectedServices }, form.email, form.name);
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
          <button type="submit" className={styles.funnelBtn}>Next →</button>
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

export default function Contact() {
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const toggleService = (s: string) =>
    setSelectedServices(prev => prev.includes(s) ? prev.filter(x => x !== s) : [...prev, s]);

  return (
    <div className={contactStyles.page}>
      <Seo
        title="Contact Specialist Crew | Build Your Growth System"
        description="Tell Specialist Crew what you need: Meta Ads, a high-converting website, SEO, CRM, or AI automation. Start with a practical growth plan."
        path="/contact"
      />
      {/* Header */}
      <header className={contactStyles.header}>
        <Link href="/">
          <img src="/brand/logo-horizontal.png" alt="Specialist Crew" className={contactStyles.logo} />
        </Link>
        <Link href="/" className={contactStyles.backLink}>← Back to home</Link>
      </header>

      {/* Main content */}
      <main className={contactStyles.main}>
        <div className={contactStyles.inner}>

          {/* Left: heading + form */}
          <div className={contactStyles.left}>
            <span className={styles.funnelEyebrow}>Start here</span>
            <h1 className={contactStyles.heading}>
              Meta Ads, Web Design &amp; AI —<br />
              <span className={contactStyles.headingAccent}>Let's build your unfair advantage.</span>
            </h1>
            <p className={contactStyles.sub}>
              Tell us what you need — Meta Ads, a high-converting website, AI automation, or all of the above. We'll reach out with a plan.
            </p>
            <LeadFunnel selectedServices={selectedServices} />
          </div>

          {/* Right: service mosaic */}
          <div className={contactStyles.right}>
            <p className={styles.funnelMosaicLabel}>
              Select the services you're interested in — pick as many as you want
            </p>
            <div className={contactStyles.mosaic}>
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
      </main>

      {/* Footer strip */}
      <footer className={contactStyles.footer}>
        <span>© {new Date().getFullYear()} Specialist Crew LLC</span>
        <a href="mailto:main@myspecialistcrew.com">main@myspecialistcrew.com</a>
        <a href="https://wa.me/12397105099" target="_blank" rel="noopener noreferrer">+1 (239) 710-5099</a>
      </footer>
    </div>
  );
}
