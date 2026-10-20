import { Link } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import styles from "../styles/terms.module.css";
import founder from "../../shared/founder.json";

export default function About() {
  return (
    <div className={styles.page}>
      <Seo
        title="About Specialist Crew | Marketing, Web & AI"
        description="Meet Specialist Crew and founder Elian Madrazo. Learn how our SWFL agency connects Meta Ads, web design, CRM, SEO, and AI automation for business growth."
        path="/about"
      />
      <nav className={styles.nav}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <Link href="/" className={styles.navBack}>← Back to home</Link>
      </nav>
      <main className={styles.main}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>Company</span>
          <h1 className={styles.title}>About Specialist Crew</h1>
          <p className={styles.meta}>Marketing systems built in Fort Myers, Florida and delivered worldwide.</p>
        </div>
        <div className={styles.body}>
          <section className={styles.section}>
            <h2>Meet the founder</h2>
            <p>{founder.description}</p>
          </section>
          <p className={styles.intro}>
            Specialist Crew LLC is a digital marketing and technology agency that helps businesses
            replace disconnected campaigns and tools with practical systems for attracting prospects,
            capturing demand, organizing follow-up, and supporting sales.
          </p>
          <section className={styles.section}>
            <h2>A connected approach to growth</h2>
            <p>
              Advertising performance depends on the offer and landing experience. Conversion depends
              on trustworthy messaging and fast follow-up. Follow-up depends on clean CRM data and useful
              automation. We consider those dependencies together so each decision supports the full
              customer journey instead of creating another isolated tool.
            </p>
          </section>
          <section className={styles.section}>
            <h2>What we do</h2>
            <p>
              Our capabilities include Meta, Google, and TikTok advertising; conversion-focused websites,
              landing pages, and e-commerce; CRM implementation, SEO, analytics, email marketing, custom
              development, voice agents, and AI-powered workflow automation.
            </p>
          </section>
          <section className={styles.section}>
            <h2>How engagements work</h2>
            <p>
              Every engagement starts with the client's goal, audience, current systems, and constraints.
              We identify the highest-leverage gaps, define measurable outcomes, and document the work in
              a written proposal or service agreement. The result may be a focused project, an ongoing
              campaign, or a connected growth system.
            </p>
          </section>
          <section className={styles.section}>
            <h2>Work with Specialist Crew</h2>
            <p>
              We serve organizations throughout the United States and internationally from Fort Myers,
              Florida. If your business needs one accountable crew across marketing, websites, automation,
              and CRM, <Link href="/contact">tell us what you are trying to improve</Link>.
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}