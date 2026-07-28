import { useState } from "react";
import { Link } from "wouter";
import styles from "../styles/faq.module.css";
import SCLogo from "../components/SCLogo";

// ── Static FAQ content ──────────────────────────────────────────────────────

const FAQ_SECTIONS = [
  {
    category: "Meta Ads",
    icon: "📣",
    items: [
      {
        q: "¿Cuánto dinero necesito para empezar con Meta Ads?",
        a: "Recomendamos un mínimo de $300–$500/mes en presupuesto de anuncios para ver resultados significativos. Con menos de eso, los algoritmos no tienen suficientes datos para optimizar. Para e-commerce o generación de leads locales, $500–$1,000/mes es el punto dulce para empezar a escalar.",
      },
      {
        q: "¿Cuánto tiempo tarda en funcionar una campaña?",
        a: "Las campañas de Meta pasan por una fase de aprendizaje de 7–14 días donde el algoritmo está optimizando. Durante ese tiempo los resultados pueden ser inconsistentes. Lo normal es ver mejoras reales a partir de la semana 3. Para resultados estables y predecibles, planifica mínimo 60 días.",
      },
      {
        q: "¿Qué tipo de resultados puedo esperar?",
        a: "Depende de tu industria, producto y presupuesto. Para leads: entre $5–$30 por lead calificado es común en servicios locales. Para e-commerce: un ROAS (retorno sobre inversión en ads) de 2x–4x es un buen punto de partida. No prometemos números mágicos — prometemos transparencia y optimización constante.",
      },
      {
        q: "¿Me pueden robar mis anuncios o copiar mi estrategia?",
        a: "La competencia puede ver tus anuncios en la Biblioteca de Anuncios de Facebook, pero no tu estrategia de targeting, audiencias, ni estructura de cuenta. Usamos estrategias de audiencia propietarias y rotamos creativos frecuentemente para mantener ventaja competitiva.",
      },
      {
        q: "¿Necesito tener una página web para hacer Meta Ads?",
        a: "Depende del objetivo. Para generar leads directamente en Facebook/Instagram puedes usar Lead Forms nativos (sin necesidad de web). Para ventas, retargeting y mejores tasas de conversión, sí necesitas una landing page optimizada. Si no tienes una, nosotros te la construimos.",
      },
      {
        q: "¿Qué pasa con mi cuenta de anuncios si dejamos de trabajar juntos?",
        a: "Tu cuenta siempre es tuya. Trabajamos en cuentas de tu propiedad (Business Manager propio). Si decides terminar el servicio, te entregamos acceso completo, documentación de todo lo que construimos, y un handoff limpio. No hay bloqueos ni dependencias.",
      },
    ],
  },
  {
    category: "Funnel & Conversión",
    icon: "🎯",
    items: [
      {
        q: "¿Qué es un funnel y por qué lo necesito?",
        a: "Un funnel (embudo) es el camino que recorre tu cliente desde que ve un anuncio hasta que compra o se convierte en lead. Sin un funnel, estás pagando por tráfico que no convierte. Con uno bien construido, cada dólar en ads trabaja más. Incluye landing page, mensajes persuasivos, y una secuencia de seguimiento.",
      },
      {
        q: "¿Cuánto tarda construir un funnel completo?",
        a: "Un funnel básico (landing page + formulario de lead + secuencia de emails) tarda entre 5–10 días hábiles. Un funnel completo con múltiples pasos, upsells y automatizaciones puede tomar 2–4 semanas. Siempre empezamos con lo esencial y lo escalamos con datos reales.",
      },
      {
        q: "¿Cuántas visitas necesito para que el funnel funcione?",
        a: "Con 100–200 visitas ya tienes datos iniciales para empezar a optimizar. Para tener conclusiones estadísticamente válidas necesitas mínimo 500–1,000 visitas a la landing page. Por eso la estrategia de tráfico (ads o SEO) va de la mano con el funnel.",
      },
      {
        q: "¿Cuál es la diferencia entre un funnel y una página web normal?",
        a: "Una página web es informativa y tiene múltiples destinos (menú, blog, contacto, etc.). Un funnel tiene UN solo objetivo: llevar al visitante a tomar una acción específica. Sin distracciones, con copy persuasivo y CTA claros. Las tasas de conversión de un funnel bien hecho son 3x–10x mayores que una web tradicional.",
      },
    ],
  },
  {
    category: "Página Web & Diseño",
    icon: "💻",
    items: [
      {
        q: "¿Cuánto cuesta una página web?",
        a: "Nuestras páginas web para negocios van desde $800 para una landing page simple hasta $3,000–$8,000 para sitios completos con múltiples páginas, integraciones y backend. El precio depende del alcance, número de páginas, funcionalidades (e-commerce, reservas, membresías, etc.) y el nivel de personalización. Agenda una llamada y te damos un presupuesto exacto.",
      },
      {
        q: "¿Cuánto tiempo tarda hacer mi página web?",
        a: "Una landing page o sitio de 1–3 páginas: 5–7 días hábiles. Un sitio completo de 5–10 páginas: 2–3 semanas. E-commerce o sitios con funcionalidades avanzadas: 3–6 semanas. El mayor factor de delay somos nosotros esperando contenido (fotos, textos, logos) del cliente.",
      },
      {
        q: "¿Me pueden hacer la web en WordPress?",
        a: "Sí, trabajamos con WordPress, pero también construimos en tecnologías más modernas (React, Next.js) que son más rápidas, más seguras y más fáciles de escalar. Para la mayoría de negocios, nuestro stack personalizado entrega mejor resultado que WordPress. Te explicamos las diferencias en la llamada inicial.",
      },
      {
        q: "¿La página web se puede actualizar yo solo después?",
        a: "Sí. Si construimos en WordPress o Webflow, puedes actualizar contenido sin conocimientos técnicos. En nuestras webs custom también creamos paneles de administración simples para que puedas gestionar contenido. Además, incluimos 30 días de soporte post-lanzamiento y capacitación básica.",
      },
      {
        q: "¿Me ayudan con el dominio y el hosting?",
        a: "Sí. Te ayudamos a comprar y configurar dominio (recomendamos Namecheap o Google Domains), y el hosting depende de la tecnología: WordPress en hosting compartido ($5–$30/mes), sitios custom en Vercel/Netlify (gratis o muy económico). Todo queda en tus cuentas — no somos intermediarios de nada.",
      },
      {
        q: "¿Mi página web va a aparecer en Google?",
        a: "Google indexa todas las páginas públicas, pero aparecer en los primeros resultados requiere SEO. Todas nuestras webs incluyen SEO técnico básico (meta tags, sitemap, velocidad, mobile-first). Para resultados orgánicos competitivos, necesitas una estrategia de contenido y SEO ongoing, que también ofrecemos.",
      },
    ],
  },
];

// ── Contact capture + question form ────────────────────────────────────────

type ContactInfo = { name: string; email: string; phone: string };

function ContactStep({ onNext }: { onNext: (info: ContactInfo) => void }) {
  const [form, setForm] = useState<ContactInfo>({ name: "", email: "", phone: "" });
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError("Tu nombre es requerido."); return; }
    if (!form.email.trim()) { setError("Tu email es requerido."); return; }
    setError("");
    onNext(form);
  };

  return (
    <div className={styles.captureCard}>
      <div className={styles.captureHeader}>
        <span className={styles.captureIcon}>💬</span>
        <div>
          <h2 className={styles.captureTitle}>¿Tienes preguntas?</h2>
          <p className={styles.captureSub}>
            Encuentra tu respuesta aquí abajo. Si no está, déjanos tu pregunta y te respondemos personalmente.
          </p>
        </div>
      </div>
      <form className={styles.captureForm} onSubmit={handleSubmit} autoComplete="on">
        <input
          className={styles.captureInput}
          placeholder="Tu nombre *"
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        />
        <input
          className={styles.captureInput}
          placeholder="Tu email *"
          type="email"
          name="email"
          autoComplete="email"
          value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
        />
        <input
          className={styles.captureInput}
          placeholder="Teléfono (opcional)"
          type="tel"
          name="tel"
          autoComplete="tel"
          value={form.phone}
          onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
        />
        {error && <p className={styles.captureError}>{error}</p>}
        <button type="submit" className={styles.captureBtn}>
          Ver preguntas frecuentes →
        </button>
      </form>
    </div>
  );
}

function AskQuestionForm({ contact }: { contact: ContactInfo }) {
  const [question, setQuestion] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) { setError("Escribe tu pregunta."); return; }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/faq/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...contact, question: question.trim() }),
      });
      if (!res.ok) throw new Error();
      setSubmitted(true);
    } catch {
      setError("Algo salió mal. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className={styles.askSuccess}>
        <span className={styles.askSuccessIcon}>✓</span>
        <h3 className={styles.askSuccessTitle}>¡Pregunta enviada!</h3>
        <p className={styles.askSuccessSub}>
          Recibimos tu pregunta, {contact.name}. Te responderemos a <strong>{contact.email}</strong> en menos de 24 horas.
        </p>
      </div>
    );
  }

  return (
    <div className={styles.askCard}>
      <h3 className={styles.askTitle}>¿No encontraste tu respuesta?</h3>
      <p className={styles.askSub}>
        Déjanos tu pregunta y te respondemos personalmente. Recibimos tu respuesta en menos de 24 horas.
      </p>
      <form className={styles.askForm} onSubmit={handleSubmit}>
        <textarea
          className={styles.askTextarea}
          placeholder="Escribe tu pregunta aquí..."
          rows={4}
          value={question}
          onChange={e => setQuestion(e.target.value)}
        />
        {error && <p className={styles.captureError}>{error}</p>}
        <button type="submit" className={styles.askBtn} disabled={submitting}>
          {submitting ? "Enviando..." : "Enviar pregunta →"}
        </button>
      </form>
      <p className={styles.askMeta}>
        Se enviará a nombre de <strong>{contact.name}</strong> · {contact.email}
      </p>
    </div>
  );
}

// ── Accordion FAQ item ──────────────────────────────────────────────────────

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

// ── Page ────────────────────────────────────────────────────────────────────

export default function FAQ() {
  const [contact, setContact] = useState<ContactInfo | null>(null);

  return (
    <div className={styles.page}>
      {/* Header */}
      <header className={styles.header}>
        <Link href="/">
          <SCLogo variant="horizontal" size="sm" style={{ cursor: "pointer" }} />
        </Link>
        <Link href="/" className={styles.backLink}>← Volver al inicio</Link>
      </header>

      <main className={styles.main}>
        {/* Hero */}
        <section className={styles.hero}>
          <p className={styles.heroEyebrow}>Centro de ayuda</p>
          <h1 className={styles.heroTitle}>Preguntas Frecuentes</h1>
          <p className={styles.heroSub}>
            Todo lo que necesitas saber sobre Meta Ads, funnels y páginas web. Si no encuentras tu respuesta, te la respondemos directamente.
          </p>
        </section>

        {/* Contact capture or FAQ + ask form */}
        {!contact ? (
          <section className={styles.captureSection}>
            <ContactStep onNext={setContact} />
          </section>
        ) : (
          <>
            {/* FAQ sections */}
            <section className={styles.faqSections}>
              {FAQ_SECTIONS.map(section => (
                <div key={section.category} className={styles.faqSection}>
                  <h2 className={styles.sectionTitle}>
                    <span className={styles.sectionIcon}>{section.icon}</span>
                    {section.category}
                  </h2>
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
              <AskQuestionForm contact={contact} />
            </section>
          </>
        )}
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
