import { readFileSync } from "node:fs";

export const webDesignPath = "/web-design-fort-myers";

export function buildWebDesignPage(siteUrl) {
  const content = JSON.parse(readFileSync(new URL("../web-design-content.json", import.meta.url), "utf8"));
  const url = `${siteUrl}${webDesignPath}`;
  return {
    ...content,
    path: webDesignPath,
    sections: [
      ...content.sections.map(({ heading, body }) => [heading, body]),
      ...content.faqs.map(({ question, answer }) => [question, answer]),
    ],
    structuredData: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage", "@id": `${url}#webpage`,
          name: content.title, description: content.description, url, inLanguage: "en",
        },
        {
          "@type": "Service", "@id": `${url}#service`,
          name: "Web Design in Fort Myers, FL",
          serviceType: "Website design and development", url,
          description: content.description,
          provider: { "@type": "Organization", name: "Specialist Crew", url: `${siteUrl}/` },
          areaServed: ["Fort Myers, Florida", "Cape Coral, Florida", "Southwest Florida"],
        },
        {
          "@type": "FAQPage", "@id": `${url}#faq`,
          mainEntity: content.faqs.map(({ question, answer }) => ({
            "@type": "Question", name: question,
            acceptedAnswer: { "@type": "Answer", text: answer },
          })),
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
            { "@type": "ListItem", position: 2, name: content.h1, item: url },
          ],
        },
      ],
    },
  };
}
