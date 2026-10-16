import { readFileSync } from "node:fs";
import ts from "typescript";
import { buildXml } from "../../api-server/src/routes/sitemap.ts";
import { contentPaths, SITE_URL } from "./content.mjs";
import { EXACT_ROUTES, PREFIX_ROUTES } from "./serve.mjs";
import { publicRoutes, unlistedRoutes, dynamicRoutes } from "./route-policy.mjs";

// Parse TSX instead of matching source formatting with a regular expression.
export function readAppRoutes(source) {
  const file = ts.createSourceFile("App.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const paths = [];
  let catchalls = 0;
  function visit(node) {
    if ((ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) && node.tagName.getText(file) === "Route") {
      const path = node.attributes.properties.find(prop => ts.isJsxAttribute(prop) && prop.name.getText(file) === "path");
      if (!path) {
        catchalls++;
      } else {
        const value = path.initializer;
        const literal = value && (ts.isStringLiteral(value) ? value : ts.isJsxExpression(value) ? value.expression : undefined);
        if (!literal || !ts.isStringLiteral(literal)) {
          throw new Error("App.tsx: Route path must be a string literal so route coverage can be verified.");
        }
        paths.push(literal.text);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  if (catchalls !== 1) throw new Error("App.tsx: expected exactly one NotFound fallback route.");
  return paths;
}

export function readRouteSnapshot() {
  const xml = buildXml();
  const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  const llms = readFileSync(new URL("../public/llms.txt", import.meta.url), "utf8");
  const links = [...llms.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map(match => match[1]);
  const localPaths = (urls, label) => urls.map(url => {
    const parsed = new URL(url);
    if (parsed.origin !== SITE_URL || parsed.search || parsed.hash) {
      throw new Error(`${label}: noncanonical URL ${url}`);
    }
    return parsed.pathname;
  });
  return {
    app: readAppRoutes(readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8")),
    server: [...EXACT_ROUTES],
    prefixes: [...PREFIX_ROUTES],
    content: [...contentPaths],
    sitemap: localPaths(locations, "sitemap"),
    llms: localPaths(links, "llms.txt").filter(path => path !== "/sitemap.xml"),
  };
}

export function routeDiagnostics(snapshot) {
  const errors = [];
  function compare(label, actual, expected) {
    for (const path of new Set(actual)) {
      if (!expected.includes(path)) errors.push(`${label}: unexpected/unclassified route ${path}`);
    }
    for (const path of expected) {
      if (!actual.includes(path)) errors.push(`${label}: missing route ${path}`);
    }
    if (new Set(actual).size !== actual.length) errors.push(`${label}: duplicate routes`);
  }
  const paths = publicRoutes.map(route => route.path);
  const patterns = dynamicRoutes.map(route => route.path);
  compare("App.tsx", snapshot.app, [...paths, ...unlistedRoutes]);
  compare("serve.mjs exact routes", snapshot.server, [...paths, ...unlistedRoutes.filter(path => !patterns.includes(path))]);
  compare("serve.mjs prefixes", snapshot.prefixes, dynamicRoutes.flatMap(route => route.prefix ? [route.prefix] : []));
  compare("content.mjs", snapshot.content, publicRoutes.filter(route => route.markdown).map(route => route.path));
  compare("sitemap", snapshot.sitemap, paths);
  compare("llms.txt", snapshot.llms, publicRoutes.filter(route => route.llms).map(route => route.path));
  for (const route of publicRoutes) {
    if ((!route.markdown || !route.llms) && !route.exception) errors.push(`Policy: explain the exception for ${route.path}`);
  }
  return errors;
}
