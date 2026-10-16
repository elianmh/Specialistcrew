import { Link } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import styles from "../styles/terms.module.css";
import m from "../styles/metaAds.module.css";
import content from "../../meta-ads-content.json" with { type: "json" };

export default function MetaAds() {
  return (
    <div className={styles.page}>
      <Seo title={content.title} description={content.description} path="/meta-ads-fort-myers" />
      <nav className={styles.nav}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <Link href="/" className={styles.navBack}>← Back to home</Link>
      </nav>
      <main className={styles.main}>
        <div className={`${styles.header} ${m.hero}`}>
          <span className={styles.eyebrow}>Facebook &amp; Instagram Ads</span>
          <h1 className={styles.title} data-testid="text-meta-ads-h1">{content.h1}</h1>
          <p className={styles.meta}>Serving Fort Myers, Cape Coral, and Southwest Florida.</p>
          <p className={styles.intro}>{content.intro}</p>
          <div className={m.cta}>
            <Link href="/contact" className={m.btnPrimary} data-testid="link-meta-ads-contact-top">Talk about your campaigns →</Link>
            <a href="#faq" className={m.btnGhost}>Read the FAQ</a>
          </div>
        </div>
        <div className={styles.body}>
          {content.sections.map(s => (
            <section key={s.heading} className={styles.section}>
              <h2>{s.heading}</h2>
              <p>{s.body}</p>
              {/dealers/i.test(s.heading) && (
                <p>
                  Read more about our <Link href="/auto-dealer-marketing">marketing for car dealerships</Link> and <Link href="/contractor-marketing-fort-myers">contractor marketing in Fort Myers</Link>.
                </p>
              )}
              {/landing pages/i.test(s.heading) && (
                <p>
                  See how we approach <Link href="/web-design-fort-myers">web design and landing pages built to convert</Link>.
                </p>
              )}
            </section>
          ))}
          <section id="faq" className={styles.section}>
            <h2>Meta Ads FAQ</h2>
            <div className={m.faqList}>
              {content.faqs.map((f, i) => (
                <details key={f.question} className={m.faqItem} open={i === 0} data-testid={`faq-meta-ads-${i}`}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
          <div className={m.closing}>
            <h2>Plan your next Meta campaign</h2>
            <p>Tell us about your business, your service area, and what you want more of. We will reply with practical next steps.</p>
            <div className={m.cta}>
              <Link href="/contact" className={m.btnPrimary} data-testid="link-meta-ads-contact">Contact Specialist Crew →</Link>
            </div>
          </div>
          <p className={m.related}>
            Learn more <Link href="/about">about Specialist Crew</Link>, see our <Link href="/web-design-fort-myers">web design service</Link>, <Link href="/auto-dealer-marketing">auto dealer marketing</Link>, <Link href="/contractor-marketing-fort-myers">contractor marketing</Link>, browse the <Link href="/faq">general FAQ</Link>, or return to <Link href="/">all services</Link>.
          </p>
        </div>
      </main>
    </div>
  );
}
