import { useEffect } from "react";
import {
  SITE_URL, SCHEMA_ID, getStructuredData, getLanguageAlternates, serializeStructuredData,
} from "../../shared/structured-data.mjs";
const SOCIAL_IMAGE = `${SITE_URL}/opengraph.jpg`;

type SeoProps = {
  title: string;
  description: string;
  path?: string;
  type?: "website" | "article";
  noIndex?: boolean;
  lang?: "en" | "es";
  image?: string;
  imageAlt?: string;
};

function setMeta(attribute: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(
    `meta[${attribute}="${key}"]`,
  );
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

function setCanonical(url: string) {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!element) {
    element = document.createElement("link");
    element.rel = "canonical";
    document.head.appendChild(element);
  }
  element.href = url;
}

export default function Seo({
  title,
  description,
  path = "/",
  type = "website",
  noIndex = false,
  lang = "en",
  image = SOCIAL_IMAGE,
  imageAlt,
}: SeoProps) {
  useEffect(() => {
    const route = path.startsWith("/") ? path : `/${path}`;
    const canonical = `${SITE_URL}${route}`;
    const socialImage = image.startsWith("http") ? image : `${SITE_URL}${image}`;
    // Replace the server-rendered graph, including legacy scripts without an ID.
    // There is only one route graph; never keep another page's FAQ or Service.
    document.head.querySelectorAll('script[type="application/ld+json"]').forEach(script => script.remove());
    const data = noIndex ? null : getStructuredData(route);
    let schema: HTMLScriptElement | undefined;
    if (data) {
      schema = document.createElement("script");
      schema.type = "application/ld+json";
      schema.id = SCHEMA_ID;
      schema.textContent = serializeStructuredData(data);
      document.head.appendChild(schema);
    }
    document.title = title;
    document.documentElement.lang = lang;
    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach(link => link.remove());
    for (const [language, alternatePath] of getLanguageAlternates(route)) {
      const link = document.createElement("link");
      link.rel = "alternate";
      link.hreflang = language;
      link.href = `${SITE_URL}${alternatePath}`;
      document.head.appendChild(link);
    }
    setCanonical(canonical);
    setMeta("name", "description", description);
    setMeta("name", "robots", noIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large");
    setMeta("property", "og:type", type);
    setMeta("property", "og:locale", lang === "es" ? "es_US" : "en_US");
    setMeta("property", "og:url", canonical);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:image", socialImage);
    setMeta("property", "og:image:width", "1200");
    setMeta("property", "og:image:height", "630");
    setMeta("property", "og:image:alt", imageAlt ?? title);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", socialImage);
    // Also clear the graph when the destination does not mount a Seo component.
    return () => { schema?.remove(); };
  }, [description, noIndex, path, title, type, lang, image, imageAlt]);

  return null;
}