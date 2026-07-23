import { useEffect, useState } from "react";
import { Link } from "wouter";
import styles from "../styles/work.module.css";
import SCLogo from "../components/SCLogo";

type PortfolioItem = {
  id: string;
  title: string;
  description: string | null;
  url: string;
  category: string | null;
  tags: string | null;
  featured: boolean;
};

export default function Work() {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    fetch("/api/portfolio")
      .then((r) => r.json())
      .then((d) => { setItems(d.items || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const categories = ["All", ...Array.from(new Set(items.map((i) => i.category).filter(Boolean))) as string[]];
  const featured = items.filter((i) => i.featured);
  const visible = filter === "All" ? items : items.filter((i) => i.category === filter);

  return (
    <div className={styles.page}>
      {/* ── Nav ── */}
      <nav className={styles.nav}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size={28} />
          <span>Specialist Crew</span>
        </Link>
        <div className={styles.navLinks}>
          <Link href="/" className={styles.navLink}>Home</Link>
          <Link href="/portal" className={styles.navLink}>Client Portal</Link>
          <a href="mailto:mainscl@specialistcrewllc.com" className={styles.navCta}>Work With Us</a>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className={styles.hero}>
        <p className={styles.heroEyebrow}>Our Work</p>
        <h1 className={styles.heroTitle}>
          Built by<br /><span className={styles.heroAccent}>Specialist Crew</span>
        </h1>
        <p className={styles.heroSub}>
          Real products. Real results. Every project below was designed, engineered, and launched by our team.
        </p>
        <a href="mailto:mainscl@specialistcrewllc.com" className={styles.heroBtn}>
          Start Your Project →
        </a>
      </section>

      {/* ── Featured ── */}
      {featured.length > 0 && (
        <section className={styles.section}>
          <div className={styles.sectionInner}>
            <h2 className={styles.sectionLabel}>Featured</h2>
            <div className={styles.featuredGrid}>
              {featured.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.featuredCard}
                >
                  <div className={styles.featuredCardInner}>
                    <div className={styles.cardMeta}>
                      {item.category && <span className={styles.categoryBadge}>{item.category}</span>}
                      <span className={styles.featuredBadge}>★ Featured</span>
                    </div>
                    <h3 className={styles.cardTitle}>{item.title}</h3>
                    {item.description && <p className={styles.cardDesc}>{item.description}</p>}
                    {item.tags && (
                      <div className={styles.tagRow}>
                        {item.tags.split(",").map((t) => t.trim()).filter(Boolean).map((t) => (
                          <span key={t} className={styles.tag}>{t}</span>
                        ))}
                      </div>
                    )}
                    <div className={styles.visitRow}>
                      <span className={styles.visitLink}>View Project →</span>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── All Projects ── */}
      <section className={styles.section}>
        <div className={styles.sectionInner}>
          <div className={styles.allHeader}>
            <h2 className={styles.sectionLabel}>All Projects</h2>
            {categories.length > 1 && (
              <div className={styles.filters}>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setFilter(cat)}
                    className={`${styles.filterBtn} ${filter === cat ? styles.filterActive : ""}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading ? (
            <div className={styles.loadingGrid}>
              {[1,2,3,4,5,6].map((n) => <div key={n} className={styles.skeleton} />)}
            </div>
          ) : visible.length === 0 ? (
            <div className={styles.empty}>
              <p>Projects coming soon.</p>
              <a href="mailto:mainscl@specialistcrewllc.com" className={styles.emptyLink}>Ask us what we're building →</a>
            </div>
          ) : (
            <div className={styles.linkTree}>
              {visible.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.treeCard}
                >
                  <div className={styles.treeLeft}>
                    <div className={styles.treeIcon}>
                      {item.title.charAt(0).toUpperCase()}
                    </div>
                    <div className={styles.treeInfo}>
                      <span className={styles.treeTitle}>{item.title}</span>
                      {item.description && (
                        <span className={styles.treeDesc}>{item.description}</span>
                      )}
                      {item.tags && (
                        <div className={styles.tagRow} style={{ marginTop: 6 }}>
                          {item.tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 4).map((t) => (
                            <span key={t} className={styles.tag}>{t}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className={styles.treeRight}>
                    {item.category && <span className={styles.categoryPill}>{item.category}</span>}
                    <span className={styles.arrowBtn}>→</span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── CTA ── */}
      <section className={styles.cta}>
        <div className={styles.ctaInner}>
          <h2 className={styles.ctaTitle}>Ready to build yours?</h2>
          <p className={styles.ctaSub}>We engineer unfair digital advantages. Let's talk about your project.</p>
          <a href="mailto:mainscl@specialistcrewllc.com" className={styles.ctaBtn}>Get In Touch →</a>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} Specialist Crew LLC</span>
        <Link href="/" className={styles.footerLink}>Back to Home</Link>
      </footer>
    </div>
  );
}
