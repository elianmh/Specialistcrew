import { Link } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import styles from "../styles/terms.module.css";
import m from "../styles/metaAds.module.css";
import c from "../styles/contractor.module.css";
import content from "../../contractor-content.json" with { type: "json" };

type Photo = { src: string; alt: string; caption: string; sourceUrl: string; width: number; height: number };

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const assetUrl = (src: string) => (/^https?:\/\//.test(src) ? src : `${base}${src.startsWith("/") ? src : `/${src}`}`);
const photos = (content as { photos?: Photo[] }).photos ?? [];

export default function ContractorMarketing() {
  return (
    <div className={styles.page}>
      <Seo title={content.title} description={content.description} path="/contractor-marketing-fort-myers" />
      <nav className={styles.nav}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <Link href="/" className={styles.navBack}>← Back to home</Link>
      </nav>
      <main className={styles.main}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>Contractor marketing</span>
          <h1 className={styles.title} data-testid="text-contractor-h1">{content.h1}</h1>
          <p className={styles.meta}>Fort Myers, Cape Coral, Naples, Estero, Bonita Springs, and Southwest Florida.</p>
          <div className={m.cta}>
            <Link href="/contact" className={m.btnPrimary} data-testid="link-contractor-contact-top">Let's run your numbers →</Link>
            <a href="tel:+12397105099" className={m.btnGhost} data-testid="link-contractor-phone-top">Call (239) 710-5099</a>
          </div>
        </div>
        <div className={styles.body}>
          <p className={styles.intro}>{content.intro}</p>

          {photos.length > 0 && (
            <section className={c.gallery} aria-labelledby="contractor-work">
              <p className={c.head}>Real job-site photos</p>
              <h2 id="contractor-work" className={c.title}>The kind of work we help promote</h2>
              <div className={c.grid}>
                {photos.map((p, i) => (
                  <figure key={p.src} className={c.fig} data-testid={`img-contractor-photo-${i}`}>
                    <img src={assetUrl(p.src)} alt={p.alt} width={p.width} height={p.height} loading="lazy" decoding="async" />
                    <figcaption>
                      {p.caption}
                      <br />
                      <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer">Source</a>
                    </figcaption>
                  </figure>
                ))}
              </div>
              <p className={c.credit}>
                Photos: Green Touch Groundworks. See their work on{" "}
                <a href="https://greentouchus.com" target="_blank" rel="noopener noreferrer">greentouchus.com</a>,{" "}
                <a href="https://www.instagram.com/greentouch.groundworks/" target="_blank" rel="noopener noreferrer">Instagram</a>, and{" "}
                <a href="https://www.facebook.com/61593691294867" target="_blank" rel="noopener noreferrer">Facebook</a>.
              </p>
            </section>
          )}

          {content.sections.map(s => (
            <section key={s.heading} className={styles.section}>
              <h2>{s.heading}</h2>
              <p>{s.body}</p>
              {/^meta ads/i.test(s.heading) && (
                <p>More on our <Link href="/meta-ads-fort-myers">Meta Ads management in Fort Myers</Link>.</p>
              )}
              {/website/i.test(s.heading) && (
                <p>See our <Link href="/web-design-fort-myers">web design service and recent work</Link>.</p>
              )}
            </section>
          ))}
          <section id="faq" className={styles.section}>
            <h2>Contractor marketing FAQ</h2>
            <div className={m.faqList}>
              {content.faqs.map((f, i) => (
                <details key={f.question} className={m.faqItem} open={i === 0} data-testid={`faq-contractor-${i}`}>
                  <summary>{f.question}</summary>
                  <p>{f.answer}</p>
                </details>
              ))}
            </div>
          </section>
          <div className={m.closing}>
            <h2>Let's run your numbers</h2>
            <p>Bring your average job value, margin, and close rate. We will talk through what a qualified estimate request should cost you and what we would build, then put the scope in a written proposal. No generic packages.</p>
            <div className={m.cta}>
              <Link href="/contact" className={m.btnPrimary} data-testid="link-contractor-contact">Contact Specialist Crew →</Link>
              <a href="tel:+12397105099" className={m.btnGhost} style={{ color: "#f3f4f6", borderColor: "rgba(243,244,246,.3)" }} data-testid="link-contractor-phone">Call (239) 710-5099</a>
            </div>
          </div>
          <p className={m.related}>
            Related: <Link href="/meta-ads-fort-myers">Meta Ads</Link>, <Link href="/web-design-fort-myers">web design</Link>, <Link href="/auto-dealer-marketing">auto dealer marketing</Link>, <Link href="/agencia-de-marketing-fort-myers" hrefLang="es" lang="es">agencia de marketing en español</Link>, or <Link href="/">all services</Link>.
          </p>
        </div>
      </main>
    </div>
  );
}
