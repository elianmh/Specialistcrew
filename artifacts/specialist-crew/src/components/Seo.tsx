import { useEffect } from "react";

const SITE_URL = "https://myspecialistcrew.com";
const SOCIAL_IMAGE = `${SITE_URL}/opengraph.jpg`;

type SeoProps = {
  title: string;
  description: string;
  path?: string;
  type?: "website" | "article";
  noIndex?: boolean;
  lang?: "en" | "es";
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
}: SeoProps) {
  useEffect(() => {
    const canonical = `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
    document.title = title;
    document.documentElement.lang = lang;
    document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach(link => link.remove());
    if (path === "/" || path === "/agencia-de-marketing-fort-myers") {
      for (const [language, route] of [
        ["en", "/"], ["es", "/agencia-de-marketing-fort-myers"], ["x-default", "/"],
      ]) {
        const link = document.createElement("link");
        link.rel = "alternate";
        link.hreflang = language;
        link.href = `${SITE_URL}${route}`;
        document.head.appendChild(link);
      }
    }
    setCanonical(canonical);
    setMeta("name", "description", description);
    setMeta("name", "robots", noIndex ? "noindex, nofollow" : "index, follow");
    setMeta("property", "og:type", type);
    setMeta("property", "og:locale", lang === "es" ? "es_US" : "en_US");
    setMeta("property", "og:url", canonical);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:image", SOCIAL_IMAGE);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    setMeta("name", "twitter:image", SOCIAL_IMAGE);
  }, [description, noIndex, path, title, type, lang]);

  return null;
}