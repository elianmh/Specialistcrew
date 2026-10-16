import { readFileSync } from "node:fs";

export const autoDealerPath = "/auto-dealer-marketing";

export function buildAutoDealerPage(siteUrl) {
  const content = JSON.parse(readFileSync(new URL("../auto-dealer-content.json", import.meta.url), "utf8"));
  const url = `${siteUrl}${autoDealerPath}`;
  return {
    ...content,
    path: autoDealerPath,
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
          name: "Marketing for Car Dealerships",
          serviceType: "Auto dealership digital marketing", url,
          description: content.description,
          provider: { "@type": "Organization", name: "Specialist Crew", url: `${siteUrl}/` },
          areaServed: { "@type": "Country", name: "United States" },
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
