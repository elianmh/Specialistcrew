import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useLocation } from "wouter";
import Seo from "../components/Seo";
import SCLogo from "../components/SCLogo";
import { trackEvent } from "../hooks/useTrack";
import styles from "../styles/pricing.module.css";

const BASE = import.meta.env.BASE_URL || "/";
const imgPath = (file: string) => `${BASE}pricing/ejemplos/${file}`;

type Lang = "en" | "es";

type CampaignResult = {
  name: string;
  value: number;
  unit: string;
  spend: number;
};

type GalleryItem = {
  href: string;
  src: string;
  alt: string;
  caption: string;
};

type PricingCopy = {
  seoTitle: string;
  seoDescription: string;
  seoImage: string;
  path: string;
  altPath: string;
  altLang: Lang;
  altLabel: string;
  backHome: string;
  bookCallNav: string;
  eyebrow: string;
  h1: string;
  lead: string;
  chips: { starter: string; starterPrice: string; full: string; fullPrice: string; noContract: string };
  routeAria: string;
  stops: [
    { href: string; title: string; sub: string },
    { href: string; title: string; sub: string },
    { href: string; title: string; sub: string },
    { href: string; title: string; sub: string },
    { href: string; title: string; sub: string },
  ];
  navAria: string;
  navLinks: { href: string; label: string }[];
  prevLabel: string;
  nextLabel: string;
  svc1: {
    title: string;
    p: string;
    bullets: string[];
    whatTitle: string;
    whatBody: string;
    gallery: GalleryItem[];
  };
  svc2: {
    title: string;
    pBefore: string;
    pItalic: string;
    pAfter: string;
    bullets: string[];
    whatTitle: string;
    whatBody: string;
    gallery: GalleryItem[];
  };
  svc3: {
    title: string;
    p: string;
    chatAria: string;
    messages: { dir: "in" | "out"; text: string; meta: string }[];
    chatNote: string;
    gallery: GalleryItem[];
  };
  svc4: {
    title: string;
    p: string;
    bullets: string[];
    whatTitle: string;
    whatBody: string;
    gallery: GalleryItem[];
  };
  svc5: {
    title: string;
    p: string;
    bullets: string[];
    chatAria: string;
    messages: { dir: "in" | "out"; text: string; meta: string }[];
    chatNote: string;
    whatTitle: string;
    whatBody: string;
  };
  disclaimer: string;
  plansTitle: string;
  plansSub: string;
  plans: {
    id: "starter" | "full" | "custom";
    tag: string;
    name: string;
    price: string;
    unit: string;
    valueNum: string;
    forText: string;
    items: { text: string; plus?: boolean }[];
    footer: string;
    cta: string;
    star?: boolean;
  }[];
  form: {
    title: string;
    sub: string;
    namePlaceholder: string;
    phonePlaceholder: string;
    emailPlaceholder: string;
    companyPlaceholder: string;
    notesPlaceholder: string;
    submit: string;
    submitting: string;
    errName: string;
    errContact: string;
    errServer: string;
    successTitle: string;
    successBody: string;
    reassurance: string;
  };
  fundTitle: string;
  fundBody: string;
  fundAria: string;
  fundAds: string;
  fundSys: string;
  fundNote: string;
  extrasTitle: string;
  extrasNote: string;
  extras: { title: string; sub: string }[];
  resultsTitle: string;
  resultsSub: string;
  results: CampaignResult[];
  resultsEach: string;
  resultsNote: string;
  stepsTitle: string;
  steps: { title: string; body: string; last?: boolean }[];
  closingLine: string;
  ctaPrimary: string;
  ctaWhatsapp: string;
  whatsappUrl: string;
};

const COPY: Record<Lang, PricingCopy> = {
  en: {
    seoTitle: "All-Inclusive Marketing Pricing & Plans | Specialist Crew",
    seoDescription:
      "All-inclusive monthly marketing plans for service businesses: Meta, Google & multi-platform ads, VSL landing page, CRM, WhatsApp AI agent, and Google reviews.",
    seoImage: "/pricing/og-pricing-en.jpg",
    path: "/pricing",
    altPath: "/precios",
    altLang: "es",
    altLabel: "Español",
    backHome: "← Back to home",
    bookCallNav: "Book a call",
    eyebrow: "Pricing & Plans · All-Inclusive",
    h1: "A system that brings new clients to your business every month",
    lead: "Ads, sales landing page, CRM, artificial intelligence, and follow-up — all built and managed by our team. One single monthly payment, with ad spend included.",
    chips: {
      starter: "Starter",
      starterPrice: "$3,000/mo",
      full: "Full Program",
      fullPrice: "from $5,000/mo",
      noContract: "First month with no contract",
    },
    routeAria: "Every customer's journey",
    stops: [
      { href: "#anuncios", title: "They see it", sub: "Meta, Google & more" },
      { href: "#landing", title: "They're sold", sub: "Video landing page" },
      { href: "#whatsapp", title: "They message", sub: "WhatsApp AI agent" },
      { href: "#crm", title: "Zero lost leads", sub: "CRM & follow-up" },
      { href: "#resenas", title: "They refer you", sub: "Google & reviews" },
    ],
    navAria: "Page sections",
    navLinks: [
      { href: "#anuncios", label: "Ads" },
      { href: "#landing", label: "Landing & VSL" },
      { href: "#whatsapp", label: "WhatsApp AI" },
      { href: "#crm", label: "CRM" },
      { href: "#resenas", label: "Reviews" },
      { href: "#planes", label: "Plans" },
      { href: "#resultados", label: "Results" },
      { href: "#empezar", label: "How we start" },
    ],
    prevLabel: "Previous",
    nextLabel: "Next",
    svc1: {
      title: "Meta, Google & Multi-Platform Ads",
      p: "We put your work in front of local homeowners who don't know you yet across Meta (Facebook & Instagram), Google, TikTok, and more. With 3 or 4 strong videos and targeted ad spend, instead of 10 organic posts seen by the same followers.",
      bullets: [
        "One dedicated ad per service (fences, pergolas, pools, panels, roofs…)",
        "Shown only in the cities where you work",
        "Built with your own real job photos and videos",
      ],
      whatTitle: "What you see on the right",
      whatBody:
        "Active ads from companies in your industry inside Meta's public Ad Library: anyone can see which ads a business runs. This is how growing competitors get jobs today.",
      gallery: [
        {
          href: "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=pergola&search_type=keyword_unordered&media_type=all",
          src: imgPath("adlib-pergola.jpg"),
          alt: "Active pergola ads in the Meta Ad Library",
          caption: "Pergolas: over 5,000 active ads across the U.S.",
        },
        {
          href: "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=fence%20installation&search_type=keyword_unordered&media_type=all",
          src: imgPath("adlib-fence.jpg"),
          alt: "Active fence installation ads",
          caption: "Fences: project photos with a direct button to book an estimate.",
        },
        {
          href: "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=pool%20builder&search_type=keyword_unordered&media_type=all",
          src: imgPath("adlib-pool.jpg"),
          alt: "Active pool builder ads",
          caption: "Pools: night photography and finished project walkthroughs.",
        },
        {
          href: "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=US&q=roof%20replacement&search_type=keyword_unordered&media_type=all",
          src: imgPath("adlib-roofing.jpg"),
          alt: "Active roof replacement ads",
          caption: "Roofing: the owner speaking on camera from his truck with clear pricing.",
        },
      ],
    },
    svc2: {
      title: "VSL Sales Landing Page",
      pBefore:
        "The ad doesn't send people to your Instagram or a cluttered website. It sends them to one focused page built for a single service, with a short video explaining why to choose you (a ",
      pItalic: "video sales letter",
      pAfter: " or VSL) and one button: request an estimate.",
      bullets: [
        "A headline about the outcome, not just your company name",
        "A 1 to 3 minute video of you or your completed work",
        "Short form: zip code, service, and phone number",
      ],
      whatTitle: "What you see on the right",
      whatBody:
        "LeafFilter, one of the largest gutter companies in the U.S.: the hero asks only for a zip code. Acquisition.com: one bold headline and one single button.",
      gallery: [
        {
          href: "https://www.leaffilter.com/",
          src: imgPath("leaffilter.jpg"),
          alt: "LeafFilter hero with zip code input and estimate button",
          caption: "LeafFilter: one sentence, one input field, and one orange button.",
        },
        {
          href: "https://www.acquisition.com/",
          src: imgPath("vsl-acquisition.jpg"),
          alt: "Acquisition.com hero with one headline and one button",
          caption: "Acquisition.com: one question, one promise, and one button.",
        },
      ],
    },
    svc3: {
      title: "WhatsApp AI Agent",
      p: "Replies instantly, day or night, in English or Spanish. Asks the exact questions you would ask (service, city, measurements, photos, timeline) and books the site visit. You only speak with people ready to move forward.",
      chatAria: "Example WhatsApp conversation",
      messages: [
        {
          dir: "in",
          text: "Hi, I saw your ad. How much is an aluminum fence?",
          meta: "Lead · 9:42 PM",
        },
        {
          dir: "out",
          text: "Hi! Happy to help. Which city is the property in, and roughly how many linear feet do you need?",
          meta: "AI Agent · 9:42 PM",
        },
        {
          dir: "in",
          text: "Cape Coral, around 120 feet.",
          meta: "Lead · 9:44 PM",
        },
        {
          dir: "out",
          text: "Perfect. To give you an exact price we come out to measure for free. Does Thursday morning or Friday afternoon work better?",
          meta: "AI Agent · 9:44 PM",
        },
      ],
      chatNote: "Example conversation written to illustrate how the agent works.",
      gallery: [
        {
          href: "https://respond.io/ai-agents",
          src: imgPath("whatsapp-ai.jpg"),
          alt: "respond.io AI agents page for WhatsApp, Instagram, and Facebook",
          caption:
            "respond.io: leading companies already use AI agents that qualify leads and update the CRM across WhatsApp, Instagram, and Facebook.",
        },
      ],
    },
    svc4: {
      title: "CRM & Automated Follow-Up",
      p: "Every person who reaches out is saved with their estimate, quote, and payment status. If they asked for a price and went quiet, they automatically get a reminder at 2, 5, and 10 days. Nobody slips through the cracks.",
      bullets: [
        "Instant alert the moment a new lead comes in",
        "Everything in one pipeline: new, visited, quoted, closed",
        "Monthly report: how many messaged, cost per lead, and how many closed",
      ],
      whatTitle: "What you see on the right",
      whatBody:
        "HubSpot and HighLevel, the CRMs used by thousands of companies. We set up your system and configure it around your exact services.",
      gallery: [
        {
          href: "https://www.gohighlevel.com/",
          src: imgPath("highlevel.jpg"),
          alt: "HighLevel dashboard with reviews, contacts, opportunities, and reports",
          caption: "HighLevel: contacts, conversations, appointments, reviews, and reports in one place.",
        },
        {
          href: "https://www.hubspot.com/products/crm",
          src: imgPath("hubspot-crm.jpg"),
          alt: "HubSpot CRM contact record with AI summary",
          caption: "HubSpot: every client's profile with notes, calls, and an AI summary.",
        },
      ],
    },
    svc5: {
      title: "Google & Reviews",
      p: "Right after someone sees your ad, the next thing they do is look you up on Google. We complete your Google Business Profile and set up an automatic system so every happy client leaves a review.",
      bullets: [
        "Complete Google profile with category, services, service areas, photos, and hours",
        "Matching business name, phone, and address across Google, Instagram, Facebook, and your site",
        "Automatic review request sent after every completed job",
      ],
      chatAria: "Example automated review request",
      messages: [
        {
          dir: "out",
          text: "Hi Maria! Thank you for trusting us with your new fence. If you're happy with the result, could you help us with a quick 30-second review? Direct Google link 👉 g.page/your-business/review",
          meta: "Sent automatically 1 day after job completion · 10:00 AM",
        },
        {
          dir: "in",
          text: "Of course! It came out gorgeous ⭐⭐⭐⭐⭐",
          meta: "Client · 10:21 AM",
        },
      ],
      chatNote: "Example message.",
      whatTitle: "Why it matters",
      whatBody:
        "When two companies show up side by side on Google, homeowners call the one with more reviews — and more recent ones — first.",
    },
    disclaimer:
      "Screenshots on this page are from public pages of third-party companies (Meta Ad Library, LeafFilter, Acquisition.com, respond.io, HubSpot, and HighLevel), captured on December 8, 2026 solely to illustrate each service. They are not our clients. Click any image to open its source.",
    plansTitle: "Three plans, all-inclusive",
    plansSub:
      "One flat monthly payment. Ad spend across Meta, Google & other platforms, AI setup, CRM, and workflows are all included inside. You don't pay ad platforms separately or worry about ad cards and accounts.",
    plans: [
      {
        id: "starter",
        tag: "To get started",
        name: "Starter",
        price: "$3,000",
        unit: "/ month",
        valueNum: "3000",
        forText: "For businesses that want a steady flow of new clients every month.",
        items: [
          { text: "Meta, Google & multi-platform ads with ad spend included" },
          { text: "CRM with every lead saved" },
          { text: "Filtered leads sent to your WhatsApp with instant alerts" },
          { text: "Google Business Profile & review system" },
          { text: "Monthly performance report" },
        ],
        footer: "First month with no contract.",
        cta: "Select Starter →",
      },
      {
        id: "full",
        tag: "Most complete",
        name: "Full Program",
        price: "$5,000",
        unit: "from / month",
        valueNum: "5000",
        forText: "For busy teams with volume who can't keep up with replies and follow-up.",
        items: [
          { text: "Everything in the Starter plan" },
          { text: "Higher ad spend, more services, and more cities", plus: true },
          { text: "WhatsApp AI Agent", plus: true },
          { text: "Automated follow-up at 2, 5, and 10 days", plus: true },
          { text: "VSL sales landing page", plus: true },
          { text: "Automated reviews and scheduled content", plus: true },
        ],
        footer: "First month with no contract.",
        cta: "Select Full Program →",
        star: true,
      },
      {
        id: "custom",
        tag: "High-ticket jobs",
        name: "Custom",
        price: "+$5,000",
        unit: "/ month",
        valueNum: "5000",
        forText:
          "For high-ticket trades where one job brings major revenue: roofing, pools, remodeling, construction, or multi-city companies.",
        items: [
          { text: "Everything in the Full Program" },
          { text: "Higher ad budget tailored to your average job value", plus: true },
          { text: "AI voice agent that answers phone calls", plus: true },
          { text: "Full website, multiple landing pages, and monthly videos", plus: true },
        ],
        footer: "Priced around your industry and average ticket.",
        cta: "Select Custom →",
      },
    ],
    form: {
      title: "Enter your details to get started",
      sub: "Pick your plan below and leave your contact info. We'll reach out for your 15-minute call.",
      namePlaceholder: "Full name *",
      phonePlaceholder: "Phone / WhatsApp *",
      emailPlaceholder: "Email address *",
      companyPlaceholder: "Business name & trade (optional)",
      notesPlaceholder: "Tell us your city, services, or any add-ons you want (optional)",
      submit: "Request this plan →",
      submitting: "Sending...",
      errName: "Please enter your name.",
      errContact: "Please enter your phone number or email.",
      errServer: "Could not send your request. Please try again.",
      successTitle: "Request received!",
      successBody: "We saved your selected plan and will reach out shortly to schedule your 15-minute call.",
      reassurance: "No payment today · First month with no contract.",
    },
    fundTitle: "How your monthly payment is used.",
    fundBody:
      "It is one unified fund. How much goes to ad spend and how much goes to everything else (setup, AI, CRM, content, landing page) depends on what your business needs that month. We allocate it based on actual work and show it clearly in your report.",
    fundAria: "Example monthly fund split",
    fundAds: "Meta, Google & Ads",
    fundSys: "Systems, AI & content",
    fundNote: "Illustration: the split shifts each month depending on the work.",
    extrasTitle: "Add-ons that fit into any plan",
    extrasNote: "Added to whichever plan you choose. Pricing depends on scope.",
    extras: [
      { title: "VSL Landing Page", sub: "Included in Full Program" },
      { title: "Website", sub: "Brand new or refresh your current site" },
      { title: "AI Voice Agent", sub: "Answers calls and books appointments" },
      { title: "WhatsApp AI", sub: "Available for the Starter plan" },
      { title: "Video Editing", sub: "Reels for ads and social media" },
      { title: "Scheduled Content", sub: "Consistent weekly posts" },
    ],
    resultsTitle: "What our 30-day campaigns have produced",
    resultsSub:
      "Results published on myspecialistcrew.com without client names. These are examples of past campaigns, not a guarantee: every business and market is different.",
    results: [
      { name: "Pergolas & patios", value: 297, unit: "results", spend: 1700 },
      { name: "Local jewelry", value: 164, unit: "leads", spend: 800 },
      { name: "HVAC", value: 47, unit: "leads", spend: 1400 },
      { name: "Pools", value: 38, unit: "leads", spend: 1180 },
    ],
    resultsEach: "ea",
    resultsNote: "Number of results or leads in 30 days · ad spend · cost per result.",
    stepsTitle: "How we start",
    steps: [
      {
        title: "1. 15-minute call",
        body: "We review your services, your cities, and what each job is worth.",
      },
      {
        title: "2. We build everything",
        body: "Ads, landing page, CRM, and WhatsApp using your real photos and videos.",
      },
      {
        title: "3. Ads go live",
        body: "Every lead arrives filtered and saved in your pipeline.",
      },
      {
        title: "4. Month-end report",
        body: "You see the numbers and decide if we continue. First month with no contract.",
        last: true,
      },
    ],
    closingLine: "You choose what you want and what you don't. We build it around what your business actually needs.",
    ctaPrimary: "Book a 15-minute call →",
    ctaWhatsapp: "Message on WhatsApp",
    whatsappUrl: `https://wa.me/12397105099?text=${encodeURIComponent(
      "Hi Specialist Crew, I saw the plans on your pricing page and would like to book a 15-minute call.",
    )}`,
  },

  es: {
    seoTitle: "Planes y Precios | Specialist Crew",
    seoDescription:
      "Planes mensuales todo incluido para negocios de servicio: anuncios en Meta, Google y más plataformas, landing con video, CRM, WhatsApp con IA y reseñas.",
    seoImage: "/pricing/og-pricing-es.jpg",
    path: "/precios",
    altPath: "/pricing",
    altLang: "en",
    altLabel: "English",
    backHome: "← Volver al inicio",
    bookCallNav: "Agendar llamada",
    eyebrow: "Planes y Precios · Todo Incluido",
    h1: "Un sistema que trae clientes nuevos a tu negocio cada mes",
    lead: "Anuncios, página de ventas, CRM, inteligencia artificial y seguimiento, todo armado y manejado por nosotros. Un solo pago al mes, con los anuncios incluidos.",
    chips: {
      starter: "Arranque",
      starterPrice: "$3,000/mes",
      full: "Completo",
      fullPrice: "desde $5,000/mes",
      noContract: "Primer mes sin contrato",
    },
    routeAria: "El camino de cada cliente",
    stops: [
      { href: "#anuncios", title: "Lo ven", sub: "Meta, Google y más" },
      { href: "#landing", title: "Se convencen", sub: "Landing con video" },
      { href: "#whatsapp", title: "Escriben", sub: "Agente de WhatsApp con IA" },
      { href: "#crm", title: "No se pierden", sub: "CRM y seguimiento" },
      { href: "#resenas", title: "Te recomiendan", sub: "Google y reseñas" },
    ],
    navAria: "Secciones",
    navLinks: [
      { href: "#anuncios", label: "Anuncios" },
      { href: "#landing", label: "Landing y VSL" },
      { href: "#whatsapp", label: "WhatsApp con IA" },
      { href: "#crm", label: "CRM" },
      { href: "#resenas", label: "Reseñas" },
      { href: "#planes", label: "Planes" },
      { href: "#resultados", label: "Resultados" },
      { href: "#empezar", label: "Cómo empezamos" },
    ],
    prevLabel: "Anterior",
    nextLabel: "Siguiente",
    svc1: {
      title: "Anuncios en Meta, Google y más plataformas",
      p: "Ponemos tus trabajos delante de dueños de casa de tu zona que todavía no te conocen en Meta (Facebook e Instagram), Google, TikTok y demás plataformas. Con 3 o 4 videos buenos y pauta, en vez de 10 publicaciones que ven siempre los mismos seguidores.",
      bullets: [
        "Un anuncio por servicio (cercas, pérgolas, piscinas, paneles, techos…)",
        "Solo en las ciudades donde trabajas",
        "Con tus propios videos y fotos de obras reales",
      ],
      whatTitle: "Lo que ves a la derecha",
      whatBody:
        "Anuncios activos de empresas de tu rubro en la Biblioteca de Anuncios de Meta, que es pública: cualquiera puede ver qué anuncios corre cada empresa. Así trabaja hoy la competencia que crece.",
      gallery: [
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
      ],
    },
    svc2: {
      title: "Landing page de ventas con VSL",
      pBefore:
        "El anuncio no manda a la gente a tu Instagram ni a una web con mil cosas. La manda a una sola página hecha para un servicio, con un video corto que explica por qué escogerte (eso es el VSL, ",
      pItalic: "video sales letter",
      pAfter: ") y un solo botón: pedir el estimado.",
      bullets: [
        "Un título que dice el resultado, no el nombre de la empresa",
        "Video de 1 a 3 minutos tuyo o de tus obras",
        "Formulario corto: código postal, servicio y teléfono",
      ],
      whatTitle: "Lo que ves a la derecha",
      whatBody:
        "LeafFilter, una de las empresas de canaletas más grandes de EE. UU.: la portada pide solo el código postal. Acquisition.com: un título grande y un solo botón.",
      gallery: [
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
      ],
    },
    svc3: {
      title: "Agente de WhatsApp con IA",
      p: "Contesta al momento, a cualquier hora y en español o inglés. Pregunta lo que tú preguntarías (servicio, zona, medidas, fotos, para cuándo) y agenda la visita. Tú solo recibes a la gente que ya está lista.",
      chatAria: "Conversación de ejemplo",
      messages: [
        {
          dir: "in",
          text: "Hola, vi su anuncio. ¿Cuánto cuesta una cerca de aluminio?",
          meta: "Cliente · 9:42 p. m.",
        },
        {
          dir: "out",
          text: "¡Hola! Con gusto te ayudo. ¿En qué ciudad es y cuántos pies lineales más o menos necesitas?",
          meta: "Agente IA · 9:42 p. m.",
        },
        {
          dir: "in",
          text: "Cape Coral, como 120 pies.",
          meta: "Cliente · 9:44 p. m.",
        },
        {
          dir: "out",
          text: "Perfecto. Para darte el precio exacto pasamos a medir sin costo. ¿Te queda bien el jueves en la mañana o el viernes en la tarde?",
          meta: "Agente IA · 9:44 p. m.",
        },
      ],
      chatNote: "Conversación de ejemplo, escrita para mostrar cómo funciona.",
      gallery: [
        {
          href: "https://respond.io/ai-agents",
          src: imgPath("whatsapp-ai.jpg"),
          alt: "Página de agentes de IA de respond.io para WhatsApp, Instagram y Facebook",
          caption:
            "respond.io: empresas grandes ya usan agentes de IA que califican clientes y actualizan el CRM en WhatsApp, Instagram y Facebook.",
        },
      ],
    },
    svc4: {
      title: "CRM y seguimiento automático",
      p: "Cada persona que escribe queda guardada con su estimado, su cotización y si pagó o no. Si pidió precio y no contestó, le llega un recordatorio a los 2, 5 y 10 días. Nadie se te olvida.",
      bullets: [
        "Aviso al momento cuando entra alguien nuevo",
        "Todo en un tablero: nuevo, visitado, cotizado, cerrado",
        "Reporte mensual: cuántos escribieron, cuánto costó cada uno y cuántos cerraron",
      ],
      whatTitle: "Lo que ves a la derecha",
      whatBody:
        "HubSpot y HighLevel, los CRM que usan miles de empresas. Te montamos el sistema y lo dejamos funcionando con tus servicios.",
      gallery: [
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
      ],
    },
    svc5: {
      title: "Google y reseñas",
      p: "Cuando alguien ve tu anuncio, lo próximo que hace es buscarte en Google. Dejamos tu ficha de Google completa y armamos el sistema para que cada cliente contento deje su reseña.",
      bullets: [
        "Ficha de Google con categoría, servicios, zona, fotos y horario",
        "Mismo nombre, teléfono y dirección en Google, Instagram, Facebook y la web",
        "Pedido de reseña automático al terminar cada trabajo",
      ],
      chatAria: "Mensaje de ejemplo para pedir reseña",
      messages: [
        {
          dir: "out",
          text: "¡Hola María! Gracias por confiar en nosotros con tu cerca. Si quedaste contenta, ¿nos ayudas con una reseña de 30 segundos? Aquí está el link directo a Google 👉 g.page/tu-negocio/review",
          meta: "Se envía solo, 1 día después de terminar · 10:00 a. m.",
        },
        {
          dir: "in",
          text: "¡Claro! Quedó preciosa ⭐⭐⭐⭐⭐",
          meta: "Cliente · 10:21 a. m.",
        },
      ],
      chatNote: "Mensaje de ejemplo.",
      whatTitle: "Por qué importa",
      whatBody:
        "Entre dos empresas que aparecen juntas en Google, la gente llama primero a la que tiene más reseñas y más recientes.",
    },
    disclaimer:
      "Las capturas de esta página son de páginas públicas de otras empresas (Biblioteca de Anuncios de Meta, LeafFilter, Acquisition.com, respond.io, HubSpot y HighLevel), tomadas el 8 de diciembre de 2026 solo para mostrar a qué nos referimos con cada servicio. No son clientes nuestros. Toca cualquier imagen para abrir la fuente.",
    plansTitle: "Tres planes, todo incluido",
    plansSub:
      "Un solo pago al mes. Los anuncios en Meta, Google y demás plataformas, el montaje de la IA, el CRM y el flujo de trabajo ya van dentro. No pagas nada aparte ni te preocupas por tarjetas o cuentas.",
    plans: [
      {
        id: "starter",
        tag: "Para empezar",
        name: "Arranque",
        price: "$3,000",
        unit: "al mes",
        valueNum: "3000",
        forText: "Para el negocio que quiere clientes nuevos de forma constante.",
        items: [
          { text: "Anuncios en Meta, Google y más plataformas, con la inversión incluida" },
          { text: "CRM con cada contacto guardado" },
          { text: "Contactos filtrados a tu WhatsApp y aviso al momento" },
          { text: "Ficha de Google y sistema de reseñas" },
          { text: "Reporte mensual" },
        ],
        footer: "El primer mes va sin contrato.",
        cta: "Elegir Arranque →",
      },
      {
        id: "full",
        tag: "El más completo",
        name: "Programa Completo",
        price: "$5,000",
        unit: "desde, al mes",
        valueNum: "5000",
        forText: "Para el que tiene volumen y no da abasto para contestar y dar seguimiento.",
        items: [
          { text: "Todo lo del plan Arranque" },
          { text: "Más inversión en anuncios, más servicios y más zonas", plus: true },
          { text: "Agente de WhatsApp con IA", plus: true },
          { text: "Seguimiento automático a los 2, 5 y 10 días", plus: true },
          { text: "Landing page de ventas con VSL", plus: true },
          { text: "Reseñas automáticas y contenido programado", plus: true },
        ],
        footer: "El primer mes va sin contrato.",
        cta: "Elegir Programa Completo →",
        star: true,
      },
      {
        id: "custom",
        tag: "Trabajos grandes",
        name: "A la medida",
        price: "+$5,000",
        unit: "al mes",
        valueNum: "5000",
        forText:
          "Para rubros donde un solo trabajo deja mucho dinero: techos, piscinas, remodelación, construcción, o empresas con varias zonas.",
        items: [
          { text: "Todo lo del Programa Completo" },
          { text: "Inversión en anuncios más alta, según lo que vale cada trabajo", plus: true },
          { text: "Agente de voz que contesta llamadas", plus: true },
          { text: "Web completa, varias landings y videos cada mes", plus: true },
        ],
        footer: "El precio se arma según tu industria y tu ticket promedio.",
        cta: "Elegir A la medida →",
      },
    ],
    form: {
      title: "Deja tus datos para empezar",
      sub: "Elige tu plan aquí abajo y déjanos tus datos. Te contactamos para tu llamada de 15 minutos.",
      namePlaceholder: "Nombre completo *",
      phonePlaceholder: "Teléfono / WhatsApp *",
      emailPlaceholder: "Correo electrónico *",
      companyPlaceholder: "Nombre de tu negocio y rubro (opcional)",
      notesPlaceholder: "Cuéntanos tu ciudad, servicios o si quieres sumar algún extra (opcional)",
      submit: "Solicitar este plan →",
      submitting: "Enviando...",
      errName: "Por favor escribe tu nombre.",
      errContact: "Por favor escribe tu teléfono o correo.",
      errServer: "No pudimos enviar tu solicitud. Intenta de nuevo.",
      successTitle: "¡Solicitud recibida!",
      successBody: "Guardamos el plan que elegiste y te contactaremos muy pronto para coordinar tu llamada de 15 minutos.",
      reassurance: "Sin pagos hoy · El primer mes va sin contrato.",
    },
    fundTitle: "Cómo se usa tu pago del mes.",
    fundBody:
      "Es un solo fondo. Cuánto va a anuncios y cuánto a lo demás (montaje, IA, CRM, contenido, landing) depende de lo que necesite tu negocio ese mes. Lo repartimos según lo que se usa y lo ves en el reporte.",
    fundAria: "Ejemplo de reparto del fondo",
    fundAds: "Meta, Google y anuncios",
    fundSys: "Sistemas, IA y contenido",
    fundNote: "Ilustración: el reparto cambia cada mes según el trabajo.",
    extrasTitle: "Extras que se meten dentro de cualquier plan",
    extrasNote: "Se suman al plan que escojas. El precio depende del alcance.",
    extras: [
      { title: "Landing page con VSL", sub: "Incluida en el Programa Completo" },
      { title: "Página web", sub: "Nueva o actualizar la que tienes" },
      { title: "Agente de voz", sub: "Contesta llamadas y agenda" },
      { title: "WhatsApp con IA", sub: "Para el plan Arranque" },
      { title: "Edición de videos", sub: "Reels para anuncios y redes" },
      { title: "Contenido programado", sub: "Publicaciones constantes" },
    ],
    resultsTitle: "Lo que han dado campañas nuestras de 30 días",
    resultsSub:
      "Resultados publicados en myspecialistcrew.com, sin nombres de clientes. Son ejemplos de lo que hemos hecho, no una garantía: cada negocio y cada zona es distinto.",
    results: [
      { name: "Pérgolas y patios", value: 297, unit: "resultados", spend: 1700 },
      { name: "Joyería local", value: 164, unit: "leads", spend: 800 },
      { name: "HVAC", value: 47, unit: "leads", spend: 1400 },
      { name: "Piscinas", value: 38, unit: "leads", spend: 1180 },
    ],
    resultsEach: "c/u",
    resultsNote: "Número de resultados o leads en 30 días · inversión en anuncios · costo por cada uno.",
    stepsTitle: "Cómo empezamos",
    steps: [
      {
        title: "1. Llamada de 15 minutos",
        body: "Vemos tus servicios, tus zonas y cuánto te deja cada trabajo.",
      },
      {
        title: "2. Armamos todo",
        body: "Anuncios, landing, CRM y WhatsApp, con tus fotos y videos.",
      },
      {
        title: "3. Arrancan los anuncios",
        body: "Cada contacto llega filtrado y queda guardado.",
      },
      {
        title: "4. Reporte del mes",
        body: "Ves los números y decides si seguimos. El primer mes va sin contrato.",
        last: true,
      },
    ],
    closingLine: "Tú escoges qué quieres y qué no. Lo armamos según lo que necesita tu negocio.",
    ctaPrimary: "Agendar llamada de 15 minutos →",
    ctaWhatsapp: "Escribir por WhatsApp",
    whatsappUrl: `https://wa.me/12397105099?text=${encodeURIComponent(
      "Hola Specialist Crew, vi los planes en la página de precios y me gustaría agendar una llamada de 15 minutos.",
    )}`,
  },
};

function ScreenshotGallery({
  items,
  prevLabel,
  nextLabel,
  single = false,
}: {
  items: GalleryItem[];
  prevLabel: string;
  nextLabel: string;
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
            aria-label={prevLabel}
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => scrollBySlide(1)}
            aria-label={nextLabel}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}

export default function Pricing() {
  const [location] = useLocation();
  const lang: Lang = location.startsWith("/precios") ? "es" : "en";
  const c = COPY[lang];
  const maxResult = Math.max(...c.results.map((r) => r.value));

  const [selectedPlanId, setSelectedPlanId] = useState<"starter" | "full" | "custom">("full");
  const [leadForm, setLeadForm] = useState({
    name: "",
    phone: "",
    email: "",
    company: "",
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedPlan, setSubmittedPlan] = useState<string | null>(null);
  const [formError, setFormError] = useState("");
  const formBoxRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const selectedPlan = c.plans.find((p) => p.id === selectedPlanId) ?? c.plans[1];

  const handleSelectPlan = (planId: "starter" | "full" | "custom") => {
    setSelectedPlanId(planId);
    setSubmittedPlan(null);
    setFormError("");
    trackEvent("cta_click", { label: `Select plan: ${planId}`, location: c.path });
    setTimeout(() => {
      formBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      nameInputRef.current?.focus({ preventScroll: true });
    }, 60);
  };

  const handleLeadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!leadForm.name.trim()) {
      setFormError(c.form.errName);
      return;
    }
    if (!leadForm.phone.trim() && !leadForm.email.trim()) {
      setFormError(c.form.errContact);
      return;
    }
    setSubmitting(true);
    setFormError("");
    const planLabel = `${selectedPlan.name} (${selectedPlan.price} ${selectedPlan.unit})`;
    const combinedNotes = [
      `${lang === "es" ? "Plan seleccionado" : "Selected plan"}: ${planLabel} [${lang.toUpperCase()}]`,
      leadForm.company.trim() ? `${lang === "es" ? "Negocio" : "Business"}: ${leadForm.company.trim()}` : "",
      leadForm.notes.trim(),
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const res = await fetch(`${BASE}api/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: leadForm.name.trim(),
          phone: leadForm.phone.trim(),
          email: leadForm.email.trim(),
          company: leadForm.company.trim(),
          service: `Plan: ${planLabel}`,
          budget: `${selectedPlan.price} ${selectedPlan.unit}`,
          value: selectedPlan.valueNum,
          tags: `pricing-page,plan-${selectedPlan.id},${lang}`,
          notes: combinedNotes,
          source: "FORM",
          opportunityName: `${leadForm.name.trim()} – ${selectedPlan.name} (${selectedPlan.price})`,
        }),
      });
      if (!res.ok) throw new Error();
      setSubmittedPlan(planLabel);
      setLeadForm({ name: "", phone: "", email: "", company: "", notes: "" });
      trackEvent("form_submit", { form: "pricing_plan", plan: selectedPlan.id, lang }, leadForm.email, leadForm.name);
    } catch {
      setFormError(c.form.errServer);
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [lang]);

  return (
    <div className={styles.page} lang={lang}>
      <Seo
        title={c.seoTitle}
        description={c.seoDescription}
        path={c.path}
        lang={lang}
        image={c.seoImage}
        imageAlt={c.seoTitle}
      />

      {/* Top site nav */}
      <nav className={styles.topNav} aria-label={lang === "es" ? "Navegación principal" : "Main navigation"}>
        <Link href="/" className={styles.navLogo}>
          <SCLogo size="sm" variant="mark-only" />
          <span>Specialist Crew</span>
        </Link>
        <div className={styles.navRight}>
          <Link href="/" className={styles.navBack}>
            {c.backHome}
          </Link>
          <Link
            href={c.altPath}
            hrefLang={c.altLang}
            lang={c.altLang}
            className={styles.langToggle}
          >
            {c.altLabel}
          </Link>
          <Link href="/contact" className={styles.navCta}>
            {c.bookCallNav}
          </Link>
        </div>
      </nav>

      {/* Hero with interactive 5-stop liquid drop route */}
      <header className={`${styles.band} ${styles.hero}`}>
        <div className={styles.wrap}>
          <span className={styles.eyebrow}>{c.eyebrow}</span>
          <h1>{c.h1}</h1>
          <p className={styles.lead}>{c.lead}</p>
          <div className={styles.priceStrip}>
            <span className={styles.chip}>
              {c.chips.starter} <b>{c.chips.starterPrice}</b>
            </span>
            <span className={styles.chip}>
              {c.chips.full} <b>{c.chips.fullPrice}</b>
            </span>
            <span className={styles.chip}>{c.chips.noContract}</span>
          </div>

          <div className={styles.route} aria-label={c.routeAria}>
            <div className={styles.routeTrack} aria-hidden="true">
              <div className={styles.routeFill} />
            </div>
            <span className={styles.droplet} aria-hidden="true" />

            <a className={`${styles.stop} ${styles.stop1}`} href={c.stops[0].href}>
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z" />
                  <path d="M16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14" />
                </svg>
              </div>
              <div>
                <h3>{c.stops[0].title}</h3>
                <span>{c.stops[0].sub}</span>
              </div>
            </a>

            <a className={`${styles.stop} ${styles.stop2}`} href={c.stops[1].href}>
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="14" rx="2" />
                  <path d="M10 9l5 2.5-5 2.5z" />
                  <path d="M8 21h8" />
                </svg>
              </div>
              <div>
                <h3>{c.stops[1].title}</h3>
                <span>{c.stops[1].sub}</span>
              </div>
            </a>

            <a className={`${styles.stop} ${styles.stop3}`} href={c.stops[2].href}>
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20l1.5-4A8 8 0 1 1 9 19.5z" />
                  <path d="M9 10h6M9 13h4" />
                </svg>
              </div>
              <div>
                <h3>{c.stops[2].title}</h3>
                <span>{c.stops[2].sub}</span>
              </div>
            </a>

            <a className={`${styles.stop} ${styles.stop4}`} href={c.stops[3].href}>
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="5" height="16" rx="1" />
                  <rect x="10" y="4" width="5" height="11" rx="1" />
                  <rect x="17" y="4" width="4" height="7" rx="1" />
                </svg>
              </div>
              <div>
                <h3>{c.stops[3].title}</h3>
                <span>{c.stops[3].sub}</span>
              </div>
            </a>

            <a className={`${styles.stop} ${styles.stop5}`} href={c.stops[4].href}>
              <div className={styles.dot}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
                </svg>
              </div>
              <div>
                <h3>{c.stops[4].title}</h3>
                <span>{c.stops[4].sub}</span>
              </div>
            </a>
          </div>
        </div>
      </header>

      {/* Sticky section nav */}
      <nav className={styles.sectionNav} aria-label={c.navAria}>
        {c.navLinks.map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
      </nav>

      {/* 5 Services */}
      <main className={styles.bandMain}>
        <div className={styles.wrap}>
          <section className={styles.svc} id="anuncios">
            <div>
              <span className={styles.num}>1</span>
              <h2>{c.svc1.title}</h2>
              <p>{c.svc1.p}</p>
              <ul>
                {c.svc1.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <div className={styles.what}>
                <b>{c.svc1.whatTitle}</b>
                {c.svc1.whatBody}
              </div>
            </div>
            <ScreenshotGallery
              items={c.svc1.gallery}
              prevLabel={c.prevLabel}
              nextLabel={c.nextLabel}
            />
          </section>

          <section className={styles.svc} id="landing">
            <div>
              <span className={styles.num}>2</span>
              <h2>{c.svc2.title}</h2>
              <p>
                {c.svc2.pBefore}
                <i>{c.svc2.pItalic}</i>
                {c.svc2.pAfter}
              </p>
              <ul>
                {c.svc2.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <div className={styles.what}>
                <b>{c.svc2.whatTitle}</b>
                {c.svc2.whatBody}
              </div>
            </div>
            <ScreenshotGallery
              items={c.svc2.gallery}
              prevLabel={c.prevLabel}
              nextLabel={c.nextLabel}
            />
          </section>

          <section className={styles.svc} id="whatsapp">
            <div>
              <span className={styles.num}>3</span>
              <h2>{c.svc3.title}</h2>
              <p>{c.svc3.p}</p>
              <div className={styles.chat} aria-label={c.svc3.chatAria}>
                {c.svc3.messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`${styles.msg} ${m.dir === "in" ? styles.msgIn : styles.msgOut}`}
                  >
                    {m.text}
                    <small>{m.meta}</small>
                  </div>
                ))}
              </div>
              <p className={styles.note} style={{ marginTop: 8 }}>
                {c.svc3.chatNote}
              </p>
            </div>
            <ScreenshotGallery
              items={c.svc3.gallery}
              prevLabel={c.prevLabel}
              nextLabel={c.nextLabel}
              single
            />
          </section>

          <section className={styles.svc} id="crm">
            <div>
              <span className={styles.num}>4</span>
              <h2>{c.svc4.title}</h2>
              <p>{c.svc4.p}</p>
              <ul>
                {c.svc4.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
              <div className={styles.what}>
                <b>{c.svc4.whatTitle}</b>
                {c.svc4.whatBody}
              </div>
            </div>
            <ScreenshotGallery
              items={c.svc4.gallery}
              prevLabel={c.prevLabel}
              nextLabel={c.nextLabel}
            />
          </section>

          <section className={styles.svc} id="resenas">
            <div>
              <span className={styles.num}>5</span>
              <h2>{c.svc5.title}</h2>
              <p>{c.svc5.p}</p>
              <ul>
                {c.svc5.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className={styles.chat} aria-label={c.svc5.chatAria}>
                {c.svc5.messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`${styles.msg} ${m.dir === "in" ? styles.msgIn : styles.msgOut}`}
                  >
                    {m.text}
                    <small>{m.meta}</small>
                  </div>
                ))}
              </div>
              <p className={styles.note} style={{ marginTop: 8 }}>
                {c.svc5.chatNote}
              </p>
              <div className={styles.what}>
                <b>{c.svc5.whatTitle}</b>
                {c.svc5.whatBody}
              </div>
            </div>
          </section>

          <p className={styles.disc}>{c.disclaimer}</p>
        </div>
      </main>

      {/* Plans */}
      <section className={`${styles.band} ${styles.plans} ${styles.anchorTarget}`} id="planes">
        <div className={styles.wrap}>
          <h2>{c.plansTitle}</h2>
          <p className={styles.plansSub}>{c.plansSub}</p>

          <div className={styles.pgrid}>
            {c.plans.map((plan) => (
              <div
                key={plan.id}
                className={`${styles.plan} ${plan.star ? styles.planStar : ""} ${selectedPlanId === plan.id ? styles.planSelected : ""}`}
              >
                <span className={styles.planTag}>{plan.tag}</span>
                <h3>{plan.name}</h3>
                <div className={styles.amt}>
                  {plan.price} <small>{plan.unit}</small>
                </div>
                <p className={styles.planFor}>{plan.forText}</p>
                <ul>
                  {plan.items.map((item) => (
                    <li key={item.text} className={item.plus ? styles.plus : undefined}>
                      {item.text}
                    </li>
                  ))}
                </ul>
                <div className={styles.planFree}>{plan.footer}</div>
                <button
                  type="button"
                  className={`${styles.planBtn} ${plan.star || selectedPlanId === plan.id ? styles.planBtnStar : ""}`}
                  onClick={() => handleSelectPlan(plan.id)}
                >
                  {plan.cta}
                </button>
              </div>
            ))}
          </div>

          <div ref={formBoxRef} className={styles.leadBox} id="solicitar">
            <div className={styles.leadHeader}>
              <div>
                <h3>{c.form.title}</h3>
                <p className={styles.leadSub}>{c.form.sub}</p>
              </div>
            </div>

            <div className={styles.leadPlanTabs} role="radiogroup" aria-label={c.plansTitle}>
              {c.plans.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  role="radio"
                  aria-checked={selectedPlanId === plan.id}
                  className={`${styles.leadPlanTab} ${selectedPlanId === plan.id ? styles.leadPlanTabActive : ""}`}
                  onClick={() => {
                    setSelectedPlanId(plan.id);
                    setSubmittedPlan(null);
                  }}
                >
                  {plan.name} · {plan.price}
                </button>
              ))}
            </div>

            {submittedPlan ? (
              <div className={styles.leadSuccess} role="status">
                <h4>{c.form.successTitle}</h4>
                <p>
                  <strong>{submittedPlan}</strong> — {c.form.successBody}
                </p>
              </div>
            ) : (
              <form onSubmit={handleLeadSubmit}>
                <div className={styles.leadGrid}>
                  <input
                    ref={nameInputRef}
                    className={styles.leadInput}
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder={c.form.namePlaceholder}
                    value={leadForm.name}
                    onChange={(e) => setLeadForm((f) => ({ ...f, name: e.target.value }))}
                  />
                  <input
                    className={styles.leadInput}
                    type="tel"
                    name="tel"
                    autoComplete="tel"
                    placeholder={c.form.phonePlaceholder}
                    value={leadForm.phone}
                    onChange={(e) => setLeadForm((f) => ({ ...f, phone: e.target.value }))}
                  />
                  <input
                    className={styles.leadInput}
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder={c.form.emailPlaceholder}
                    value={leadForm.email}
                    onChange={(e) => setLeadForm((f) => ({ ...f, email: e.target.value }))}
                  />
                  <input
                    className={styles.leadInput}
                    type="text"
                    name="organization"
                    autoComplete="organization"
                    placeholder={c.form.companyPlaceholder}
                    value={leadForm.company}
                    onChange={(e) => setLeadForm((f) => ({ ...f, company: e.target.value }))}
                  />
                  <textarea
                    className={`${styles.leadTextarea} ${styles.leadFieldFull}`}
                    rows={3}
                    placeholder={c.form.notesPlaceholder}
                    value={leadForm.notes}
                    onChange={(e) => setLeadForm((f) => ({ ...f, notes: e.target.value }))}
                  />
                </div>
                {formError && <p className={styles.leadError}>{formError}</p>}
                <div className={styles.leadActions}>
                  <span className={styles.fundNote} style={{ margin: 0 }}>
                    {c.form.reassurance}
                  </span>
                  <button type="submit" className={styles.leadSubmit} disabled={submitting}>
                    {submitting ? c.form.submitting : c.form.submit}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className={styles.fund}>
            <p className={styles.fundText}>
              <b>{c.fundTitle}</b> {c.fundBody}
            </p>
            <div>
              <div className={styles.bar} aria-label={c.fundAria}>
                <div className={styles.barAds}>{c.fundAds}</div>
                <div className={styles.barSys}>{c.fundSys}</div>
              </div>
              <p className={styles.fundNote}>{c.fundNote}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Extras */}
      <section className={`${styles.band} ${styles.bandWhite} ${styles.anchorTarget}`} id="extras">
        <div className={styles.wrap}>
          <h2>{c.extrasTitle}</h2>
          <p className={styles.note} style={{ marginTop: 10 }}>
            {c.extrasNote}
          </p>
          <div className={styles.extras}>
            {c.extras.map((ex) => (
              <div key={ex.title}>
                {ex.title}
                <span>{ex.sub}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 30-day Results */}
      <section className={`${styles.band} ${styles.bandSurface} ${styles.anchorTarget}`} id="resultados">
        <div className={styles.wrap}>
          <h2>{c.resultsTitle}</h2>
          <p style={{ marginTop: 12, maxWidth: 720, color: "#374151" }}>
            {c.resultsSub}
          </p>
          <div className={styles.res}>
            {c.results.map((row) => (
              <div className={styles.row} key={row.name}>
                <b>{row.name}</b>
                <div className={styles.track}>
                  <div
                    className={styles.fill}
                    style={{
                      width: `${Math.max((row.value / maxResult) * 100, 12)}%`,
                    }}
                  >
                    {row.value}
                  </div>
                </div>
                <div className={styles.cpl}>
                  ${row.spend.toLocaleString("en-US")} · $
                  {(row.spend / row.value).toFixed(2)} {c.resultsEach}
                </div>
              </div>
            ))}
            <p className={styles.note}>{c.resultsNote}</p>
          </div>
        </div>
      </section>

      {/* How we start */}
      <section className={`${styles.band} ${styles.bandWhite} ${styles.anchorTarget}`} id="empezar">
        <div className={styles.wrap}>
          <h2>{c.stepsTitle}</h2>
          <div className={styles.steps}>
            {c.steps.map((step) => (
              <div key={step.title} className={step.last ? styles.stepLast : undefined}>
                <b>{step.title}</b>
                {step.body}
              </div>
            ))}
          </div>
          <p className={styles.closingLine}>
            <b>{c.closingLine}</b>
          </p>
          <div className={styles.ctaRow}>
            <Link href="/contact" className={styles.btnPrimary}>
              {c.ctaPrimary}
            </Link>
            <a
              href={c.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.btnGhost}
            >
              {c.ctaWhatsapp}
            </a>
          </div>
        </div>
      </section>

      <footer className={`${styles.band} ${styles.footer}`}>
        <div className={styles.wrap}>
          Specialist Crew ·{" "}
          <Link href="/">myspecialistcrew.com</Link> ·{" "}
          <Link href={c.altPath} hrefLang={c.altLang} lang={c.altLang}>
            {c.altLabel}
          </Link>{" "}
          · Instagram{" "}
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
