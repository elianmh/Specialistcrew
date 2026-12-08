import metaAds from "../meta-ads-content.json" with { type: "json" };
import webDesign from "../web-design-content.json" with { type: "json" };
import autoDealer from "../auto-dealer-content.json" with { type: "json" };
import contractor from "../contractor-content.json" with { type: "json" };
import spanishAgency from "../spanish-agency-content.json" with { type: "json" };
import home from "./home-schema.json" with { type: "json" };

export const SITE_URL = "https://myspecialistcrew.com";
export const SCHEMA_ID = "page-structured-data";
export const spanishAgencyPath = "/agencia-de-marketing-fort-myers";
export const pricingEnPath = "/pricing";
export const pricingEsPath = "/precios";

const services = {
  "/meta-ads-fort-myers": {
    content: metaAds,
    name: "Meta Ads management in Fort Myers",
    serviceType: "Facebook and Instagram advertising management",
    areaServed: ["Fort Myers, Florida", "Cape Coral, Florida"],
    breadcrumb: "Meta Ads in Fort Myers",
  },
  "/web-design-fort-myers": {
    content: webDesign,
    name: "Web Design in Fort Myers, FL",
    serviceType: "Website design and development",
  },
  "/auto-dealer-marketing": {
    content: autoDealer,
    name: "Marketing for Car Dealerships",
    serviceType: "Auto dealership digital marketing",
    areaServed: { "@type": "Country", name: "United States" },
  },
  "/contractor-marketing-fort-myers": {
    content: contractor,
    name: "Contractor Marketing in Fort Myers",
    serviceType: "Digital marketing for contractors",
  },
  [spanishAgencyPath]: {
    content: spanishAgency,
    name: "Marketing digital en Fort Myers",
    lang: "es",
  },
};

/** The same content JSON is rendered by the pages and used for their FAQ schema. */
export function getStructuredData(path) {
  if (path === "/") return home;
  if (path === "/about") return {
    "@context": "https://schema.org",
    "@graph": [
      ...home["@graph"].filter(entity =>
        entity["@id"] === `${SITE_URL}/#organization` || entity["@type"] === "Person"),
      {
        "@type": "AboutPage", "@id": `${SITE_URL}/about#webpage`,
        url: `${SITE_URL}/about`, name: "About Specialist Crew",
        about: [{ "@id": `${SITE_URL}/#organization` }, { "@id": `${SITE_URL}/#founder` }],
        inLanguage: "en",
      },
    ],
  };
  if (path === pricingEnPath || path === pricingEsPath) {
    const isEs = path === pricingEsPath;
    const url = `${SITE_URL}${path}`;
    const imageUrl = `${SITE_URL}/pricing/${isEs ? "og-pricing-es.jpg" : "og-pricing-en.jpg"}`;
    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": `${url}#webpage`,
          url,
          name: isEs ? "Planes y Precios | Specialist Crew" : "All-Inclusive Marketing Pricing & Plans | Specialist Crew",
          description: isEs
            ? "Planes mensuales todo incluido para negocios de servicio: anuncios en Meta, Google y más plataformas, landing con video, CRM, WhatsApp con IA y reseñas."
            : "All-inclusive monthly marketing plans for service businesses: Meta, Google & multi-platform ads, VSL landing page, CRM, WhatsApp AI agent, and Google reviews.",
          inLanguage: isEs ? "es" : "en",
          primaryImageOfPage: {
            "@type": "ImageObject",
            url: imageUrl,
            width: 1200,
            height: 630,
          },
        },
        {
          "@type": "Service",
          "@id": `${url}#service`,
          name: isEs
            ? "Sistema mensual todo incluido de marketing, CRM e IA"
            : "All-Inclusive Monthly Marketing, CRM & AI System",
          serviceType: isEs
            ? "Anuncios en Meta, Google y más plataformas, landing con VSL, CRM, agente de WhatsApp con IA y reseñas de Google"
            : "Meta, Google & multi-platform ads, VSL landing pages, CRM automation, WhatsApp AI agent, and Google reviews",
          url,
          provider: { "@type": "Organization", name: "Specialist Crew", url: `${SITE_URL}/` },
          areaServed: ["Fort Myers, Florida", "Cape Coral, Florida", "Southwest Florida", "United States"],
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: isEs ? "Planes mensuales todo incluido" : "All-Inclusive Monthly Plans",
            itemListElement: [
              {
                "@type": "Offer",
                name: isEs ? "Arranque" : "Starter",
                description: isEs
                  ? "Anuncios en Meta con inversión incluida, CRM, contactos filtrados a WhatsApp, ficha de Google, reseñas y reporte mensual. Primer mes sin contrato."
                  : "Meta Ads with ad spend included, CRM, filtered WhatsApp leads, Google Business Profile, review system, and monthly reporting. First month with no contract.",
                priceSpecification: {
                  "@type": "UnitPriceSpecification",
                  price: 3000,
                  priceCurrency: "USD",
                  unitCode: "MON",
                },
              },
              {
                "@type": "Offer",
                name: isEs ? "Programa Completo" : "Full Program",
                description: isEs
                  ? "Todo lo de Arranque más mayor inversión en anuncios, agente de WhatsApp con IA, seguimiento automático a los 2, 5 y 10 días, landing page con VSL y contenido programado."
                  : "Everything in Starter plus higher ad spend, WhatsApp AI agent, automated 2/5/10-day follow-up, VSL sales landing page, automated reviews, and scheduled content.",
                priceSpecification: {
                  "@type": "UnitPriceSpecification",
                  minPrice: 5000,
                  priceCurrency: "USD",
                  unitCode: "MON",
                },
              },
              {
                "@type": "Offer",
                name: isEs ? "A la medida" : "Custom",
                description: isEs
                  ? "Todo lo del Programa Completo más mayor presupuesto publicitario, agente de voz para llamadas, sitio web completo, varias landings y edición de videos."
                  : "Everything in Full Program plus higher ad spend, AI voice agent for calls, full website, multiple landing pages, and monthly video editing.",
                priceSpecification: {
                  "@type": "UnitPriceSpecification",
                  minPrice: 5000,
                  priceCurrency: "USD",
                  unitCode: "MON",
                },
              },
            ],
          },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: isEs ? "Inicio" : "Home", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: isEs ? "Planes y Precios" : "Pricing", item: url },
          ],
        },
      ],
    };
  }
  const service = services[path];
  if (!service) return null;
  const { content, name, serviceType, breadcrumb, lang = "en" } = service;
  const url = `${SITE_URL}${path}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage", "@id": `${url}#webpage`,
        url, name: content.title, description: content.description, inLanguage: lang,
      },
      {
        "@type": "Service", "@id": `${url}#service`,
        name, ...(serviceType ? { serviceType } : {}),
        url, description: content.description,
        provider: { "@type": "Organization", name: "Specialist Crew", url: `${SITE_URL}/` },
        areaServed: service.areaServed ?? ["Fort Myers, Florida", "Cape Coral, Florida", "Southwest Florida"],
        ...(lang === "es" ? {
          availableChannel: {
            "@type": "ServiceChannel",
            servicePhone: { "@type": "ContactPoint", telephone: "+1-239-710-5099", availableLanguage: ["es", "en"] },
          },
        } : {}),
      },
      {
        "@type": "FAQPage", "@id": `${url}#faq`, inLanguage: lang,
        mainEntity: content.faqs.map(({ question, answer }) => ({
          "@type": "Question", name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: lang === "es" ? "Home (English)" : "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: breadcrumb ?? content.h1, item: url },
        ],
      },
    ],
  };
}

export function getLanguageAlternates(path) {
  if (path === "/" || path === spanishAgencyPath) {
    return [["en", "/"], ["es", spanishAgencyPath], ["x-default", "/"]];
  }
  if (path === pricingEnPath || path === pricingEsPath) {
    return [["en", pricingEnPath], ["es", pricingEsPath], ["x-default", pricingEnPath]];
  }
  return [];
}

/** Escape '<' even in JSON script text to prevent an embedded closing script tag. */
export function serializeStructuredData(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
