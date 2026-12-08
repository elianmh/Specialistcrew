import { useEffect, useRef, type KeyboardEvent } from "react";
import { Link } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import styles from "../styles/pricing.module.css";

const BASE = import.meta.env.BASE_URL || "/";
const imgPath = (file: string) => `${BASE}pricing/ejemplos/${file}`;

const WHATSAPP_URL = `https://wa.me/12397105099?text=${encodeURIComponent(
  "Hola Specialist Crew, vi los planes en la página de precios y me gustaría agendar una llamada de 15 minutos.",
)}`;

type CampaignResult = {
  name: string;
  value: number;
  unit: string;
  spend: number;
};

const CAMPAIGN_RESULTS: CampaignResult[] = [
  { name: "Pérgolas y patios", value: 297, unit: "resultados", spend: 1700 },
  { name: "Joyería local", value: 164, unit: "leads", spend: 800 },
  { name: "HVAC", value: 47, unit: "leads", spend: 1400 },
  { name: "Piscinas", value: 38, unit: "leads", spend: 1180 },
];

const MAX_RESULT = Math.max(...CAMPAIGN_RESULTS.map((r) => r.value));

type GalleryItem = {
  href: string;
  src: string;
  alt: string;
  caption: string;
};

function ScreenshotGallery({
  items,
  single = false,
}: {
  items: GalleryItem[];
  single?: boolean;
}) {
  const galRef = useRef<HTMLDivElement>(null);

  const scrollBySlide = (direction: number) => {
    const el = galRef.current;
    if (!el) return;
    const fig = el.querySelector("figure");
    const width = (fig?.offsetWidth ?? 320) + 14;
    el.scrollBy({ left: width * direction, behavior: "smooth" });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      scrollBySlide(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      scrollBySlide(-1);
    }
  };

  return (
    <div>
      <div
        ref={galRef}
        className={`${styles.gal} ${single ? styles.galOne : ""}`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        {items.map((item) => (
          <figure key={item.src}>
            <a
              className={styles.shot}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              <img src={item.src} alt={item.alt} />
            </a>
            <figcaption>{item.caption}</figcaption>
          </figure>
        ))}
      </div>
      {!single && (
        <div className={styles.galnav}>
          <button
            type="button"
            onClick={() => scrollBySlide(-1)}
            aria-label="Anterior"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => scrollBySlide(1)}
            aria-label="Siguiente"
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

const AD_GALLERY: GalleryItem[] = [
  {
    href: "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=pergola&search_type=keyword_unordered&media_type=all",
    src: imgPath("adlib-pergola.jpg"),
    alt: "Anuncios activos de pérgolas en la Biblioteca de Anuncios de Meta",
    caption: "Pérgolas: más de 5,000 anuncios activos en EE. UU.",
  },
  {
    href: "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=fence%20installation&search_type=keyword_unordered&media_type=all",
    src: imgPath("adlib-fence.jpg"),
    alt: "Anuncios activos de instalación de cercas",
    caption: "Cercas: empresas con fotos de obras y botón para pedir cita.",
  },
  {
    href: "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=pool%20builder&search_type=keyword_unordered&media_type=all",
    src: imgPath("adlib-pool.jpg"),
    alt: "Anuncios activos de constructores de piscinas",
    caption: "Piscinas: fotos de noche y video del trabajo terminado.",
  },
  {
    href: "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=roof%20replacement&search_type=keyword_unordered&media_type=all",
    src: imgPath("adlib-roofing.jpg"),
    alt: "Anuncios activos de cambio de techo",
    caption:
      "Techos: el dueño hablando a cámara desde su camioneta, con precio claro.",
  },
];

const LANDING_GALLERY: GalleryItem[] = [
  {
    href: "https://www.leaffilter.com/",
    src: imgPath("leaffilter.jpg"),
    alt: "Portada de LeafFilter con campo de código postal y botón de estimado",
    caption: "LeafFilter: una frase, un campo y un botón naranja.",
  },
  {
    href: "https://www.acquisition.com/",
    src: imgPath("vsl-acquisition.jpg"),
    alt: "Portada de Acquisition.com con un título y un solo botón",
    caption: "Acquisition.com: una pregunta, una promesa y un botón.",
  },
];

const WHATSAPP_GALLERY: GalleryItem[] = [
  {
    href: "https://respond.io/ai-agents",
    src: imgPath("whatsapp-ai.jpg"),
    alt: "Página de agentes de IA de respond.io para WhatsApp, Instagram y Facebook",
    caption:
      "respond.io: empresas grandes ya usan agentes de IA que califican clientes y actualizan el CRM en WhatsApp, Instagram y Facebook.",
  },
];

const CRM_GALLERY: GalleryItem[] = [
  {
    href: "https://www.gohighlevel.com/",
    src: imgPath("highlevel.jpg"),
    alt: "Panel de HighLevel con reseñas, contactos, oportunidades y reportes",
    caption:
      "HighLevel: contactos, conversaciones, citas, reseñas y reportes en un solo lugar.",
  },
  {
    href: "https://www.hubspot.com/products/crm",
    src: imgPath("hubspot-crm.jpg"),
    alt: "Ficha de contacto en HubSpot CRM con resumen por IA",
    caption:
      "HubSpot: la ficha de cada cliente, con notas, llamadas y resumen por IA.",
  },
];

export default function Pricing() {
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <div className={styles.page} lang="es">
      <Seo
        title="Planes y Precios | Specialist Crew"
        description="Planes mensuales todo incluido para negocios de servicio: anuncios en Meta, landing con video, CRM, agente de WhatsApp con IA y reseñas de Google."
        path="/pricing"
        lang="es"
      />

      {/* Top site nav */}
      <nav className={styles.topNav} aria-label="Navegación principal">
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <div className={styles.navRight}>
          <Link href="/" className={styles.navBack}>
            ← Volver al inicio
          </Link>
          <Link href="/contact" className={styles.navCta}>
            Agendar llamada
          </Link>
        </div>
      </nav>

      {/* Hero with interactive 5-stop route */}
      <header className={`${styles.band} ${styles.hero}`}>
        <div className={styles.wrap}>
          <span className={styles.eyebrow}>Planes y Precios · Todo Incluido</span>
          <h1>Un sistema que trae clientes nuevos a tu negocio cada mes</h1>
          <p className={styles.lead}>
            Anuncios, página de ventas, CRM, inteligencia artificial y seguimiento,
            todo armado y manejado por nosotros. Un solo pago al mes, con los
            anuncios incluidos.
          </p>
          <div className={styles.priceStrip}>
            <span className={styles.chip}>
              Arranque <b>$3,000/mes</b>
            </span>
            <span className={styles.chip}>
              Completo <b>desde $5,000/mes</b>
            </span>
            <span className={styles.chip}>Primer mes sin contrato</span>
          </div>

          <div className={styles.route} aria-label="El camino de cada cliente">
            <span className={styles.token} aria-hidden="true" />
            <a className={`${styles.stop} ${styles.stopHot}`} href="#anuncios">
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" />
                  <path d="M16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14" />
                </svg>
              </div>
              <div>
                <h3>Lo ven</h3>
                <span>Anuncios en Meta</span>
              </div>
            </a>

            <a className={styles.stop} href="#landing">
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="14" rx="2" />
                  <path d="M10 9l5 2.5-5 2.5z" />
                  <path d="M8 21h8" />
                </svg>
              </div>
              <div>
                <h3>Se convencen</h3>
                <span>Landing con video</span>
              </div>
            </a>

            <a className={styles.stop} href="#whatsapp">
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20l1.5-4A8 8 0 1 1 9 19.5z" />
                  <path d="M9 10h6M9 13h4" />
                </svg>
              </div>
              <div>
                <h3>Escriben</h3>
                <span>Agente de WhatsApp con IA</span>
              </div>
            </a>

            <a className={styles.stop} href="#crm">
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="5" height="16" rx="1" />
                  <rect x="10" y="4" width="5" height="11" rx="1" />
                  <rect x="17" y="4" width="4" height="7" rx="1" />
                </svg>
              </div>
              <div>
                <h3>No se pierden</h3>
                <span>CRM y seguimiento</span>
              </div>
            </a>

            <a className={styles.stop} href="#resenas">
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
                </svg>
              </div>
              <div>
                <h3>Te recomiendan</h3>
                <span>Google y reseñas</span>
              </div>
            </a>
          </div>
        </div>
      </header>

      {/* Sticky section nav */}
      <nav className={styles.sectionNav} aria-label="Secciones">
        <a href="#anuncios">Anuncios</a>
        <a href="#landing">Landing y VSL</a>
        <a href="#whatsapp">WhatsApp con IA</a>
        <a href="#crm">CRM</a>
        <a href="#resenas">Reseñas</a>
        <a href="#planes">Planes</a>
        <a href="#resultados">Resultados</a>
        <a href="#empezar">Cómo empezamos</a>
      </nav>

      {/* 5 Services */}
      <main className={styles.bandMain}>
        <div className={styles.wrap}>
          <section className={styles.svc} id="anuncios">
            <div>
              <span className={styles.num}>1</span>
              <h2>Anuncios en Facebook e Instagram</h2>
              <p>
                Ponemos tus trabajos delante de dueños de casa de tu zona que
                todavía no te conocen. Con 3 o 4 videos buenos y pauta, en vez de
                10 publicaciones que ven siempre los mismos seguidores.
              </p>
              <ul>
                <li>
                  Un anuncio por servicio (cercas, pérgolas, piscinas, paneles,
                  techos…)
                </li>
                <li>Solo en las ciudades donde trabajas</li>
                <li>Con tus propios videos y fotos de obras reales</li>
              </ul>
              <div className={styles.what}>
                <b>Lo que ves a la derecha</b>
                Anuncios activos de empresas de tu rubro en la Biblioteca de
                Anuncios de Meta, que es pública: cualquiera puede ver qué anuncios
                corre cada empresa. Así trabaja hoy la competencia que crece.
              </div>
            </div>
            <ScreenshotGallery items={AD_GALLERY} />
          </section>

          <section className={styles.svc} id="landing">
            <div>
              <span className={styles.num}>2</span>
              <h2>Landing page de ventas con VSL</h2>
              <p>
                El anuncio no manda a la gente a tu Instagram ni a una web con mil
                cosas. La manda a una sola página hecha para un servicio, con un
                video corto que explica por qué escogerte (eso es el VSL,{" "}
                <i>video sales letter</i>) y un solo botón: pedir el estimado.
              </p>
              <ul>
                <li>
                  Un título que dice el resultado, no el nombre de la empresa
                </li>
                <li>Video de 1 a 3 minutos tuyo o de tus obras</li>
                <li>Formulario corto: código postal, servicio y teléfono</li>
              </ul>
              <div className={styles.what}>
                <b>Lo que ves a la derecha</b>
                LeafFilter, una de las empresas de canaletas más grandes de EE. UU.:
                la portada pide solo el código postal. Acquisition.com: un título
                grande y un solo botón.
              </div>
            </div>
            <ScreenshotGallery items={LANDING_GALLERY} />
          </section>

          <section className={styles.svc} id="whatsapp">
            <div>
              <span className={styles.num}>3</span>
              <h2>Agente de WhatsApp con IA</h2>
              <p>
                Contesta al momento, a cualquier hora y en español o inglés.
                Pregunta lo que tú preguntarías (servicio, zona, medidas, fotos,
                para cuándo) y agenda la visita. Tú solo recibes a la gente que ya
                está lista.
              </p>
              <div className={styles.chat} aria-label="Conversación de ejemplo">
                <div className={`${styles.msg} ${styles.msgIn}`}>
                  Hola, vi su anuncio. ¿Cuánto cuesta una cerca de aluminio?
                  <small>Cliente · 9:42 p. m.</small>
                </div>
                <div className={`${styles.msg} ${styles.msgOut}`}>
                  ¡Hola! Con gusto te ayudo. ¿En qué ciudad es y cuántos pies
                  lineales más o menos necesitas?
                  <small>Agente IA · 9:42 p. m.</small>
                </div>
                <div className={`${styles.msg} ${styles.msgIn}`}>
                  Cape Coral, como 120 pies.
                  <small>Cliente · 9:44 p. m.</small>
                </div>
                <div className={`${styles.msg} ${styles.msgOut}`}>
                  Perfecto. Para darte el precio exacto pasamos a medir sin costo.
                  ¿Te queda bien el jueves en la mañana o el viernes en la tarde?
                  <small>Agente IA · 9:44 p. m.</small>
                </div>
              </div>
              <p className={styles.note} style={{ marginTop: 8 }}>
                Conversación de ejemplo, escrita para mostrar cómo funciona.
              </p>
            </div>
            <ScreenshotGallery items={WHATSAPP_GALLERY} single />
          </section>

          <section className={styles.svc} id="crm">
            <div>
              <span className={styles.num}>4</span>
              <h2>CRM y seguimiento automático</h2>
              <p>
                Cada persona que escribe queda guardada con su estimado, su
                cotización y si pagó o no. Si pidió precio y no contestó, le llega
                un recordatorio a los 2, 5 y 10 días. Nadie se te olvida.
              </p>
              <ul>
                <li>Aviso al momento cuando entra alguien nuevo</li>
                <li>Todo en un tablero: nuevo, visitado, cotizado, cerrado</li>
                <li>
                  Reporte mensual: cuántos escribieron, cuánto costó cada uno y
                  cuántos cerraron
                </li>
              </ul>
              <div className={styles.what}>
                <b>Lo que ves a la derecha</b>
                HubSpot y HighLevel, los CRM que usan miles de empresas. Te
                montamos el sistema y lo dejamos funcionando con tus servicios.
              </div>
            </div>
            <ScreenshotGallery items={CRM_GALLERY} />
          </section>

          <section className={styles.svc} id="resenas">
            <div>
              <span className={styles.num}>5</span>
              <h2>Google y reseñas</h2>
              <p>
                Cuando alguien ve tu anuncio, lo próximo que hace es buscarte en
                Google. Dejamos tu ficha de Google completa y armamos el sistema
                para que cada cliente contento deje su reseña.
              </p>
              <ul>
                <li>
                  Ficha de Google con categoría, servicios, zona, fotos y horario
                </li>
                <li>
                  Mismo nombre, teléfono y dirección en Google, Instagram, Facebook
                  y la web
                </li>
                <li>Pedido de reseña automático al terminar cada trabajo</li>
              </ul>
            </div>
            <div>
              <div
                className={styles.chat}
                aria-label="Mensaje de ejemplo para pedir reseña"
              >
                <div className={`${styles.msg} ${styles.msgOut}`}>
                  ¡Hola María! Gracias por confiar en nosotros con tu cerca. Si
                  quedaste contenta, ¿nos ayudas con una reseña de 30 segundos?
                  Aquí está el link directo a Google 👉 g.page/tu-negocio/review
                  <small>
                    Se envía solo, 1 día después de terminar · 10:00 a. m.
                  </small>
                </div>
                <div className={`${styles.msg} ${styles.msgIn}`}>
                  ¡Claro! Quedó preciosa ⭐⭐⭐⭐⭐
                  <small>Cliente · 10:21 a. m.</small>
                </div>
              </div>
              <p className={styles.note} style={{ marginTop: 8 }}>
                Mensaje de ejemplo.
              </p>
              <div className={styles.what}>
                <b>Por qué importa</b>
                Entre dos empresas que aparecen juntas en Google, la gente llama
                primero a la que tiene más reseñas y más recientes.
              </div>
            </div>
          </section>

          <p className={styles.disc}>
            Las capturas de esta página son de páginas públicas de otras empresas
            (Biblioteca de Anuncios de Meta, LeafFilter, Acquisition.com,
            respond.io, HubSpot y HighLevel), tomadas el 8 de diciembre de 2026
            solo para mostrar a qué nos referimos con cada servicio. No son
            clientes nuestros. Toca cualquier imagen para abrir la fuente.
          </p>
        </div>
      </main>

      {/* Plans */}
      <section className={`${styles.band} ${styles.plans} ${styles.anchorTarget}`} id="planes">
        <div className={styles.wrap}>
          <h2>Tres planes, todo incluido</h2>
          <p className={styles.plansSub}>
            Un solo pago al mes. Los anuncios de Meta, el montaje de la IA, el CRM
            y el flujo de trabajo ya van dentro. No pagas nada aparte a Meta ni te
            preocupas por tarjetas o cuentas.
          </p>

          <div className={styles.pgrid}>
            <div className={styles.plan}>
              <span className={styles.planTag}>Para empezar</span>
              <h3>Arranque</h3>
              <div className={styles.amt}>
                $3,000 <small>al mes</small>
              </div>
              <p className={styles.planFor}>
                Para el negocio que quiere clientes nuevos de forma constante.
              </p>
              <ul>
                <li>Anuncios en Meta, con la inversión incluida</li>
                <li>CRM con cada contacto guardado</li>
                <li>Contactos filtrados a tu WhatsApp y aviso al momento</li>
                <li>Ficha de Google y sistema de reseñas</li>
                <li>Reporte mensual</li>
              </ul>
              <div className={styles.planFree}>El primer mes va sin contrato.</div>
            </div>

            <div className={`${styles.plan} ${styles.planStar}`}>
              <span className={styles.planTag}>El más completo</span>
              <h3>Programa Completo</h3>
              <div className={styles.amt}>
                $5,000 <small>desde, al mes</small>
              </div>
              <p className={styles.planFor}>
                Para el que tiene volumen y no da abasto para contestar y dar
                seguimiento.
              </p>
              <ul>
                <li>Todo lo del plan Arranque</li>
                <li className={styles.plus}>
                  Más inversión en anuncios, más servicios y más zonas
                </li>
                <li className={styles.plus}>Agente de WhatsApp con IA</li>
                <li className={styles.plus}>
                  Seguimiento automático a los 2, 5 y 10 días
                </li>
                <li className={styles.plus}>Landing page de ventas con VSL</li>
                <li className={styles.plus}>
                  Reseñas automáticas y contenido programado
                </li>
              </ul>
              <div className={styles.planFree}>El primer mes va sin contrato.</div>
            </div>

            <div className={styles.plan}>
              <span className={styles.planTag}>Trabajos grandes</span>
              <h3>A la medida</h3>
              <div className={styles.amt}>
                +$5,000 <small>al mes</small>
              </div>
              <p className={styles.planFor}>
                Para rubros donde un solo trabajo deja mucho dinero: techos,
                piscinas, remodelación, construcción, o empresas con varias zonas.
              </p>
              <ul>
                <li>Todo lo del Programa Completo</li>
                <li className={styles.plus}>
                  Inversión en anuncios más alta, según lo que vale cada trabajo
                </li>
                <li className={styles.plus}>
                  Agente de voz que contesta llamadas
                </li>
                <li className={styles.plus}>
                  Web completa, varias landings y videos cada mes
                </li>
              </ul>
              <div className={styles.planFree}>
                El precio se arma según tu industria y tu ticket promedio.
              </div>
            </div>
          </div>

          <div className={styles.fund}>
            <p className={styles.fundText}>
              <b>Cómo se usa tu pago del mes.</b> Es un solo fondo. Cuánto va a
              anuncios y cuánto a lo demás (montaje, IA, CRM, contenido, landing)
              depende de lo que necesite tu negocio ese mes. Lo repartimos según
              lo que se usa y lo ves en el reporte.
            </p>
            <div>
              <div className={styles.bar} aria-label="Ejemplo de reparto del fondo">
                <div className={styles.barAds}>Anuncios en Meta</div>
                <div className={styles.barSys}>Sistemas, IA y contenido</div>
              </div>
              <p className={styles.fundNote}>
                Ilustración: el reparto cambia cada mes según el trabajo.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Extras */}
      <section className={`${styles.band} ${styles.bandWhite} ${styles.anchorTarget}`} id="extras">
        <div className={styles.wrap}>
          <h2>Extras que se meten dentro de cualquier plan</h2>
          <p className={styles.note} style={{ marginTop: 10 }}>
            Se suman al plan que escojas. El precio depende del alcance.
          </p>
          <div className={styles.extras}>
            <div>
              Landing page con VSL
              <span>Incluida en el Programa Completo</span>
            </div>
            <div>
              Página web
              <span>Nueva o actualizar la que tienes</span>
            </div>
            <div>
              Agente de voz
              <span>Contesta llamadas y agenda</span>
            </div>
            <div>
              WhatsApp con IA
              <span>Para el plan Arranque</span>
            </div>
            <div>
              Edición de videos
              <span>Reels para anuncios y redes</span>
            </div>
            <div>
              Contenido programado
              <span>Publicaciones constantes</span>
            </div>
          </div>
        </div>
      </section>

      {/* 30-day Results */}
      <section className={`${styles.band} ${styles.bandSurface} ${styles.anchorTarget}`} id="resultados">
        <div className={styles.wrap}>
          <h2>Lo que han dado campañas nuestras de 30 días</h2>
          <p style={{ marginTop: 12, maxWidth: 720, color: "#374151" }}>
            Resultados publicados en myspecialistcrew.com, sin nombres de clientes.
            Son ejemplos de lo que hemos hecho, no una garantía: cada negocio y
            cada zona es distinto.
          </p>
          <div className={styles.res}>
            {CAMPAIGN_RESULTS.map((row) => (
              <div className={styles.row} key={row.name}>
                <b>{row.name}</b>
                <div className={styles.track}>
                  <div
                    className={styles.fill}
                    style={{
                      width: `${Math.max((row.value / MAX_RESULT) * 100, 12)}%`,
                    }}
                  >
                    {row.value}
                  </div>
                </div>
                <div className={styles.cpl}>
                  ${row.spend.toLocaleString("en-US")} · $
                  {(row.spend / row.value).toFixed(2)} c/u
                </div>
              </div>
            ))}
            <p className={styles.note}>
              Número de resultados o leads en 30 días · inversión en anuncios ·
              costo por cada uno.
            </p>
          </div>
        </div>
      </section>

      {/* How we start */}
      <section className={`${styles.band} ${styles.bandWhite} ${styles.anchorTarget}`} id="empezar">
        <div className={styles.wrap}>
          <h2>Cómo empezamos</h2>
          <div className={styles.steps}>
            <div>
              <b>1. Llamada de 15 minutos</b>
              Vemos tus servicios, tus zonas y cuánto te deja cada trabajo.
            </div>
            <div>
              <b>2. Armamos todo</b>
              Anuncios, landing, CRM y WhatsApp, con tus fotos y videos.
            </div>
            <div>
              <b>3. Arrancan los anuncios</b>
              Cada contacto llega filtrado y queda guardado.
            </div>
            <div className={styles.stepLast}>
              <b>4. Reporte del mes</b>
              Ves los números y decides si seguimos. El primer mes va sin contrato.
            </div>
          </div>
          <p className={styles.closingLine}>
            <b>
              Tú escoges qué quieres y qué no. Lo armamos según lo que necesita tu
              negocio.
            </b>
          </p>
          <div className={styles.ctaRow}>
            <Link href="/contact" className={styles.btnPrimary}>
              Agendar llamada de 15 minutos →
            </Link>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.btnGhost}
            >
              Escribir por WhatsApp
            </a>
          </div>
        </div>
      </section>

      <footer className={`${styles.band} ${styles.footer}`}>
        <div className={styles.wrap}>
          Specialist Crew ·{" "}
          <Link href="/">myspecialistcrew.com</Link> · Instagram{" "}
          <a
            href="https://www.instagram.com/elian_madrz/"
            target="_blank"
            rel="noopener noreferrer"
          >
            @elian_madrz
          </a>
        </div>
      </footer>
    </div>
  );
}
