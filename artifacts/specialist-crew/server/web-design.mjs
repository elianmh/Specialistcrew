import { readFileSync } from "node:fs";
import { getStructuredData } from "../shared/structured-data.mjs";

export const webDesignPath = "/web-design-fort-myers";

export function buildWebDesignPage() {
  const content = JSON.parse(readFileSync(new URL("../web-design-content.json", import.meta.url), "utf8"));
  return {
    ...content,
    path: webDesignPath,
    sections: [
      ...content.sections.map(({ heading, body }) => [heading, body]),
      ...content.faqs.map(({ question, answer }) => [question, answer]),
    ],
    structuredData: getStructuredData(webDesignPath),
  };
}
