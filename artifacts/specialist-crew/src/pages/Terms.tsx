import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import Seo from "../components/Seo";
import styles from "../styles/terms.module.css";
import SCLogo from "../components/SCLogo";

export default function Terms() {
  const [location] = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
    // If hash is #privacy, scroll to that section after mount
    if (window.location.hash === "#privacy") {
      setTimeout(() => {
        document.getElementById("privacy")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  }, [location]);

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className={styles.page}>
      <Seo
        title="Terms & Conditions | Specialist Crew"
        description="Review the terms and conditions for using Specialist Crew's website and marketing, web development, CRM, and automation services."
        path="/terms"
      />
      {/* Nav */}
      <nav className={styles.nav}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <Link href="/" className={styles.navBack}>← Back to home</Link>
      </nav>

      <main className={styles.main}>
        {/* Header */}
        <div className={styles.header}>
          <span className={styles.eyebrow}>Legal</span>
          <h1 className={styles.title}>Terms & Conditions</h1>
          <p className={styles.meta}>Effective date: {today} · Specialist Crew LLC · Fort Myers, Florida, USA</p>
        </div>

        <div className={styles.body}>

          <p className={styles.intro}>
            Please read these Terms and Conditions carefully before using the services offered by
            Specialist Crew LLC ("Company," "we," "us," or "our"). By accessing our website at{" "}
            <strong>myspecialistcrew.com</strong> or engaging any of our services, you agree to be
            bound by these Terms. If you do not agree, do not use our website or services.
          </p>

          {/* ── 1 ── */}
          <section className={styles.section}>
            <h2>1. Services</h2>
            <p>
              Specialist Crew LLC provides digital services including but not limited to: website
              design and development, artificial intelligence integrations, Meta (Facebook &amp;
              Instagram) advertising management, search engine optimization (SEO), voice AI agents,
              business automation, and related consulting.
            </p>
            <p>
              All services are agreed upon in a separate written proposal or service agreement, which
              forms part of these Terms by reference. In the event of any conflict between these Terms
              and a signed service agreement, the signed agreement prevails.
            </p>
          </section>

          {/* ── 2 ── */}
          <section className={styles.section}>
            <h2>2. Eligibility</h2>
            <p>
              You must be at least 18 years old and have full legal capacity to enter into contracts to
              use our services. By using our services you represent and warrant that you meet this
              requirement and that all information you provide is accurate and complete.
            </p>
          </section>

          {/* ── 3 ── */}
          <section className={styles.section}>
            <h2>3. Proposals, Quotes & Agreements</h2>
            <p>
              All quotes and proposals issued by Specialist Crew LLC are valid for <strong>15 calendar
              days</strong> from the date of issuance unless otherwise stated. Acceptance of a proposal
              via written confirmation (email or signed document) constitutes a binding agreement
              subject to these Terms. Verbal agreements are not binding.
            </p>
          </section>

          {/* ── 4 ── */}
          <section className={styles.section}>
            <h2>4. Payment Terms</h2>
            <p>
              Unless otherwise specified in a service agreement:
            </p>
            <ul>
              <li>A <strong>50% non-refundable deposit</strong> is required before any work begins.</li>
              <li>The remaining balance is due upon project completion and before final delivery of
                files, credentials, or launch.</li>
              <li>For ongoing monthly services (ad management, SEO, retainers), payment is due on the
                1st of each billing cycle.</li>
              <li>Invoices unpaid after 7 days are subject to a 1.5% monthly late fee.</li>
              <li>We reserve the right to suspend or terminate services for accounts more than 14 days
                past due.</li>
            </ul>
            <p>
              All prices are in United States Dollars (USD) unless otherwise stated. Payments are
              processed via invoice; accepted methods will be communicated at time of engagement.
            </p>
          </section>

          {/* ── 5 ── */}
          <section className={styles.section}>
            <h2>5. Refunds & Cancellations</h2>
            <p>
              All deposits are non-refundable. Once a project has started, no refund is issued for
              work already completed or resources already allocated. Cancellations of ongoing monthly
              services require <strong>30 days written notice</strong>. No partial-month refunds are
              issued for services already rendered.
            </p>
            <p>
              If Specialist Crew LLC is unable to deliver a service due to circumstances within our
              control, we will offer a credit toward future services or a partial refund proportional
              to undelivered work, at our discretion.
            </p>
          </section>

          {/* ── 6 ── */}
          <section className={styles.section}>
            <h2>6. Client Responsibilities</h2>
            <p>
              To ensure timely delivery, you agree to:
            </p>
            <ul>
              <li>Provide all required content, assets, credentials, and approvals within agreed
                timelines.</li>
              <li>Designate a single point of contact authorized to approve work.</li>
              <li>Respond to requests for feedback or approvals within <strong>5 business days</strong>.
                Delays caused by late client responses may extend project timelines without penalty to
                us.</li>
              <li>Ensure that any materials you provide (text, images, trademarks) do not infringe
                third-party intellectual property rights.</li>
            </ul>
          </section>

          {/* ── 7 ── */}
          <section className={styles.section}>
            <h2>7. Intellectual Property</h2>
            <p>
              Upon receipt of full payment, Specialist Crew LLC assigns to you all rights in the
              custom deliverables created specifically for your project (e.g., custom code, design
              files), except as noted below.
            </p>
            <p>
              We retain ownership of:
            </p>
            <ul>
              <li>Pre-existing tools, frameworks, libraries, templates, and methodologies used during
                the project.</li>
              <li>Any work product for which full payment has not been received.</li>
              <li>Our proprietary systems, AI models, and internal tooling.</li>
            </ul>
            <p>
              We reserve the right to display completed work in our portfolio and marketing materials
              unless you request otherwise in writing prior to project completion.
            </p>
          </section>

          {/* ── 8 ── */}
          <section className={styles.section}>
            <h2>8. Third-Party Platforms & Ad Spend</h2>
            <p>
              For advertising services (Meta Ads, Google Ads, etc.), ad spend budgets are separate from
              our management fees. Ad spend is billed directly to your account or card on the
              respective platform. We are not responsible for platform policy changes, account
              suspensions, or ad performance outcomes, as these are subject to factors outside our
              control. We will make commercially reasonable efforts to manage your campaigns
              effectively, but we make no guarantees of specific results (clicks, leads, sales, or
              ROAS).
            </p>
          </section>

          {/* ── 9 ── */}
          <section className={styles.section}>
            <h2>9. Confidentiality</h2>
            <p>
              Both parties agree to keep confidential any non-public business information, trade
              secrets, or proprietary materials shared during the engagement. This obligation survives
              termination of the agreement for a period of <strong>2 years</strong>. Confidentiality
              does not apply to information that is publicly available, independently developed, or
              required to be disclosed by law.
            </p>
          </section>

          {/* ── 10 ── */}
          <section className={styles.section}>
            <h2>10. Limitation of Liability</h2>
            <p>
              To the maximum extent permitted by applicable law, Specialist Crew LLC shall not be
              liable for any indirect, incidental, special, consequential, or punitive damages,
              including loss of profits, data, or business opportunities, arising from the use of our
              services or website, even if we have been advised of the possibility of such damages.
            </p>
            <p>
              Our total cumulative liability for any claim arising out of or relating to our services
              shall not exceed the total amount paid by you to Specialist Crew LLC in the
              <strong> 3 months</strong> preceding the claim.
            </p>
          </section>

          {/* ── 11 ── */}
          <section className={styles.section}>
            <h2>11. Disclaimer of Warranties</h2>
            <p>
              Our website and services are provided "as is" and "as available" without warranties of
              any kind, express or implied, including warranties of merchantability, fitness for a
              particular purpose, or non-infringement. We do not warrant that our website will be
              error-free, uninterrupted, or free of viruses.
            </p>
          </section>

          {/* ── 12 ── */}
          <section className={styles.section}>
            <h2>12. Governing Law & Dispute Resolution</h2>
            <p>
              These Terms are governed by the laws of the State of <strong>Florida, United States</strong>,
              without regard to its conflict-of-law provisions. Any dispute arising out of these Terms
              shall first be attempted to be resolved through good-faith negotiation. If unresolved
              within 30 days, disputes shall be submitted to binding arbitration in{" "}
              <strong>Lee County, Florida</strong> under the rules of the American Arbitration
              Association (AAA). You waive any right to a jury trial or class-action proceeding.
            </p>
          </section>

          {/* ── 13 ── */}
          <section className={styles.section}>
            <h2>13. Changes to These Terms</h2>
            <p>
              We may update these Terms at any time. When we do, we will revise the effective date at
              the top of this page. Continued use of our website or services after changes are posted
              constitutes your acceptance of the updated Terms.
            </p>
          </section>

          {/* ── 14 ── */}
          <section className={styles.section}>
            <h2>14. Contact</h2>
            <p>
              Questions about these Terms? Contact us at:
            </p>
            <address className={styles.address}>
              <strong>Specialist Crew LLC</strong><br />
              Fort Myers, Florida, USA<br />
              <a href="mailto:main@myspecialistcrew.com">main@myspecialistcrew.com</a><br />
              <a href="tel:+12397105099">+1 (239) 710-5099</a>
            </address>
          </section>

          {/* ── PRIVACY POLICY ── */}
          <div className={styles.divider} id="privacy" />

          <div className={styles.header} style={{ paddingTop: 0, paddingBottom: "1rem" }}>
            <span className={styles.eyebrow}>Legal</span>
            <h1 className={styles.title}>Privacy Policy</h1>
            <p className={styles.meta}>Effective date: {today}</p>
          </div>

          <p className={styles.intro}>
            Specialist Crew LLC respects your privacy. This Privacy Policy explains how we collect,
            use, and protect information when you visit <strong>myspecialistcrew.com</strong> or
            engage our services.
          </p>

          <section className={styles.section}>
            <h2>Information We Collect</h2>
            <ul>
              <li><strong>Contact information</strong> — name, email address, phone number, and
                company name submitted through our contact forms or lead funnel.</li>
              <li><strong>Usage data</strong> — pages visited, time on site, referral source, and
                device/browser type (collected via anonymized analytics).</li>
              <li><strong>Communications</strong> — messages you send us via email, WhatsApp, or our
                chatbot.</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2>How We Use Your Information</h2>
            <ul>
              <li>To respond to inquiries and provide the services you request.</li>
              <li>To send project updates, invoices, and relevant communications.</li>
              <li>To improve our website and service quality.</li>
              <li>To comply with legal obligations.</li>
            </ul>
            <p>
              We do <strong>not</strong> sell, rent, or trade your personal information to third
              parties. We may share data with trusted service providers (hosting, payment processors,
              analytics) strictly to operate our business, under confidentiality obligations.
            </p>
          </section>

          <section className={styles.section}>
            <h2>Cookies</h2>
            <p>
              Our website uses cookies and similar technologies to enhance your experience and analyze
              traffic. You may disable cookies in your browser settings; some features of the site may
              not function properly without them.
            </p>
          </section>

          <section className={styles.section}>
            <h2>Data Retention</h2>
            <p>
              We retain your information for as long as necessary to fulfill the purposes described in
              this policy, or as required by law. You may request deletion of your personal data at any
              time by contacting us.
            </p>
          </section>

          <section className={styles.section}>
            <h2>Your Rights</h2>
            <p>
              Depending on your location, you may have the right to access, correct, or delete your
              personal data; to restrict or object to certain processing; and to data portability.
              To exercise any of these rights, contact us at{" "}
              <a href="mailto:main@myspecialistcrew.com">main@myspecialistcrew.com</a>.
            </p>
          </section>

          <section className={styles.section}>
            <h2>Security</h2>
            <p>
              We implement industry-standard measures (HTTPS, encrypted storage, access controls) to
              protect your data. No method of transmission over the internet is 100% secure; we cannot
              guarantee absolute security but will notify you promptly in the event of a breach
              affecting your data.
            </p>
          </section>

          <section className={styles.section}>
            <h2>Contact</h2>
            <p>For privacy-related requests or questions:</p>
            <address className={styles.address}>
              <strong>Specialist Crew LLC</strong><br />
              <a href="mailto:main@myspecialistcrew.com">main@myspecialistcrew.com</a>
            </address>
          </section>

        </div>
      </main>

      <footer className={styles.footer}>
        <span>&copy; {new Date().getFullYear()} Specialist Crew LLC. All rights reserved.</span>
        <Link href="/">Back to home</Link>
      </footer>
    </div>
  );
}
