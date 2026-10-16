import { readFileSync } from "node:fs";
import { getStructuredData } from "../shared/structured-data.mjs";

export const autoDealerPath = "/auto-dealer-marketing";

export function buildAutoDealerPage() {
  const content = JSON.parse(readFileSync(new URL("../auto-dealer-content.json", import.meta.url), "utf8"));
  return {
    ...content,
    path: autoDealerPath,
    sections: [
      ...content.sections.map(({ heading, body }) => [heading, body]),
      ...content.faqs.map(({ question, answer }) => [question, answer]),
    ],
    structuredData: getStructuredData(autoDealerPath),
  };
}
