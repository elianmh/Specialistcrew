import { Link } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import styles from "../styles/terms.module.css";
import m from "../styles/metaAds.module.css";
import content from "../../auto-dealer-content.json" with { type: "json" };

export default function AutoDealer() {
  return (
    <div className={styles.page}>
      <Seo title={content.title} description={content.description} path="/auto-dealer-marketing" />
      <nav className={styles.nav}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <Link href="/" className={styles.navBack}>← Back to home</Link>
      </nav>
      <main className={styles.main}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>Auto dealer marketing</span>
          <h1 className={styles.title} data-testid="text-auto-dealer-h1">{content.h1}</h1>
          <p className={styles.meta}>Florida-based, working with dealerships nationwide. Campaigns in English and Spanish.</p>
          <div className={m.cta}>
            <Link href="/contact" className={m.btnPrimary} data-testid="link-auto-dealer-contact-top">Talk about your store →</Link>
            <a href="tel:+12397105099" className={m.btnGhost} data-testid="link-auto-dealer-phone-top">Call (239) 710-5099</a>
          </div>
        </div>
        <div className={styles.body}>
          <p className={styles.intro}>{content.intro}</p>
          {content.sections.map(s => (
            <section key={s.heading} className={styles.section}>
              <h2>{s.heading}</h2>
              <p>{s.body}</p>
            </section>
          ))}
          <section id="faq" className={styles.section}>
            <h2>Dealer marketing FAQ</h2>
            <div className={m.faqList}>
              {content.faqs.map((f, i) => (
                <details key={f.question} className={m.faqItem} open={i === 0} data-testid={`faq-auto-dealer-${i}`}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
          <div className={m.closing}>
            <h2>Bring your numbers. We will bring the system.</h2>
            <p>Share your monthly lead volume, average response time, and show rate. We will talk through where leads may be slipping and what a goal-driven plan could look like for your store, with goals in writing and no promised sales.</p>
            <div className={m.cta}>
              <Link href="/contact" className={m.btnPrimary} data-testid="link-auto-dealer-contact">Contact Specialist Crew →</Link>
              <a href="tel:+12397105099" className={m.btnGhost} style={{ color: "#f3f4f6", borderColor: "rgba(243,244,246,.3)" }} data-testid="link-auto-dealer-phone">Call (239) 710-5099</a>
            </div>
          </div>
          <p className={m.related}>
            Related: <Link href="/meta-ads-fort-myers">Meta Ads management</Link>, <Link href="/web-design-fort-myers">web design and landing pages</Link>, <Link href="/contractor-marketing-fort-myers">contractor marketing</Link>, <Link href="/agencia-de-marketing-fort-myers" hrefLang="es" lang="es">agencia de marketing en español</Link>, or <Link href="/">all services</Link>.
          </p>
        </div>
      </main>
    </div>
  );
}
