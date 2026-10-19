import metaAds from "../meta-ads-content.json" with { type: "json" };
import webDesign from "../web-design-content.json" with { type: "json" };
import autoDealer from "../auto-dealer-content.json" with { type: "json" };
import contractor from "../contractor-content.json" with { type: "json" };
import spanishAgency from "../spanish-agency-content.json" with { type: "json" };
import home from "./home-schema.json" with { type: "json" };

export const SITE_URL = "https://myspecialistcrew.com";
export const SCHEMA_ID = "page-structured-data";
export const spanishAgencyPath = "/agencia-de-marketing-fort-myers";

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
  return path === "/" || path === spanishAgencyPath
    ? [["en", "/"], ["es", spanishAgencyPath], ["x-default", "/"]]
    : [];
}

/** Escape '<' even in JSON script text to prevent an embedded closing script tag. */
export function serializeStructuredData(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
