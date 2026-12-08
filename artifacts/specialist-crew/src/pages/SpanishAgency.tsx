import { Link } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import styles from "../styles/terms.module.css";
import m from "../styles/metaAds.module.css";
import s from "../styles/spanishAgency.module.css";
import content from "../../spanish-agency-content.json" with { type: "json" };

const WHATSAPP_URL = `https://wa.me/12397105099?text=${encodeURIComponent(
  "Hola Specialist Crew, tengo un negocio en Southwest Florida y me gustaría hablar sobre marketing, anuncios y mi página web.",
)}`;
const PHONE_URL = "tel:+12397105099";

function WhatsAppIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.44 9.44 0 0 1-4.81-1.32l-.35-.21-3.58.94.96-3.49-.23-.36a9.43 9.43 0 0 1-1.45-5.03c0-5.21 4.24-9.45 9.46-9.45a9.4 9.4 0 0 1 6.69 2.77 9.4 9.4 0 0 1 2.77 6.69c0 5.21-4.24 9.46-9.45 9.46zm8.05-17.51A11.31 11.31 0 0 0 12.05.66C5.77.66.66 5.77.66 12.05c0 2.01.52 3.97 1.52 5.7L.56 23.66l6.04-1.58a11.36 11.36 0 0 0 5.44 1.39h.01c6.28 0 11.39-5.11 11.39-11.39 0-3.04-1.18-5.9-3.34-8.06z" />
    </svg>
  );
}

export default function SpanishAgency() {
  return (
    <div className={styles.page} lang="es">
      <Seo title={content.title} description={content.description} path="/agencia-de-marketing-fort-myers" lang="es" />
      <nav className={styles.nav}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <div className={s.navRight}>
          <Link href="/" className={s.langLink} hrefLang="en" lang="en" data-testid="link-english-home">English</Link>
        </div>
      </nav>
      <main className={styles.main}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>Equipo bilingüe · Southwest Florida</span>
          <h1 className={styles.title} data-testid="text-spanish-h1">{content.h1}</h1>
          <p className={s.lede}>Anuncios, páginas web, CRM y seguimiento con IA para negocios hispanos, explicados en tu idioma.</p>
          <div className={m.cta}>
            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={m.btnPrimary} data-testid="link-whatsapp-top">Escríbenos por WhatsApp →</a>
            <a href={PHONE_URL} className={m.btnGhost} data-testid="link-phone-top">Llama al (239) 710-5099</a>
          </div>
        </div>
        <div className={styles.body}>
          <p className={styles.intro}>{content.intro}</p>
          {content.sections.map(sec => (
            <section key={sec.heading} className={styles.section}>
              <h2>{sec.heading}</h2>
              <p>{sec.body}</p>
            </section>
          ))}
          <section id="preguntas" className={styles.section}>
            <h2>Preguntas frecuentes</h2>
            <div className={m.faqList}>
              {content.faqs.map((f, i) => (
                <details key={f.question} className={m.faqItem} open={i === 0} data-testid={`faq-es-${i}`}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
          <div className={m.closing}>
            <h2>¿Listo para que tus clientes te encuentren?</h2>
            <p>Cuéntanos sobre tu negocio y tu zona. Revisamos tu marketing actual contigo y te explicamos, en español, cuáles serían los próximos pasos.</p>
            <div className={m.cta}>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={m.btnPrimary} data-testid="link-whatsapp-bottom">Escríbenos por WhatsApp →</a>
              <a href={PHONE_URL} className={m.btnGhost} style={{ color: "#f3f4f6", borderColor: "rgba(243,244,246,.3)" }} data-testid="link-phone-bottom">Llama al (239) 710-5099</a>
            </div>
          </div>
          <p className={m.related}>
            Más información: <Link href="/precios">Planes y precios todo incluido</Link>, <Link href="/meta-ads-fort-myers" hrefLang="en">Meta Ads en Fort Myers (en inglés)</Link>, <Link href="/auto-dealer-marketing" hrefLang="en">Marketing para concesionarios (en inglés)</Link>, <Link href="/contractor-marketing-fort-myers" hrefLang="en">Marketing para contratistas (en inglés)</Link>, <Link href="/contact" hrefLang="en">formulario de contacto (en inglés)</Link> o <Link href="/" hrefLang="en">página principal (en inglés)</Link>.
          </p>
          <div className={s.pageBottomSpace} />
        </div>
      </main>
      <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={s.whatsFloat} aria-label="Escríbenos por WhatsApp" title="Escríbenos por WhatsApp" data-testid="link-whatsapp-float">
        <WhatsAppIcon />
      </a>
    </div>
  );
}
