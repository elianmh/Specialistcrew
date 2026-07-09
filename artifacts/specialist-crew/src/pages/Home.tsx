import { useRef, useState } from "react";
import { Link } from "wouter";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Chatbot from "../components/Chatbot";
import styles from "../styles/page.module.css";
import footerLogo from "../assets/footer-logo.png";
import workDesktop from "../assets/work-desktop.mp4";
import workTablet from "../assets/work-tablet.mp4";
import workMobile from "../assets/work-mobile.mp4";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

// Valores iniciales para mover/escalar cada video dentro de su marco.
// scale: 1 = tamaño normal, >1 = acerca (zoom), <1 = aleja.
// x / y: desplazamiento en % (positivo = derecha/abajo, negativo = izquierda/arriba).
const DEFAULT_VIDEO_FIT = {
  desktop: { scale: 1, x: 0, y: 0 },
  tablet: { scale: 1, x: 0, y: 0 },
  mobile: { scale: 1, x: 0, y: 0 },
};

type VideoFit = { scale: number; x: number; y: number };
type VideoFitMap = { desktop: VideoFit; tablet: VideoFit; mobile: VideoFit };

function videoStyle(fit: VideoFit) {
  return {
    transform: `translate(${fit.x}%, ${fit.y}%) scale(${fit.scale})`,
  };
}

function VideoFitControls({
  fits,
  onChange,
}: {
  fits: VideoFitMap;
  onChange: (device: keyof VideoFitMap, key: keyof VideoFit, value: number) => void;
}) {
  const rows: { device: keyof VideoFitMap; label: string }[] = [
    { device: "desktop", label: "Desktop" },
    { device: "tablet", label: "Tablet" },
    { device: "mobile", label: "Mobile" },
  ];

  return (
    <div
      style={{
        position: "fixed",
        bottom: 20,
        right: 20,
        zIndex: 9999,
        background: "rgba(20,20,20,0.95)",
        color: "#fff",
        padding: "16px 18px",
        borderRadius: 12,
        fontFamily: "monospace",
        fontSize: 12,
        width: 300,
        boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
        border: "1px solid #f84125",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 10, color: "#f84125" }}>
        Ajustar videos (temporal)
      </div>
      {rows.map(({ device, label }) => {
        const fit = fits[device];
        return (
          <div key={device} style={{ marginBottom: 14 }}>
            <div style={{ marginBottom: 4, fontWeight: 700 }}>{label}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <span style={{ width: 45 }}>zoom</span>
              <input
                type="range"
                min={0.3}
                max={2}
                step={0.01}
                value={fit.scale}
                onChange={(e) => onChange(device, "scale", parseFloat(e.target.value))}
                style={{ flex: 1 }}
              />
              <span style={{ width: 36, textAlign: "right" }}>{fit.scale.toFixed(2)}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <span style={{ width: 45 }}>x</span>
              <input
                type="range"
                min={-100}
                max={100}
                step={1}
                value={fit.x}
                onChange={(e) => onChange(device, "x", parseFloat(e.target.value))}
                style={{ flex: 1 }}
              />
              <span style={{ width: 36, textAlign: "right" }}>{fit.x}</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 45 }}>y</span>
              <input
                type="range"
                min={-100}
                max={100}
                step={1}
                value={fit.y}
                onChange={(e) => onChange(device, "y", parseFloat(e.target.value))}
                style={{ flex: 1 }}
              />
              <span style={{ width: 36, textAlign: "right" }}>{fit.y}</span>
            </div>
          </div>
        );
      })}
      <div style={{ marginTop: 8, opacity: 0.7 }}>
        Copia estos valores y pásamelos para dejarlos fijos.
      </div>
    </div>
  );
}

export default function Home() {
  const container = useRef<HTMLDivElement>(null);
  const [videoFit, setVideoFit] = useState<VideoFitMap>(DEFAULT_VIDEO_FIT);

  const handleFitChange = (
    device: keyof VideoFitMap,
    key: keyof VideoFit,
    value: number
  ) => {
    setVideoFit((prev) => ({
      ...prev,
      [device]: { ...prev[device], [key]: value },
    }));
  };

  useGSAP(() => {
    const maskSpans = gsap.utils.toArray(`.${styles.maskLayer} .heroTitle span`);
    const solidSpans = gsap.utils.toArray(`.${styles.solidLayer} .heroTitle span`);

    maskSpans.forEach((span: any, i) => {
      gsap.from([span, solidSpans[i] as any], {
        y: 100,
        opacity: 0,
        duration: 1,
        delay: 0.2 + i * 0.1,
        ease: "power4.out",
      });
    });

    const bentoCards = gsap.utils.toArray(".bentoCard");
    bentoCards.forEach((card: any, i) => {
      gsap.fromTo(
        card,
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
    <main className={styles.container} ref={container}>
      <header className={styles.header}>
        <div className={styles.brandLogo}>Specialist Crew</div>
        <div className={styles.headerActions}>
          <div className={styles.authSplitBtn}>
            <Link href="/login" className={`${styles.authHalf} ${styles.authSignIn}`}>Sign in</Link>
            <span className={styles.authSlash}>/</span>
            <Link href="/signup" className={`${styles.authHalf} ${styles.authSignUp}`}>Sign up</Link>
          </div>
          <a href="mailto:mainscl@specialistcrewllc.com" className={styles.actionBtn}>Contact</a>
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

          <div className={styles.maskLayer}>
            <div className={styles.logoWrapper}>
              <h1 className={`${styles.massiveTitle} heroTitle`}>
                <span>We engineer</span>
                <span className={styles.whiteText}>Unfair</span>
                <span>Digital</span>
                <span>Advantages.</span>
              </h1>
            </div>
          </div>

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
            <div className={styles.bentoDesc}>Enterprise-grade protection. Rate limiting, DDoS mitigation, and robust authentication built-in.</div>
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
            <div className={styles.bentoDesc}>Relational databases with Drizzle ORM ready to handle massive traffic spikes without breaking a sweat.</div>
          </div>
        </div>
      </section>

      <section className={styles.storySection}>
        <div className={styles.storyContent}>
          <h2 className={styles.sectionTitle}>The Story</h2>
          <p className={styles.storyText}>
            Forged in an environment where everyday limitations demanded hyper-creative solutions, I learned early on that relentless innovation is the only way to overcome unthinkable challenges. This survival-driven ingenuity is the core of Specialist Crew. I applied this exact mindset to digital engineering, combining raw problem-solving with the deep technical fundamentals I acquired as an Electronics Engineer over the past 5+ years. As a freelancer and entrepreneur, I've architected and launched over 10 proprietary systems across various industries. Today, I don't work alone. I lead an elite unit of 4 highly skilled specialists across different technical fields. Together, we don't just build websites—we engineer ruthless, unfair advantages for our clients.
          </p>
          <img src={footerLogo} alt="Specialist Crew" className={styles.storyLogo} />
        </div>
      </section>

      <section className={styles.portfolioSection}>
        <h2 className={styles.sectionTitleCenter}>Featured Work</h2>
        <p className={styles.sectionSubtitle}>Web applications adapted to every screen.</p>

        <div className={styles.devicesGrid}>
          <div className={styles.deviceWrapper}>
            <div className={`${styles.device} ${styles.macbook}`}>
              <div className={styles.screen}>
                <video
                  src={workDesktop}
                  className={styles.deviceVideo}
                  style={videoStyle(videoFit.desktop)}
                  autoPlay
                  loop
                  muted
                  playsInline
                />
              </div>
              <div className={styles.macbookBase}></div>
            </div>
            <h3 className={styles.deviceLabel}>Desktop Experience</h3>
          </div>

          <div className={styles.deviceWrapper}>
            <div className={`${styles.device} ${styles.ipad}`}>
              <div className={styles.screen}>
                <video
                  src={workTablet}
                  className={styles.deviceVideo}
                  style={videoStyle(videoFit.tablet)}
                  autoPlay
                  loop
                  muted
                  playsInline
                />
              </div>
            </div>
            <h3 className={styles.deviceLabel}>Tablet Interface</h3>
          </div>

          <div className={styles.deviceWrapper}>
            <div className={`${styles.device} ${styles.iphone}`}>
              <div className={styles.iphoneNotch}></div>
              <div className={styles.screen}>
                <video
                  src={workMobile}
                  className={styles.deviceVideo}
                  style={videoStyle(videoFit.mobile)}
                  autoPlay
                  loop
                  muted
                  playsInline
                />
              </div>
            </div>
            <h3 className={styles.deviceLabel}>Mobile Optimized</h3>
          </div>
        </div>
      </section>

      <section className={styles.chatSection}>
        <h2 className={styles.chatTitle}>Explore Your Idea</h2>
        <p className={styles.chatSubtitle}>Chat with our AI consultant to build your perfect quote.</p>
        <Chatbot />
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerContent}>
          <div
            className={styles.doorContainer}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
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

          <div className={styles.footerLinksWrapper}>
            <a href="mailto:mainscl@specialistcrewllc.com" className={styles.footerMail}>
              mainscl@specialistcrewllc.com
            </a>

            <div className={styles.footerGrid}>
              <div className={styles.footerCol}>
                <h4>Socials</h4>
                <a href="https://www.instagram.com/sc_emh/" target="_blank" rel="noopener noreferrer">Instagram</a>
                <a href="#">X (Twitter)</a>
                <a href="#">LinkedIn</a>
                <a href="https://github.com/elianmh/" target="_blank" rel="noopener noreferrer">GitHub</a>
              </div>
              <div className={styles.footerCol}>
                <h4>Menu</h4>
                <Link href="/portal">Client Portal</Link>
                <a href="#services">Services</a>
                <a href="#story">Our Story</a>
                <a href="#portfolio">Work</a>
              </div>
              <div className={styles.footerCol}>
                <h4>Legal</h4>
                <a href="#">Terms & Conditions</a>
                <a href="#">Privacy Policy</a>
                <a href="#">Cookie Policy</a>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <div>&copy; 2026 Specialist Crew. All rights reserved.</div>
          <div>Scroll to explore</div>
        </div>
      </footer>

      <VideoFitControls fits={videoFit} onChange={handleFitChange} />
    </main>
  );
}
