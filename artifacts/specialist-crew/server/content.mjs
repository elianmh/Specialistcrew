import { readFileSync } from "node:fs";
import founder from "../shared/founder.json" with { type: "json" };
import { buildWebDesignPage, webDesignPath } from "./web-design.mjs";
import { buildAutoDealerPage, autoDealerPath } from "./auto-dealer.mjs";
import { buildContractorPage, contractorPath } from "./contractor.mjs";
import { SITE_URL, spanishAgencyPath, getStructuredData } from "../shared/structured-data.mjs";
export { SITE_URL, spanishAgencyPath };

const metaAds = JSON.parse(readFileSync(new URL("../meta-ads-content.json", import.meta.url), "utf8"));
const metaAdsPath = "/meta-ads-fort-myers";
const metaAdsUrl = `${SITE_URL}${metaAdsPath}`;
const spanishAgency = JSON.parse(readFileSync(new URL("../spanish-agency-content.json", import.meta.url), "utf8"));
const spanishAgencyUrl = `${SITE_URL}${spanishAgencyPath}`;
const spanishAgencyPage = {
  ...spanishAgency,
  lang: "es",
  path: spanishAgencyPath,
  sections: [
    ...spanishAgency.sections.map(({ heading, body }) => [heading, body]),
    ...spanishAgency.faqs.map(({ question, answer }) => [question, answer]),
  ],
  structuredData: getStructuredData(spanishAgencyPath),
};
const metaAdsPage = {
  ...metaAds,
  path: metaAdsPath,
  sections: [
    ...metaAds.sections.map(({ heading, body }) => [heading, body]),
    ...metaAds.faqs.map(({ question, answer }) => [question, answer]),
  ],
  structuredData: getStructuredData(metaAdsPath),
};

const pages = {
  [contractorPath]: buildContractorPage(),
  [autoDealerPath]: buildAutoDealerPage(),
  [webDesignPath]: buildWebDesignPage(),
  [spanishAgencyPath]: spanishAgencyPage,
  [metaAdsPath]: metaAdsPage,
  "/": {
    path: "/",
    structuredData: getStructuredData("/"),
    title: "Meta Ads & Web Design for SWFL | Specialist Crew",
    h1: "Digital Marketing Agency for SWFL",
    description: "Digital marketing for SWFL businesses in Fort Myers and Cape Coral: Meta Ads, web design, CRM setup, and AI automation for organized lead generation.",
    sections: [
      ["What we do", "We design practical growth systems that connect paid advertising, conversion-focused websites, customer relationship management, search visibility, and artificial intelligence automation. Our work is built for established companies and ambitious teams that need a reliable partner to turn attention into qualified leads, appointments, and measurable sales opportunities."],
      ["Core services", "Our services include Meta Ads strategy and management, Google and TikTok advertising, web design and development, landing pages, e-commerce, SEO strategy, CRM setup, lead-generation workflows, AI development, voice agents, ChatGPT and Claude automation, email marketing, branding, analytics, and custom business integrations."],
      ["How we work", "Specialist Crew begins with the business goal, current customer journey, available data, and operational constraints. We then recommend an appropriate system, define measurable outcomes, build the required assets and integrations, and improve performance using real campaign and customer data. Projects are scoped through a written proposal rather than a one-size-fits-all package."],
      ["Who we help", "We are a strong fit for businesses that want one accountable crew across marketing, websites, automation, and CRM instead of coordinating several disconnected vendors. We work from Fort Myers, Florida and can serve clients throughout the United States and internationally."],
    ],
  },
  "/about": {
    path: "/about",
    structuredData: getStructuredData("/about"),
    title: "About Specialist Crew",
    description: "Meet Specialist Crew and founder Elian Madrazo. Learn how our SWFL agency connects Meta Ads, web design, CRM, SEO, and AI automation for business growth.",
    sections: [
      ["Meet the founder", founder.description],
      ["A connected approach to growth", "Specialist Crew LLC is a digital marketing and technology agency based in Fort Myers, Florida. We help businesses replace disconnected campaigns and tools with practical systems that attract prospects, capture demand, organize follow-up, and support sales. Our capabilities span paid media, conversion-focused web development, CRM implementation, SEO, analytics, and artificial intelligence automation."],
      ["Why the crew model matters", "Growth rarely depends on a single advertisement or website. Advertising performance depends on the offer and landing experience; conversion depends on trustworthy messaging and fast follow-up; follow-up depends on clean CRM data and useful automation. We consider those dependencies together so decisions in one channel support the entire customer journey instead of creating another isolated tool."],
      ["How engagements work", "Every engagement starts with the client's goals, audience, current systems, and constraints. We identify the highest-leverage gaps, define a practical scope, and document the work in a proposal or service agreement. Depending on the need, the result may be a focused project, an ongoing campaign, or a connected growth system. We communicate directly, use measurable outcomes, and avoid promising results that depend on factors outside our control."],
      ["Where we work", "Specialist Crew operates from Fort Myers, Florida and works with organizations across the United States and internationally. Businesses can contact us through the website to discuss Meta Ads, web design, CRM, SEO, AI agents, automation, or a combination of services."],
    ],
  },
  "/contact": {
    path: "/contact",
    title: "Contact Specialist Crew",
    description: "Tell Specialist Crew what you need: Meta Ads, a high-converting website, SEO, CRM, or AI automation. Start with a practical growth plan.",
    sections: [
      ["Start with your business goal", "Tell us what you are trying to improve, what you have already tried, and where the current process is breaking down. Useful context includes your offer, ideal customer, current website or campaigns, CRM and follow-up process, approximate timeline, and the outcome that would make the project successful. You do not need to know which technology or service is the answer before contacting us."],
      ["What we can discuss", "Specialist Crew can help with Meta Ads, Google Ads, TikTok Ads, conversion-focused websites and landing pages, e-commerce, SEO strategy, CRM setup, lead generation, analytics, branding, email marketing, custom development, AI integrations, voice agents, and workflow automation. When several areas are connected, we can evaluate them as one customer journey."],
      ["What happens next", "After receiving your request, we review the information and contact you to clarify the goal, scope, timing, and fit. If the project is appropriate for Specialist Crew, the services, responsibilities, timing, and pricing are documented in a written proposal or service agreement before work begins. Submitting the form does not create a contract or guarantee a specific result."],
      ["Direct contact", "Specialist Crew LLC is based in Fort Myers, Florida, USA and serves clients locally and remotely. Email main@myspecialistcrew.com or call or message +1 (239) 710-5099. For the fastest response, include your name, business, desired service, and a brief description of your current situation."],
    ],
  },
  "/privacy": {
    path: "/privacy",
    title: "Privacy Policy — Specialist Crew",
    description: "Learn how Specialist Crew collects, uses, protects, and shares website and client information, including cookies, data retention, and privacy requests.",
    sections: [
      ["Information we collect", "When you contact Specialist Crew, request services, create an account, or use this website, we may collect information you provide such as your name, email address, phone number, company details, project requirements, and messages. We may also collect technical information including browser type, device type, IP address, pages visited, referring source, and interaction data needed to operate, secure, and improve the website."],
      ["How information is used", "We use information to respond to inquiries, prepare proposals, deliver contracted services, manage client relationships, maintain accounts, send service communications, improve website performance, measure marketing effectiveness, prevent abuse, and comply with legal obligations. We do not sell personal information. Marketing messages are sent only where permitted, and recipients may opt out of promotional email."],
      ["Service providers and retention", "Information may be processed by trusted providers that support hosting, authentication, analytics, communication, advertising, payments, and business operations. They receive only the access needed to perform their services and are subject to their own security and privacy obligations. We retain information only for as long as reasonably necessary for the purpose collected, contractual requirements, dispute resolution, security, and applicable law."],
      ["Your choices and contact", "You may ask to access, correct, or delete personal information, subject to legal and operational retention requirements. You can limit cookies through browser settings and unsubscribe from promotional email using the message instructions. Questions or privacy requests may be sent to main@myspecialistcrew.com. Specialist Crew LLC is located in Fort Myers, Florida, USA."],
    ],
  },
  "/faq": {
    path: "/faq",
    title: "Frequently Asked Questions | Specialist Crew",
    description: "Explore answers about Meta Ads, web design, SEO, CRM, and AI automation, including project scope and the growth systems Specialist Crew builds.",
    sections: [
      ["Services and project scope", "Find answers about Specialist Crew's advertising, website, SEO, CRM, and automation services. The interactive FAQ includes English and Spanish answers."],
      ["Discuss your project", "For questions specific to your business, contact Specialist Crew with your goals, current systems, and the services you are considering."],
    ],
  },
  "/terms": {
    path: "/terms",
    title: "Terms & Conditions | Specialist Crew",
    description: "Review the terms and conditions for using Specialist Crew's website and marketing, web development, CRM, and automation services.",
    sections: [
      ["Website and services", "These terms apply to using the Specialist Crew LLC website and engaging its digital marketing, web development, CRM, and automation services."],
      ["Service agreements", "Services are agreed upon in a separate written proposal or service agreement. If these terms conflict with a signed service agreement, the signed agreement prevails."],
    ],
  },
  "/pricing": {
    path: "/pricing",
    lang: "en",
    title: "All-Inclusive Marketing Pricing & Plans | Specialist Crew",
    h1: "A system that brings new clients to your business every month",
    description: "All-inclusive monthly marketing plans for service businesses: Meta, Google & multi-platform ads, VSL landing page, CRM, WhatsApp AI agent, and Google reviews.",
    image: "/pricing/og-pricing-en.jpg",
    structuredData: getStructuredData("/pricing"),
    intro: "Ads, sales landing page, CRM, artificial intelligence, and follow-up — all built and managed by our team. One single monthly payment with ad spend included.",
    sections: [
      ["1. Meta, Google & Multi-Platform Ads", "We put your work in front of local homeowners who do not know you yet across Meta (Facebook & Instagram), Google, TikTok, and more, using 3–4 strong videos and targeted ad spend — one ad per service, only in the cities you serve, with your own real job photos and videos."],
      ["2. VSL Sales Landing Page", "Instead of sending ad clicks to Instagram or a cluttered site, visitors land on a dedicated service page with a short 1–3 minute Video Sales Letter (VSL) and a single CTA button to request an estimate."],
      ["3. WhatsApp AI Agent", "Replies instantly 24/7 in English or Spanish, qualifies the lead (service, city, dimensions, photos, timeline), and books the visit so you only talk to ready buyers."],
      ["4. CRM & Automated Follow-Up", "Every inquiry is logged with its estimate, quote, and status (new, visited, quoted, closed). Leads who do not reply automatically receive follow-ups at 2, 5, and 10 days, plus monthly reporting."],
      ["5. Google Business Profile & Reviews", "Complete Google Business Profile optimization, consistent NAP across Google, Instagram, Facebook, and your website, plus automated review requests sent after each completed job."],
      ["Three All-Inclusive Monthly Plans", "Starter ($3,000/mo): Meta Ads with ad spend included, CRM, filtered WhatsApp leads, Google profile & reviews, monthly report, first month with no contract. Full Program (from $5,000/mo): Everything in Starter plus higher ad spend, WhatsApp AI agent, 2/5/10-day automated follow-up, VSL landing page, automated reviews, and scheduled content — first month with no contract. Custom (+$5,000/mo): Everything in Full Program plus higher ad budget for high-ticket trades (roofing, pools, remodeling, construction), AI voice agent, full website, multiple landing pages, and monthly video editing."],
      ["30-Day Campaign Examples & How We Start", "Past 30-day campaign examples (not a guarantee): Pergolas & patios (297 results, $1,700 spend, $5.72 each), Local jewelry (164 leads, $800 spend, $4.88 each), HVAC (47 leads, $1,400 spend, $29.79 each), Pools (38 leads, $1,180 spend, $31.05 each). Start with a 15-minute call, full setup, ad launch, and month-end report with no contract on month one."],
    ],
  },
  "/precios": {
    path: "/precios",
    lang: "es",
    title: "Planes y Precios | Specialist Crew",
    h1: "Un sistema que trae clientes nuevos a tu negocio cada mes",
    description: "Planes mensuales todo incluido para negocios de servicio: anuncios en Meta, Google y más plataformas, landing con video, CRM, WhatsApp con IA y reseñas.",
    image: "/pricing/og-pricing-es.jpg",
    structuredData: getStructuredData("/precios"),
    intro: "Anuncios, página de ventas, CRM, inteligencia artificial y seguimiento, todo armado y manejado por nosotros. Un solo pago al mes, con los anuncios incluidos.",
    sections: [
      ["1. Anuncios en Meta, Google y más plataformas", "Ponemos tus trabajos delante de dueños de casa de tu zona que todavía no te conocen en Meta (Facebook e Instagram), Google, TikTok y demás plataformas: un anuncio por servicio, solo en las ciudades donde trabajas, con tus propios videos y fotos de obras reales."],
      ["2. Landing page de ventas con VSL", "El anuncio manda a una sola página hecha para un servicio, con un video corto de 1 a 3 minutos (VSL) y un solo botón para pedir el estimado."],
      ["3. Agente de WhatsApp con IA", "Contesta al momento 24/7 en español o inglés, hace las preguntas clave (servicio, zona, medidas, fotos, para cuándo) y agenda la visita."],
      ["4. CRM y seguimiento automático", "Cada persona queda guardada en un tablero (nuevo, visitado, cotizado, cerrado) con recordatorios automáticos a los 2, 5 y 10 días y reporte mensual."],
      ["5. Google y reseñas", "Ficha de Google completa, mismos datos en todos los canales y pedido de reseña automático al terminar cada trabajo."],
      ["Tres planes mensuales todo incluido", "Arranque ($3,000/mes): anuncios en Meta con inversión incluida, CRM, contactos filtrados a WhatsApp, ficha de Google, reseñas y reporte mensual, primer mes sin contrato. Programa Completo (desde $5,000/mes): todo lo de Arranque más mayor inversión en anuncios, agente de WhatsApp con IA, seguimiento a los 2, 5 y 10 días, landing con VSL, reseñas automáticas y contenido programado, primer mes sin contrato. A la medida (+$5,000/mes): todo lo del Programa Completo más mayor presupuesto publicitario, agente de voz, web completa, varias landings y videos cada mes."],
      ["Resultados de campañas de 30 días y cómo empezamos", "Ejemplos de campañas anteriores de 30 días (no es una garantía): Pérgolas y patios (297 resultados, $1,700, $5.72 c/u), Joyería local (164 leads, $800, $4.88 c/u), HVAC (47 leads, $1,400, $29.79 c/u), Piscinas (38 leads, $1,180, $31.05 c/u). Empezamos con una llamada de 15 minutos, armamos todo, arrancan los anuncios y al final del mes ves el reporte sin contrato el primer mes."],
    ],
  },
  "/me": {
    path: "/me",
    title: "Specialist Crew | Digital Business Card",
    description: "Connect with Specialist Crew through our digital business card. Find contact details, explore business and social links, and save our contact information.",
    sections: [
      ["Connect with Specialist Crew", "Open our digital business card to view contact details, business and social links, and download a contact card."],
    ],
  },
};

export const contentPaths = Object.freeze(Object.keys(pages));

export function getPage(pathname) {
  return pages[pathname] ?? null;
}

export function pageToMarkdown(page) {
  if (page.lang === "es") {
    return `# ${page.h1}\n\n${page.intro}\n\n${page.sections.map(([heading, body]) => `## ${heading}\n\n${body}`).join("\n\n")}\n\n## Contacto y enlaces\n\n- WhatsApp: https://wa.me/12397105099\n- Teléfono: +1 (239) 710-5099\n- Planes y Precios (Español): ${SITE_URL}/precios\n- Pricing & Plans (English): ${SITE_URL}/pricing\n- Agencia en español: ${spanishAgencyUrl}\n- Home (English): ${SITE_URL}/\n- Meta Ads (English): ${metaAdsUrl}\n- Sitemap: ${SITE_URL}/sitemap.xml\n`;
  }
  const portfolio = page.portfolio?.length
    ? `\n\n## Selected website projects\n\n${page.portfolio.map(project => `- [${project.title}](${project.url}): ${project.description}`).join("\n")}` : "";
  return `# ${page.h1 ?? page.title}\n\n${page.intro ?? page.description}\n\n${page.sections.map(([heading, body]) => `## ${heading}\n\n${body}`).join("\n\n")}${portfolio}\n\n## Authoritative links\n\n- Website: ${SITE_URL}/\n- Pricing & Plans (English): ${SITE_URL}/pricing\n- Planes y Precios (Español): ${SITE_URL}/precios\n- Auto Dealer Marketing: ${SITE_URL}${autoDealerPath}\n- Web Design in Fort Myers: ${SITE_URL}${webDesignPath}\n- Meta Ads in Fort Myers: ${metaAdsUrl}\n- Agencia en español: ${spanishAgencyUrl}\n- About: ${SITE_URL}/about\n- Contact: ${SITE_URL}/contact\n- Privacy: ${SITE_URL}/privacy\n- Sitemap: ${SITE_URL}/sitemap.xml\n- Agent guidance: ${SITE_URL}/llms.txt\n`;
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function pageToHtml(page) {
  const sections = page.sections
    .map(([heading, body]) => `<section><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(body)}</p></section>`)
    .join("");
  if (page.lang === "es") {
    return `<main id="static-content" lang="es"><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.intro)}</p>${sections}<nav aria-label="Contacto e idiomas"><a href="https://wa.me/12397105099?text=${encodeURIComponent("Hola, me interesa una consulta de marketing en español.")}">Hablar por WhatsApp</a> · <a href="tel:+12397105099">Llamar al (239) 710-5099</a> · <a href="/precios">Planes y Precios</a> · <a href="/pricing" lang="en">Pricing (English)</a> · <a href="/" lang="en">English</a> · <a href="${metaAdsPath}">Meta Ads (en inglés)</a></nav></main>`;
  }
  const portfolio = page.portfolio?.length
    ? `<section><h2>Selected website projects</h2>${page.portfolio.map(project => `<article><h3><a href="${escapeHtml(project.url)}" rel="noopener noreferrer">${escapeHtml(project.title)}</a></h3><img src="${escapeHtml(project.image)}" alt="${escapeHtml(project.alt)}" loading="lazy" /><p>${escapeHtml(project.description)}</p></article>`).join("")}</section>` : "";
  return `<main id="static-content"><h1>${escapeHtml(page.h1 ?? page.title)}</h1><p>${escapeHtml(page.intro ?? page.description)}</p>${sections}${portfolio}<nav aria-label="Company information"><a href="/">Home</a> · <a href="${spanishAgencyPath}" lang="es">Español</a> · <a href="/pricing">Pricing</a> · <a href="/precios" lang="es">Precios (Español)</a> · <a href="${autoDealerPath}">Auto Dealer Marketing</a> · <a href="${contractorPath}">Contractor Marketing</a> · <a href="${webDesignPath}">Web Design in Fort Myers</a> · <a href="${metaAdsPath}">Meta Ads in Fort Myers</a> · <a href="/about">About</a> · <a href="/contact">Contact</a> · <a href="/faq">FAQ</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/me">Digital Business Card</a> · <a href="/llms.txt">AI agent guidance</a></nav></main>`;
}