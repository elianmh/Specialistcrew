import { useState, useEffect } from "react";
import { Link } from "wouter";
import { trackEvent } from "../hooks/useTrack";
import Seo from "../components/Seo";
import styles from "../styles/faq.module.css";
import SCLogo from "../components/SCLogo";

// ── Types ────────────────────────────────────────────────────────────────────

type Lang = "en" | "es";
type FaqSection = { category: string; items: { q: string; a: string }[] };
type DbFaqItem  = { id: string; category: string; question: string; answer: string };

// ── Static FAQ content — bilingual fallback ───────────────────────────────────
// Used only when the DB has no items. Add items via Admin → FAQ → "Contenido del FAQ"
// to override this content without a deploy.

const STATIC_FAQ: Record<Lang, FaqSection[]> = {
  en: [
    {
      category: "Meta Ads",
      items: [
        {
          q: "How much money do I need to start with Meta Ads?",
          a: "We recommend a minimum of $300–$500/month in ad spend to see meaningful results. Below that, the algorithm doesn't have enough data to optimize. For e-commerce or local lead generation, $500–$1,000/month is the sweet spot to start scaling.",
        },
        {
          q: "How long does it take for a campaign to work?",
          a: "Meta campaigns go through a learning phase of 7–14 days while the algorithm optimizes. During that time results can be inconsistent. Real improvements typically show up by week 3. For stable, predictable results, plan on at least 60 days.",
        },
        {
          q: "What kind of results can I expect?",
          a: "It depends on your industry, product, and budget. For leads: $5–$30 per qualified lead is common for local services. For e-commerce: a ROAS of 2x–4x is a solid starting point. We don't promise magic numbers — we promise transparency and constant optimization.",
        },
        {
          q: "Can competitors steal my ads or copy my strategy?",
          a: "Competitors can see your ads in the Facebook Ad Library, but not your targeting strategy, audiences, or account structure. We use proprietary audience strategies and rotate creatives frequently to maintain your competitive edge.",
        },
        {
          q: "Do I need a website to run Meta Ads?",
          a: "It depends on your goal. To generate leads directly on Facebook/Instagram you can use native Lead Forms (no website needed). For sales, retargeting, and higher conversion rates you do need an optimized landing page. If you don't have one, we build it for you.",
        },
        {
          q: "What happens to my ad account if we stop working together?",
          a: "Your account is always yours. We work inside accounts you own (your own Business Manager). If you decide to end the service, we hand over full access, full documentation, and a clean handoff. No lock-ins or dependencies.",
        },
      ],
    },
    {
      category: "Funnel & Conversion",
      items: [
        {
          q: "What is a funnel and why do I need one?",
          a: "A funnel is the path your customer takes from seeing an ad to buying or becoming a lead. Without one, you're paying for traffic that doesn't convert. With a well-built funnel, every ad dollar works harder. It includes a landing page, persuasive messaging, and a follow-up sequence.",
        },
        {
          q: "How long does it take to build a complete funnel?",
          a: "A basic funnel (landing page + lead form + email sequence) takes 5–10 business days. A full funnel with multiple steps, upsells, and automations can take 2–4 weeks. We always start with the essentials and scale with real data.",
        },
        {
          q: "How much traffic do I need for the funnel to work?",
          a: "With 100–200 visits you already have initial data to start optimizing. For statistically valid conclusions you need at least 500–1,000 visits to the landing page. That's why the traffic strategy (ads or SEO) goes hand-in-hand with the funnel.",
        },
        {
          q: "What's the difference between a funnel and a regular website?",
          a: "A website is informational and has multiple destinations (menu, blog, contact, etc.). A funnel has ONE single goal: get the visitor to take a specific action. No distractions, persuasive copy, clear CTAs. A well-built funnel converts 3x–10x better than a traditional website.",
        },
      ],
    },
    {
      category: "Website & Design",
      items: [
        {
          q: "How much does a website cost?",
          a: "Our business websites range from $800 for a simple landing page to $3,000–$8,000 for full sites with multiple pages, integrations, and a backend. Price depends on scope, number of pages, features (e-commerce, bookings, memberships, etc.) and level of customization. Book a call and we'll give you an exact quote.",
        },
        {
          q: "How long does it take to build my website?",
          a: "A landing page or 1–3 page site: 5–7 business days. A full 5–10 page site: 2–3 weeks. E-commerce or sites with advanced functionality: 3–6 weeks. The biggest delay is usually waiting on content (photos, copy, logos) from the client.",
        },
        {
          q: "Can you build my site in WordPress?",
          a: "Yes, we work with WordPress, but we also build on more modern stacks (React, Next.js) that are faster, more secure, and easier to scale. For most businesses our custom stack delivers better results than WordPress. We'll walk you through the differences on the initial call.",
        },
        {
          q: "Can I update the website myself after launch?",
          a: "Yes. If we build in WordPress or Webflow you can update content without any technical knowledge. For custom-built sites we also create simple admin panels so you can manage content. We include 30 days of post-launch support and basic training.",
        },
        {
          q: "Do you help with domain and hosting?",
          a: "Yes. We help you buy and configure your domain (we recommend Namecheap or Google Domains). Hosting depends on the stack: WordPress on shared hosting ($5–$30/month), custom sites on Vercel/Netlify (free or very affordable). Everything stays in your accounts — we're never the middleman.",
        },
        {
          q: "Will my website show up on Google?",
          a: "Google indexes all public pages, but ranking at the top requires SEO. All our websites include basic technical SEO (meta tags, sitemap, speed, mobile-first). For competitive organic results you need a content and ongoing SEO strategy — which we also offer.",
        },
      ],
    },
  ],

  es: [
    {
      category: "Meta Ads",
      items: [
        {
          q: "¿Cuánto dinero necesito para empezar con Meta Ads?",
          a: "Recomendamos un mínimo de $300–$500/mes en presupuesto de anuncios para ver resultados significativos. Con menos, los algoritmos no tienen suficientes datos para optimizar. Para e-commerce o generación de leads locales, $500–$1,000/mes es el punto dulce para empezar a escalar.",
        },
        {
          q: "¿Cuánto tiempo tarda en funcionar una campaña?",
          a: "Las campañas de Meta pasan por una fase de aprendizaje de 7–14 días donde el algoritmo está optimizando. Durante ese tiempo los resultados pueden ser inconsistentes. Lo normal es ver mejoras reales a partir de la semana 3. Para resultados estables y predecibles, planifica mínimo 60 días.",
        },
        {
          q: "¿Qué tipo de resultados puedo esperar?",
          a: "Depende de tu industria, producto y presupuesto. Para leads: $5–$30 por lead calificado es común en servicios locales. Para e-commerce: un ROAS de 2x–4x es un buen punto de partida. No prometemos números mágicos — prometemos transparencia y optimización constante.",
        },
        {
          q: "¿Me pueden robar mis anuncios o copiar mi estrategia?",
          a: "La competencia puede ver tus anuncios en la Biblioteca de Anuncios de Facebook, pero no tu estrategia de targeting, audiencias, ni estructura de cuenta. Usamos estrategias propietarias y rotamos creativos frecuentemente para mantener ventaja competitiva.",
        },
        {
          q: "¿Necesito tener una página web para hacer Meta Ads?",
          a: "Depende del objetivo. Para generar leads en Facebook/Instagram puedes usar Lead Forms nativos (sin web). Para ventas, retargeting y mejores conversiones, sí necesitas una landing page optimizada. Si no tienes una, nosotros te la construimos.",
        },
        {
          q: "¿Qué pasa con mi cuenta de anuncios si dejamos de trabajar juntos?",
          a: "Tu cuenta siempre es tuya. Trabajamos en cuentas de tu propiedad (Business Manager propio). Si decides terminar, te entregamos acceso completo, documentación de todo lo construido, y un handoff limpio. Sin bloqueos ni dependencias.",
        },
      ],
    },
    {
      category: "Funnel & Conversión",
      items: [
        {
          q: "¿Qué es un funnel y por qué lo necesito?",
          a: "Un funnel es el camino que recorre tu cliente desde que ve un anuncio hasta que compra o se convierte en lead. Sin funnel, pagas por tráfico que no convierte. Con uno bien construido, cada dólar en ads trabaja más. Incluye landing page, mensajes persuasivos y secuencia de seguimiento.",
        },
        {
          q: "¿Cuánto tarda construir un funnel completo?",
          a: "Un funnel básico (landing + formulario + emails) tarda 5–10 días hábiles. Uno completo con múltiples pasos, upsells y automatizaciones puede tomar 2–4 semanas. Siempre empezamos con lo esencial y escalamos con datos reales.",
        },
        {
          q: "¿Cuántas visitas necesito para que el funnel funcione?",
          a: "Con 100–200 visitas ya tienes datos iniciales para optimizar. Para conclusiones estadísticamente válidas necesitas 500–1,000 visitas a la landing. Por eso la estrategia de tráfico (ads o SEO) va de la mano con el funnel.",
        },
        {
          q: "¿Cuál es la diferencia entre un funnel y una página web normal?",
          a: "Una web es informativa y tiene múltiples destinos (menú, blog, contacto…). Un funnel tiene UN solo objetivo: llevar al visitante a tomar una acción específica. Sin distracciones, copy persuasivo y CTAs claros. Un funnel bien hecho convierte 3x–10x más que una web tradicional.",
        },
      ],
    },
    {
      category: "Página Web & Diseño",
      items: [
        {
          q: "¿Cuánto cuesta una página web?",
          a: "Nuestras webs van desde $800 para una landing simple hasta $3,000–$8,000 para sitios completos con múltiples páginas, integraciones y backend. El precio depende del alcance, número de páginas, funcionalidades (e-commerce, reservas, membresías) y personalización. Agenda una llamada y te damos presupuesto exacto.",
        },
        {
          q: "¿Cuánto tiempo tarda hacer mi página web?",
          a: "Landing o sitio de 1–3 páginas: 5–7 días hábiles. Sitio completo de 5–10 páginas: 2–3 semanas. E-commerce o funcionalidades avanzadas: 3–6 semanas. El mayor factor de retraso suele ser esperar contenido (fotos, textos, logos) del cliente.",
        },
        {
          q: "¿Me pueden hacer la web en WordPress?",
          a: "Sí, trabajamos con WordPress, pero también construimos en stacks modernos (React, Next.js) más rápidos, seguros y escalables. Para la mayoría de negocios, nuestro stack personalizado entrega mejor resultado. Te explicamos las diferencias en la llamada inicial.",
        },
        {
          q: "¿La página web se puede actualizar yo solo después?",
          a: "Sí. En WordPress o Webflow puedes actualizar contenido sin conocimientos técnicos. En webs custom también creamos paneles de administración simples. Incluimos 30 días de soporte post-lanzamiento y capacitación básica.",
        },
        {
          q: "¿Me ayudan con el dominio y el hosting?",
          a: "Sí. Ayudamos a comprar y configurar dominio (recomendamos Namecheap o Google Domains). El hosting depende del stack: WordPress en hosting compartido ($5–$30/mes), sitios custom en Vercel/Netlify (gratuito o muy económico). Todo queda en tus cuentas — nunca somos intermediarios.",
        },
        {
          q: "¿Mi página web va a aparecer en Google?",
          a: "Google indexa todas las páginas públicas, pero aparecer primero requiere SEO. Todas nuestras webs incluyen SEO técnico básico (meta tags, sitemap, velocidad, mobile-first). Para resultados orgánicos competitivos necesitas una estrategia de contenido y SEO ongoing — que también ofrecemos.",
        },
      ],
    },
  ],
};

// ── UI strings — every visible text string keyed by language ─────────────────

const UI: Record<Lang, {
  eyebrow:    string;
  h1:         string;
  sub:        string;
  back:       string;
  askTitle:   string;
  askSub:     string;
  namePh:     string;
  emailPh:    string;
  phonePh:    string;
  questionPh: string;
  submitBtn:  string;
  submitting: string;
  successTitle: string;
  successSub:   string;  // use {name} and {email} as placeholders
  errName:    string;
  errEmail:   string;
  errQuestion: string;
  errGeneric: string;
}> = {
  en: {
    eyebrow:      "Help Center",
    h1:           "Frequently Asked Questions",
    sub:          "Everything you need to know about Meta Ads, funnels, and web design. If your answer isn't here, we'll answer it directly.",
    back:         "← Back to home",
    askTitle:     "Didn't find your answer?",
    askSub:       "Send us your question and we'll get back to you within 24 hours.",
    namePh:       "Your name *",
    emailPh:      "Your email *",
    phonePh:      "Phone (optional)",
    questionPh:   "Write your question here...",
    submitBtn:    "Send question →",
    submitting:   "Sending...",
    successTitle: "Question sent!",
    successSub:   "We received your question, {name}. We'll reply to {email} within 24 hours.",
    errName:      "Your name is required.",
    errEmail:     "Your email is required.",
    errQuestion:  "Please write your question.",
    errGeneric:   "Something went wrong. Please try again.",
  },
  es: {
    eyebrow:      "Centro de ayuda",
    h1:           "Preguntas Frecuentes",
    sub:          "Todo lo que necesitas saber sobre Meta Ads, funnels y páginas web. Si no encuentras tu respuesta, te la respondemos directamente.",
    back:         "← Volver al inicio",
    askTitle:     "¿No encontraste tu respuesta?",
    askSub:       "Envíanos tu pregunta y te respondemos en menos de 24 horas.",
    namePh:       "Tu nombre *",
    emailPh:      "Tu email *",
    phonePh:      "Teléfono (opcional)",
    questionPh:   "Escribe tu pregunta aquí...",
    submitBtn:    "Enviar pregunta →",
    submitting:   "Enviando...",
    successTitle: "¡Pregunta enviada!",
    successSub:   "Recibimos tu pregunta, {name}. Te respondemos a {email} en menos de 24 horas.",
    errName:      "Tu nombre es requerido.",
    errEmail:     "Tu email es requerido.",
    errQuestion:  "Escribe tu pregunta.",
    errGeneric:   "Algo salió mal. Intenta de nuevo.",
  },
};

// ── Accordion item ────────────────────────────────────────────────────────────

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`${styles.faqItem} ${open ? styles.faqItemOpen : ""}`}>
      <button className={styles.faqQuestion} onClick={() => setOpen(o => !o)}>
        <span>{q}</span>
        <span className={styles.faqChevron}>{open ? "−" : "+"}</span>
      </button>
      {open && <div className={styles.faqAnswer}>{a}</div>}
    </div>
  );
}

// ── Ask-a-question form ───────────────────────────────────────────────────────

type FormUI = typeof UI["en"];

function AskQuestionForm({ t }: { t: FormUI }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", question: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim())     { setError(t.errName);     return; }
    if (!form.email.trim())    { setError(t.errEmail);    return; }
    if (!form.question.trim()) { setError(t.errQuestion); return; }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/faq/questions", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          name:     form.name.trim(),
          email:    form.email.trim(),
          phone:    form.phone.trim(),
          question: form.question.trim(),
        }),
      });
      if (!res.ok) throw new Error();
      setSubmitted(true);
      trackEvent("faq_question_submit", { question: form.question.slice(0, 80) }, form.email, form.name);
    } catch {
      setError(t.errGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    const sub = t.successSub
      .replace("{name}",  form.name)
      .replace("{email}", form.email);
    return (
      <div className={styles.askSuccess}>
        <span className={styles.askSuccessIcon}>✓</span>
        <h3 className={styles.askSuccessTitle}>{t.successTitle}</h3>
        <p  className={styles.askSuccessSub}>{sub}</p>
      </div>
    );
  }

  return (
    <div className={styles.askCard}>
      <h3 className={styles.askTitle}>{t.askTitle}</h3>
      <p  className={styles.askSub}>{t.askSub}</p>
      <form className={styles.askForm} onSubmit={handleSubmit} autoComplete="on">
        <div className={styles.askRow}>
          <input
            className={styles.captureInput}
            placeholder={t.namePh}
            name="name"
            autoComplete="name"
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          />
          <input
            className={styles.captureInput}
            placeholder={t.emailPh}
            type="email"
            name="email"
            autoComplete="email"
            value={form.email}
            onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
          />
        </div>
        <input
          className={styles.captureInput}
          placeholder={t.phonePh}
          type="tel"
          name="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
        />
        <textarea
          className={styles.askTextarea}
          placeholder={t.questionPh}
          rows={4}
          value={form.question}
          onChange={e => setForm(f => ({ ...f, question: e.target.value }))}
        />
        {error && <p className={styles.captureError}>{error}</p>}
        <button type="submit" className={styles.askBtn} disabled={submitting}>
          {submitting ? t.submitting : t.submitBtn}
        </button>
      </form>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function FAQ() {
  const [lang, setLang] = useState<Lang>("en");
  const [dbSections, setDbSections] = useState<FaqSection[] | null>(null);

  // Fetch DB-managed FAQ items (admin can add/edit/delete via Admin panel)
  useEffect(() => {
    fetch("/api/faq/items")
      .then(r => r.json())
      .then((data: { items?: DbFaqItem[] }) => {
        const items = data.items ?? [];
        if (items.length === 0) { setDbSections([]); return; }
        const map: Record<string, { q: string; a: string }[]> = {};
        items.forEach(item => {
          if (!map[item.category]) map[item.category] = [];
          map[item.category].push({ q: item.question, a: item.answer });
        });
        setDbSections(
          Object.entries(map).map(([category, items]) => ({ category, items }))
        );
      })
      .catch(() => setDbSections([]));
  }, []);

  // DB items take precedence over static fallback.
  // When DB has items they are always shown regardless of language —
  // the admin manages the language of those entries directly.
  const sections: FaqSection[] =
    dbSections && dbSections.length > 0
      ? dbSections
      : STATIC_FAQ[lang];

  const t = UI[lang];

  return (
    <div className={styles.page}>
      <Seo
        title={lang === "es" ? "Preguntas frecuentes | Specialist Crew" : "Frequently Asked Questions | Specialist Crew"}
        description={lang === "es"
          ? "Respuestas sobre Meta Ads, sitios web, SEO, automatización y los sistemas de crecimiento de Specialist Crew."
          : "Explore answers about Meta Ads, web design, SEO, CRM, and AI automation, including project scope and the growth systems Specialist Crew builds."
        }
        path="/faq"
      />
      {/* Header */}
      <header className={styles.header}>
        <Link href="/">
          <SCLogo variant="horizontal" size="sm" style={{ cursor: "pointer" }} />
        </Link>
        <div className={styles.headerRight}>
          <div className={styles.langToggle}>
            <button
              className={`${styles.langBtn} ${lang === "en" ? styles.langBtnActive : ""}`}
              onClick={() => setLang("en")}
            >EN</button>
            <button
              className={`${styles.langBtn} ${lang === "es" ? styles.langBtnActive : ""}`}
              onClick={() => setLang("es")}
            >ES</button>
          </div>
          <Link href="/" className={styles.backLink}>{t.back}</Link>
        </div>
      </header>

      <main className={styles.main}>
        {/* Hero */}
        <section className={styles.hero}>
          <p  className={styles.heroEyebrow}>{t.eyebrow}</p>
          <h1 className={styles.heroTitle}>{t.h1}</h1>
          <p  className={styles.heroSub}>{t.sub}</p>
        </section>

        {/* FAQ sections — renders any number of categories without breaking */}
        <section className={styles.faqSections}>
          {sections.map(section => (
            <div key={section.category} className={styles.faqSection}>
              <h2 className={styles.sectionTitle}>{section.category}</h2>
              <div className={styles.faqList}>
                {section.items.map(item => (
                  <FaqItem key={item.q} q={item.q} a={item.a} />
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* Ask a question */}
        <section className={styles.askSection}>
          <AskQuestionForm t={t} />
        </section>
      </main>

      {/* Footer */}
      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} Specialist Crew</span>
        <a href="mailto:hello@myspecialistcrew.com">hello@myspecialistcrew.com</a>
        <a href="tel:+12397105099">+1 (239) 710-5099</a>
      </footer>
    </div>
  );
}
