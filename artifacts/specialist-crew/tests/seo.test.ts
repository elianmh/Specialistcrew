import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Seo from "../src/components/Seo";
import { createAppServer } from "../server/serve.mjs";
import { getPage } from "../server/content.mjs";
import {
  getLanguageAlternates, getStructuredData, SCHEMA_ID, serializeStructuredData, SITE_URL,
} from "../shared/structured-data.mjs";

const routes = [
  "/", "/about", "/auto-dealer-marketing", "/meta-ads-fort-myers", "/web-design-fort-myers",
  "/agencia-de-marketing-fort-myers", "/contractor-marketing-fort-myers", "/pricing", "/precios",
];
const schemaSelector = 'script[type="application/ld+json"]';

test("organization schema uses a recognized business type and a typed primary image", () => {
  for (const path of ["/", "/about"]) {
    const graph = getStructuredData(path)!["@graph"] as Record<string, any>[];
    const organization = graph.find(entity => entity["@id"] === `${SITE_URL}/#organization`)!;
    assert.deepEqual(organization["@type"], ["Organization", "ProfessionalService"]);
  }
  const graph = getStructuredData("/")!["@graph"] as Record<string, any>[];
  assert.equal(graph.find(entity => entity["@type"] === "WebPage")!.primaryImageOfPage["@type"], "ImageObject");
});

function assertHead(document: Document, path: string) {
  const page = getPage(path);
  const url = `${SITE_URL}${path}`;
  assert.equal(document.title, page.title, path);
  assert.equal(document.documentElement.lang, page.lang ?? "en", path);
  const canonicals = document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]');
  assert.equal(canonicals.length, 1);
  assert.equal(canonicals[0].href, url);
  for (const [selector, expected] of [
    ['meta[name="description"]', page.description],
    ['meta[property="og:title"]', page.title],
    ['meta[property="og:description"]', page.description],
    ['meta[property="og:url"]', url],
    ['meta[property="og:locale"]', page.lang === "es" ? "es_US" : "en_US"],
    ['meta[name="twitter:title"]', page.title],
    ['meta[name="twitter:description"]', page.description],
  ]) {
    const tags = document.head.querySelectorAll<HTMLMetaElement>(selector);
    assert.equal(tags.length, 1, `${path}: ${selector}`);
    assert.equal(tags[0].content, expected);
  }
  assert.deepEqual(
    Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]'),
      link => [link.hreflang, link.href]),
    getLanguageAlternates(path).map(([lang, route]) => [lang, `${SITE_URL}${route}`]),
  );
  const scripts = document.head.querySelectorAll(schemaSelector);
  assert.equal(scripts.length, 1, `${path}: only the current graph may exist`);
  assert.equal(scripts[0].id, SCHEMA_ID);
  const data = JSON.parse(scripts[0].textContent!);
  assert.deepEqual(data, getStructuredData(path));
  const faq = data["@graph"].find(entity => entity["@type"] === "FAQPage");
  assert.deepEqual(
    faq?.mainEntity.map(entity => [entity.name, entity.acceptedAnswer.text]) ?? [],
    page.faqs?.map(({ question, answer }) => [question, answer]) ?? [],
  );
}

test("direct loads return the current graph, visible FAQs, canonical and language without JS", async t => {
  const dist = mkdtempSync(join(tmpdir(), "crew-seo-"));
  // Use the real HTML shell, seeded as a Vite build would be with the home graph.
  const shell = readFileSync(new URL("../index.html", import.meta.url), "utf8")
    .replace("</head>", `<script id="${SCHEMA_ID}" type="application/ld+json">${serializeStructuredData(getStructuredData("/")!)}</script></head>`);
  writeFileSync(join(dist, "index.html"), shell);
  const server = createAppServer(dist);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise<void>(resolve => server.close(() => resolve()));
    rmSync(dist, { recursive: true, force: true });
  });
  const address = server.address() as { port: number };
  for (const path of routes) {
    const response = await fetch(`http://127.0.0.1:${address.port}${path}?campaign=seo`);
    assert.equal(response.status, 200);
    const dom = new JSDOM(await response.text());
    const document = dom.window.document;
    assertHead(document, path);
    assert.equal(document.querySelectorAll("h1").length, 1);
    const visible = document.querySelector("#static-content")!.textContent!;
    for (const { question, answer } of getPage(path).faqs ?? []) {
      assert.ok(visible.includes(question));
      assert.ok(visible.includes(answer));
    }
    dom.window.close();
  }
  for (const path of ["/faq", "/does-not-exist"]) {
    const response = await fetch(`http://127.0.0.1:${address.port}${path}`);
    const dom = new JSDOM(await response.text());
    assert.equal(dom.window.document.querySelectorAll(schemaSelector).length, 0, path);
    dom.window.close();
  }
});

test("Wouter transitions replace server graphs, including round trips and browser back/forward", async () => {
  const dom = new JSDOM('<html><head></head><body><div id="root"></div></body></html>', { url: "https://preview.example/" });
  for (const name of ["window", "document", "location", "history", "Event", "MouseEvent"]) {
    Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name] });
  }
  for (const name of ["addEventListener", "removeEventListener", "dispatchEvent"]) {
    Object.defineProperty(globalThis, name, { configurable: true, value: dom.window[name].bind(dom.window) });
  }
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  // Import after installing the browser globals so Wouter patches the History API.
  const { Router, Route, Switch, Link, useLocation } = await import("wouter");
  const { navigate } = await import("wouter/use-browser-location");
  const document = dom.window.document;
  const root = createRoot(document.getElementById("root")!);
  function Page() {
    const [path] = useLocation();
    if (path === "/without-seo") return createElement("p", null, "No SEO owner");
    const page = getPage(path);
    return createElement(Seo, {
      title: page?.title ?? "No graph", description: page?.description ?? "No graph",
      path, lang: page?.lang ?? "en", noIndex: path === "/private",
    });
  }
  const app = createElement(StrictMode, null, createElement(Router, null,
    createElement(Link, { href: "/agencia-de-marketing-fort-myers", id: "spanish" }, "Español"),
    createElement(Switch, null,
      ...[...routes, "/about", "/private", "/without-seo"].map(path =>
        createElement(Route, { key: path, path, component: Page })),
    ),
  ));
  try {
    // Seed an old, unmarked server graph too; neither may survive hydration.
    document.head.innerHTML = `<script type="application/ld+json">{"stale":true}</script><script type="application/ld+json" id="${SCHEMA_ID}">{}</script>`;
    await act(async () => root.render(app));
    const originalDocument = document;
    assertHead(document, "/");
    for (const from of routes) {
      await act(async () => navigate(from));
      assertHead(document, from);
      for (const to of routes) {
        await act(async () => navigate(to));
        assertHead(document, to);
        await act(async () => navigate(from));
        assertHead(document, from);
      }
    }
    await act(async () => navigate("/"));
    await act(async () => document.getElementById("spanish")!.dispatchEvent(
      new dom.window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }),
    ));
    assertHead(document, "/agencia-de-marketing-fort-myers");
    await act(async () => navigate("/meta-ads-fort-myers?campaign=test#faq"));
    assertHead(document, "/meta-ads-fort-myers");
    for (const [direction, path] of [
      ["back", "/agencia-de-marketing-fort-myers"], ["forward", "/meta-ads-fort-myers"],
    ] as const) {
      await act(async () => {
        const popped = new Promise<void>(resolve => dom.window.addEventListener("popstate", () => resolve(), { once: true }));
        dom.window.history[direction]();
        await popped;
      });
      assertHead(document, path);
    }
    assert.equal(dom.window.document, originalDocument, "Navigation must not replace the document");
    for (const destination of ["/private", "/without-seo"]) {
      await act(async () => navigate("/agencia-de-marketing-fort-myers"));
      await act(async () => navigate(destination));
      assert.equal(document.querySelectorAll(schemaSelector).length, 0, destination);
    }
    await act(async () => navigate("/"));
    assertHead(document, "/");
    await act(async () => root.unmount());
    assert.equal(document.querySelectorAll(schemaSelector).length, 0);
  } finally {
    dom.window.close();
  }
});

test("JSON-LD serialization cannot close its script element", () => {
  const serialized = serializeStructuredData({ text: "</script><script>alert(1)</script>" });
  assert.ok(!serialized.includes("<"));
  assert.equal(JSON.parse(serialized).text, "</script><script>alert(1)</script>");
});

test("founder education is visible and agrees with company structured data", () => {
  const about = getPage("/about");
  const bio = about.sections.find(([heading]) => heading === "Meet the founder")?.[1];
  assert.ok(bio?.includes("bachelor's degree in Electronics"));
  assert.ok(bio?.includes("pursued studies in Telecommunications and Electronics"));
  for (const path of ["/", "/about"]) {
    const graph = getStructuredData(path)!["@graph"] as Record<string, any>[];
    const founder = graph.find(entity => entity["@type"] === "Person")!;
    const company = graph.find(entity => entity["@id"] === `${SITE_URL}/#organization`)!;
    assert.equal(founder.description, bio);
    assert.equal(company.founder["@id"], founder["@id"]);
    assert.equal(founder.hasCredential.name, "Bachelor's degree in Electronics");
    assert.equal(founder.hasCredential.issuer, undefined);
  }
});
