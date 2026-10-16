import { readFileSync } from "node:fs";
import { getStructuredData } from "../shared/structured-data.mjs";

export const contractorPath = "/contractor-marketing-fort-myers";

export function buildContractorPage() {
  const content = JSON.parse(readFileSync(new URL("../contractor-content.json", import.meta.url), "utf8"));
  return {
    ...content,
    path: contractorPath,
    sections: [
      ...content.sections.map(({ heading, body }) => [heading, body]),
      ...content.faqs.map(({ question, answer }) => [question, answer]),
    ],
    structuredData: getStructuredData(contractorPath),
  };
}
