import { Link } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import styles from "../styles/terms.module.css";

export default function Privacy() {
  return (
    <div className={styles.page}>
      <Seo
        title="Privacy Policy | Specialist Crew"
        description="Learn how Specialist Crew collects, uses, protects, and shares website and client information, including cookies, data retention, and privacy requests."
        path="/privacy"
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
          <span className={styles.eyebrow}>Legal</span>
          <h1 className={styles.title}>Privacy Policy</h1>
          <p className={styles.meta}>Specialist Crew LLC · Fort Myers, Florida, USA</p>
        </div>
        <div className={styles.body}>
          <p className={styles.intro}>
            This policy explains how Specialist Crew LLC collects, uses, protects, and shares information
            when you visit our website, contact us, create an account, or engage our services.
          </p>
          <section className={styles.section}>
            <h2>Information we collect</h2>
            <p>
              We may collect information you provide, including your name, email address, phone number,
              company details, project requirements, account information, and messages. We may also
              collect technical information such as browser and device type, IP address, pages visited,
              referring source, and interactions needed to operate, secure, and improve the website.
            </p>
          </section>
          <section className={styles.section}>
            <h2>How we use information</h2>
            <p>
              We use information to answer inquiries, prepare proposals, deliver contracted services,
              manage client relationships and accounts, send service communications, measure marketing
              effectiveness, improve performance, prevent abuse, and comply with legal obligations. We
              do not sell personal information.
            </p>
          </section>
          <section className={styles.section}>
            <h2>Providers and retention</h2>
            <p>
              Trusted providers may process information for hosting, authentication, analytics,
              communications, advertising, payments, and business operations. They receive only the
              access needed for those services. We retain information only as long as reasonably
              necessary for its purpose, contractual requirements, security, disputes, and applicable law.
            </p>
          </section>
          <section className={styles.section}>
            <h2>Your choices</h2>
            <p>
              You may request access, correction, or deletion of personal information, subject to legal
              and operational retention requirements. You may limit cookies through browser settings and
              unsubscribe from promotional email using the instructions in the message.
            </p>
          </section>
          <section className={styles.section}>
            <h2>Contact</h2>
            <address className={styles.address}>
              <strong>Specialist Crew LLC</strong><br />
              Fort Myers, Florida, USA<br />
              <a href="mailto:main@myspecialistcrew.com">main@myspecialistcrew.com</a><br />
              <a href="tel:+12397105099">+1 (239) 710-5099</a>
            </address>
          </section>
        </div>
      </main>
    </div>
  );
}