import { readFileSync } from "node:fs";

export const contractorPath = "/contractor-marketing-fort-myers";

export function buildContractorPage(siteUrl) {
  const content = JSON.parse(readFileSync(new URL("../contractor-content.json", import.meta.url), "utf8"));
  const url = `${siteUrl}${contractorPath}`;
  return {
    ...content,
    path: contractorPath,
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
          name: "Contractor Marketing in Fort Myers",
          serviceType: "Digital marketing for contractors", url,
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
