"use client";

import { useRef } from "react";
import styles from "./page.module.css";
import Link from "next/link";
import Image from "next/image";
import Script from "next/script";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Chatbot from "../components/Chatbot";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

export default function Home() {
  const container = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    // Hero title animation on load - sync both layers
    const maskSpans = gsap.utils.toArray(`.${styles.maskLayer} .heroTitle span`);
    const solidSpans = gsap.utils.toArray(`.${styles.solidLayer} .heroTitle span`);
    
    maskSpans.forEach((span: any, i) => {
      gsap.from([span, solidSpans[i] as any], {
        y: 100,
        opacity: 0,
        duration: 1,
        delay: 0.2 + (i * 0.1),
        ease: "power4.out",
      });
    });

    // Services assembly animation on scroll
    const bentoCards = gsap.utils.toArray(".bentoCard");
    bentoCards.forEach((card: any, i) => {
      gsap.fromTo(card, 
        { opacity: 0, x: i % 2 === 0 ? -300 : 300, y: 50 },
        {
          scrollTrigger: {
            trigger: card,
            start: "top 90%",
            end: "top 50%",
            scrub: 1,
          },
          opacity: 1,
          x: 0,
          y: 0,
        }
      );
    });
      
  }, { scope: container });

  return (
    <>
      <Script id="json-ld" type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "ProfessionalService",
        "name": "Specialist Crew",
        "url": "https://specialistcrew.com",
        "description": "We build premium digital experiences.",
        "address": {
          "@type": "PostalAddress",
          "addressLocality": "Digital",
          "addressCountry": "US"
        }
      })}} />
      <main className={styles.container} ref={container}>
        <header className={styles.header}>
        <div className={styles.brandLogo}>Specialist Crew</div>
        <div className={styles.headerActions}>
          <div className={styles.authSplitBtn}>
            <Link href="/login" className={`${styles.authHalf} ${styles.authSignIn}`}>Sign in</Link>
            <span className={styles.authSlash}>/</span>
            <Link href="/register" className={`${styles.authHalf} ${styles.authSignUp}`}>Sign up</Link>
          </div>
          <Link href="mailto:hello@specialistcrew.com" className={styles.actionBtn}>Contact</Link>
          <button className={styles.menuBtn}>Menu</button>
        </div>
      </header>

      <section className={`${styles.hero} hero`}>
        <div className={styles.videoMaskWrapper}>
          <video 
            className={styles.heroBgVideo} 
            src="/smoke-video.mp4" 
            autoPlay 
            loop 
            muted 
            playsInline
          />
          
          {/* Layer 1: Mask Layer that cuts holes in the white background to show video */}
          <div className={styles.maskLayer}>
            <div className={styles.logoWrapper}>
              <h1 className={`${styles.massiveTitle} heroTitle`}>
                <span>We engineer</span>
                <span className={styles.whiteText}>Unfair</span> {/* Blends to white so video is hidden here */}
                <span>Digital</span>
                <span>Advantages.</span>
              </h1>
            </div>
          </div>

          {/* Layer 2: Solid Layer that places solid colors over the hidden holes */}
          <div className={styles.solidLayer}>
            <div className={styles.logoWrapper}>
              <h1 className={`${styles.massiveTitle} heroTitle`}>
                <span className={styles.transparentText}>We engineer</span>
                <span className={styles.accent}>Unfair</span>
                <span className={styles.transparentText}>Digital</span>
                <span className={styles.transparentText}>Advantages.</span>
              </h1>
            </div>
          </div>
        </div>
      </section>

      <section className={`${styles.servicesSection} servicesSection`}>
        <div className={`${styles.servicesText} servicesText`}>
          Bringing ideas<br />to reality.
        </div>
        
        <div className={styles.bentoGrid}>
          <div className={`${styles.bentoCard} ${styles.c1} bentoCard`}>
            <div className={styles.bentoTitle}>Next.js Architecture</div>
            <div className={styles.bentoDesc}>Server-side rendering for lightning-fast load times and unmatched SEO performance. We build on the modern web stack.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c2} bentoCard`}>
            <div className={styles.bentoTitle}>Local SEO Dominance</div>
            <div className={styles.bentoDesc}>Dominate local search results. We optimize your digital presence to capture high-intent customers right in your area.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c3} bentoCard`}>
            <div className={styles.bentoTitle}>Bulletproof Security</div>
            <div className={styles.bentoDesc}>Enterprise-grade protection. Rate limiting, DDoS mitigation, and robust NextAuth authentication built-in.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c4} bentoCard`}>
            <div className={styles.bentoTitle}>API Integrations</div>
            <div className={styles.bentoDesc}>Seamlessly connect with CRMs, payment gateways (Stripe), and any third-party API your business relies on.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c5} bentoCard`}>
            <div className={styles.bentoTitle}>Conversion Rate Optimization</div>
            <div className={styles.bentoDesc}>Data-driven UI/UX decisions designed exclusively to turn visitors into paying clients through psychological triggers.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c6} bentoCard`}>
            <div className={styles.bentoTitle}>Brutalist Aesthetics</div>
            <div className={styles.bentoDesc}>Stand out with bold, high-contrast, unapologetic design that commands attention and stays in memory.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c7} bentoCard`}>
            <div className={styles.bentoTitle}>Interaction Design</div>
            <div className={styles.bentoDesc}>Fluid GSAP micro-animations and scroll transitions that make your digital presence feel alive and premium.</div>
          </div>
          <div className={`${styles.bentoCard} ${styles.c8} bentoCard`}>
            <div className={styles.bentoTitle}>Scalable Database</div>
            <div className={styles.bentoDesc}>Relational databases with Prisma ORM ready to handle massive traffic spikes without breaking a sweat.</div>
          </div>
        </div>
      </section>

      {/* Story / About Section */}
      <section className={styles.storySection}>
        <div className={styles.storyContent}>
          <h2 className={styles.sectionTitle}>The Story</h2>
          <p className={styles.storyText}>
            Forged in an environment where everyday limitations demanded hyper-creative solutions, I learned early on that relentless innovation is the only way to overcome unthinkable challenges. This survival-driven ingenuity is the core of Specialist Crew. I applied this exact mindset to digital engineering, combining raw problem-solving with the deep technical fundamentals I acquired as an Electronics Engineer over the past 5+ years. As a freelancer and entrepreneur, I've architected and launched over 10 proprietary systems across various industries. Today, I don't work alone. I lead an elite unit of 4 highly skilled specialists across different technical fields. Together, we don't just build websites—we engineer ruthless, unfair advantages for our clients.
          </p>
        </div>
      </section>

      {/* Portfolio Gallery Section */}
      <section className={styles.portfolioSection}>
        <h2 className={styles.sectionTitleCenter}>Featured Work</h2>
        <p className={styles.sectionSubtitle}>Web applications adapted to every screen.</p>
        
        <div className={styles.devicesGrid}>
          {/* MacBook Mockup */}
          <div className={styles.deviceWrapper}>
            <div className={`${styles.device} ${styles.macbook}`}>
              <div className={styles.screen}>
                <Image 
                  src="/desktop.png" 
                  alt="Desktop App Preview" 
                  fill 
                  style={{ objectFit: "cover", objectPosition: "top center" }} 
                  sizes="(max-width: 768px) 100vw, 600px"
                />
              </div>
              <div className={styles.macbookBase}></div>
            </div>
            <h3 className={styles.deviceLabel}>Desktop Experience</h3>
          </div>

          {/* iPad Mockup */}
          <div className={styles.deviceWrapper}>
            <div className={`${styles.device} ${styles.ipad}`}>
              <div className={styles.screen}>
                <Image 
                  src="/tablet.png" 
                  alt="Tablet App Preview" 
                  fill 
                  style={{ objectFit: "cover", objectPosition: "top center" }} 
                  sizes="(max-width: 768px) 100vw, 350px"
                />
              </div>
            </div>
            <h3 className={styles.deviceLabel}>Tablet Interface</h3>
          </div>

          {/* iPhone Mockup */}
          <div className={styles.deviceWrapper}>
            <div className={`${styles.device} ${styles.iphone}`}>
              <div className={styles.iphoneNotch}></div>
              <div className={styles.screen}>
                <Image 
                  src="/mobile.png" 
                  alt="Mobile App Preview" 
                  fill 
                  style={{ objectFit: "cover", objectPosition: "top center" }} 
                  sizes="(max-width: 768px) 100vw, 250px"
                />
              </div>
            </div>
            <h3 className={styles.deviceLabel}>Mobile Optimized</h3>
          </div>
        </div>
      </section>

      {/* Explore Your Idea Section */}
      <section className={styles.chatSection}>
        <h2 className={styles.chatTitle}>Explore Your Idea</h2>
        <p className={styles.chatSubtitle}>Chat with our AI consultant to build your perfect quote.</p>
        <Chatbot />
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerContent}>
          
          {/* Left Side: CSS Open Door Graphic in 3D */}
          <div 
            className={styles.doorContainer} 
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <div className={styles.doorFrame}>
              <div className={styles.doorInside}></div>
              <div className={styles.doorLeaf}>
                <div className={styles.doorFront}>
                  <div className={styles.doorKnobFront}></div>
                </div>
                <div className={styles.doorBack}>
                  <div className={styles.doorKnobBack}></div>
                </div>
                <div className={styles.doorEdgeRight}></div>
                <div className={styles.doorEdgeTop}></div>
              </div>
            </div>
            <div className={styles.doorText}>Step inside</div>
          </div>

          {/* Right Side: Links & Mail */}
          <div className={styles.footerLinksWrapper}>
            <Link href="mailto:hello@specialistcrew.com" className={styles.footerMail}>
              hello@specialistcrew.com
            </Link>
            
            <div className={styles.footerGrid}>
              <div className={styles.footerCol}>
                <h4>Socials</h4>
                <Link href="#">Instagram</Link>
                <Link href="#">X (Twitter)</Link>
                <Link href="#">LinkedIn</Link>
                <Link href="#">GitHub</Link>
              </div>
              <div className={styles.footerCol}>
                <h4>Menu</h4>
                <Link href="/portal">Client Portal</Link>
                <Link href="#services">Services</Link>
                <Link href="#story">Our Story</Link>
                <Link href="#portfolio">Work</Link>
              </div>
              <div className={styles.footerCol}>
                <h4>Legal</h4>
                <Link href="#">Terms & Conditions</Link>
                <Link href="#">Privacy Policy</Link>
                <Link href="#">Cookie Policy</Link>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <div>&copy; 2026 Specialist Crew. All rights reserved.</div>
          <div>Scroll to explore</div>
        </div>
      </footer>
      </main>
    </>
  );
}
