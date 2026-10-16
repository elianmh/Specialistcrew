import { Link } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import styles from "../styles/terms.module.css";
import m from "../styles/metaAds.module.css";
import w from "../styles/webDesign.module.css";
import content from "../../web-design-content.json" with { type: "json" };

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function WebDesign() {
  return (
    <div className={styles.page}>
      <Seo title={content.title} description={content.description} path="/web-design-fort-myers" />
      <nav className={styles.nav}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <Link href="/" className={styles.navBack}>← Back to home</Link>
      </nav>
      <main className={styles.main}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>Websites · Landing pages · E-commerce</span>
          <h1 className={styles.title} data-testid="text-web-design-h1">{content.h1}</h1>
          <p className={styles.meta}>Serving Fort Myers, Cape Coral, and Southwest Florida.</p>
          <div className={m.cta}>
            <Link href="/contact" className={m.btnPrimary} data-testid="link-web-design-contact-top">Start your website project →</Link>
            <a href="tel:+12397105099" className={m.btnGhost} data-testid="link-web-design-phone-top">Call (239) 710-5099</a>
          </div>
        </div>
        <div className={styles.body}>
          <p className={styles.intro}>{content.intro}</p>

          <section className={w.work} aria-labelledby="recent-work">
            <p className={w.workHead}>Recent work</p>
            <h2 id="recent-work" className={w.workTitle}>Websites we have built</h2>
            <div className={w.grid}>
              {content.portfolio.map((p, i) => (
                <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" className={w.card} data-testid={`card-portfolio-${i}`}>
                  <div className={w.shot}>
                    <img src={`${base}${p.image}`} alt={p.alt} width={2544} height={1285} loading="lazy" decoding="async" />
                  </div>
                  <div className={w.cardBody}>
                    <h3>{p.title}</h3>
                    <p>{p.description}</p>
                    <span className={w.visit}>{p.url.replace(/^https?:\/\//, "")} ↗</span>
                  </div>
                </a>
              ))}
            </div>
          </section>

          {content.sections.map(s => (
            <section key={s.heading} className={styles.section}>
              <h2>{s.heading}</h2>
              <p>{s.body}</p>
              {/who we build for/i.test(s.heading) && (
                <p>
                  For dealerships, see our <Link href="/auto-dealer-marketing">auto dealer marketing system</Link>; for contractors, see <Link href="/contractor-marketing-fort-myers">contractor marketing in Fort Myers</Link>.
                </p>
              )}
            </section>
          ))}
          <section id="faq" className={styles.section}>
            <h2>Web design FAQ</h2>
            <div className={m.faqList}>
              {content.faqs.map((f, i) => (
                <details key={f.question} className={m.faqItem} open={i === 0} data-testid={`faq-web-design-${i}`}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
          <div className={m.closing}>
            <h2>Your website should be your best salesperson</h2>
            <p>Tell us about your business and your current site. We will review where visitors drop off and outline practical next steps.</p>
            <div className={m.cta}>
              <Link href="/contact" className={m.btnPrimary} data-testid="link-web-design-contact">Contact Specialist Crew →</Link>
              <a href="tel:+12397105099" className={m.btnGhost} style={{ color: "#f3f4f6", borderColor: "rgba(243,244,246,.3)" }} data-testid="link-web-design-phone">Call (239) 710-5099</a>
            </div>
          </div>
          <p className={m.related}>
            Related: <Link href="/meta-ads-fort-myers">Meta Ads management in Fort Myers</Link>, <Link href="/auto-dealer-marketing">auto dealer marketing</Link>, <Link href="/contractor-marketing-fort-myers">contractor marketing</Link>, <Link href="/agencia-de-marketing-fort-myers" hrefLang="es" lang="es">agencia de marketing en español</Link>, or <Link href="/">all services</Link>.
          </p>
        </div>
      </main>
    </div>
  );
}
