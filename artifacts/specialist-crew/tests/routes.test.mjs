import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { createAppServer, isSpaRoute } from "../server/serve.mjs";
import { getPage } from "../server/content.mjs";
import { publicRoutes, unlistedRoutes, dynamicRoutes } from "../server/route-policy.mjs";
import { readAppRoutes, readRouteSnapshot, routeDiagnostics } from "../server/check-routes.mjs";
import { buildXml, sitemapHandler } from "../../api-server/src/routes/sitemap.ts";

test("all client, production, content, sitemap and llms routes agree", () => {
  const errors = routeDiagnostics(readRouteSnapshot());
  assert.deepEqual(errors, [], `Route drift; update the registrations and server/route-policy.mjs:\n${errors.join("\n")}`);
});

test("guard catches additions, omissions, private links, aliases and duplicates", () => {
  const snapshot = readRouteSnapshot();
  for (const key of Object.keys(snapshot)) {
    const missing = structuredClone(snapshot);
    missing[key].pop();
    assert.ok(routeDiagnostics(missing).some(error => error.includes("missing route")), key);
    const added = structuredClone(snapshot);
    added[key].push("/new-page");
    assert.ok(routeDiagnostics(added).some(error => error.includes("/new-page")), key);
    const duplicate = structuredClone(snapshot);
    duplicate[key].push(duplicate[key][0]);
    assert.ok(routeDiagnostics(duplicate).some(error => error.includes("duplicate")), key);
  }
  for (const key of ["sitemap", "llms", "content"]) {
    for (const path of [...unlistedRoutes, "/meta-ads-fort-myers/"]) {
      const changed = structuredClone(snapshot);
      changed[key].push(path);
      assert.ok(routeDiagnostics(changed).some(error => error.includes(path)), `${key}: ${path}`);
    }
  }
  const newClient = readAppRoutes('<Route component={NotFound} /><Route\n component={Example} path={"/new-page"} />');
  assert.deepEqual(newClient, ["/new-page"]);
  assert.throws(() => readAppRoutes('<Route path={someVariable} /><Route component={NotFound} />'), /string literal/);
});

test("production server responds for every registered route and preserves crawler behavior", async t => {
  const dist = mkdtempSync(join(tmpdir(), "crew-route-guard-"));
  writeFileSync(join(dist, "index.html"), '<html><head><title>Specialist Crew</title></head><body><div id="root"></div></body></html>');
  const server = createAppServer(dist);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    rmSync(dist, { recursive: true, force: true });
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  for (const route of publicRoutes) {
    const html = await fetch(`${origin}${route.path}`, { headers: { Accept: "text/html" } });
    assert.equal(html.status, 200, route.path);
    assert.match(html.headers.get("content-type"), /^text\/html/, route.path);
    assert.match(html.headers.get("vary"), /Accept/, route.path);
    const markdown = await fetch(`${origin}${route.path}`, { headers: { Accept: "text/markdown" } });
    assert.equal(markdown.status, 200, route.path);
    assert.match(markdown.headers.get("content-type"), route.markdown ? /^text\/markdown/ : /^text\/html/, route.path);
    if (route.markdown) assert.ok((await markdown.text()).includes(getPage(route.path).h1 ?? getPage(route.path).title), route.path);
    else await markdown.text();
    await html.text();
    if (route.slashRedirect) {
      const redirected = await fetch(`${origin}${route.path}/?ref=guard`, { redirect: "manual", headers: { Accept: "text/markdown" } });
      assert.equal(redirected.status, 301, route.path);
      assert.equal(redirected.headers.get("location"), `${route.path}?ref=guard`);
    }
  }
  for (const path of [...unlistedRoutes.filter(path => !dynamicRoutes.some(route => route.path === path)), ...dynamicRoutes.flatMap(route => route.samples)]) {
    assert.equal(isSpaRoute(path), true, path);
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 200, path);
    await response.text();
    assert.equal(getPage(path), null, `Private/unlisted route must not expose Markdown: ${path}`);
  }
  for (const path of ["/not-a-page", "/new-unregistered-page", "/about/extra", "/admin-extra", "/sign-in-extra", "/formularios/not-a-uuid"]) {
    for (const accept of ["text/html", "text/markdown"]) {
      const response = await fetch(`${origin}${path}`, { headers: { Accept: accept } });
      assert.equal(response.status, 404, `${path} (${accept})`);
      assert.equal(response.headers.get("location"), null);
    }
  }
});

test("sitemap is directly available without database or auth and mounted before session middleware", () => {
  const isolated = spawnSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", `
    import assert from "node:assert/strict";
    const { buildXml, sitemapHandler } = await import(${JSON.stringify(new URL("../../api-server/src/routes/sitemap.ts", import.meta.url).href)});
    assert.match(buildXml(), /<urlset/);
    sitemapHandler({}, {
      status(value) { assert.equal(value, 200); },
      setHeader() {},
      end(value) { assert.equal(value, buildXml()); }
    }, () => assert.fail("Unexpected middleware"));
  `], { env: { NODE_ENV: "production" }, encoding: "utf8", timeout: 10_000 });
  assert.equal(isolated.status, 0, `Sitemap must load and respond in a process without database/auth environment: ${isolated.stderr}`);
  // Importing only this handler above must not load the app, Clerk or database.
  // Check placement too, without importing the app (which requires credentials).
  const app = readFileSync(new URL("../../api-server/src/app.ts", import.meta.url), "utf8");
  const mount = app.indexOf('app.get("/sitemap.xml", sitemapHandler)');
  assert.ok(mount >= 0);
  for (const middleware of ["cookieParser()", "clerkMiddleware(", 'app.use("/api", router)']) {
    assert.ok(app.indexOf(middleware) > mount, `sitemap must precede ${middleware}`);
  }
  for (const accept of ["text/html", "application/xml", "*/*"]) {
    let status;
    let body;
    const headers = new Map();
    sitemapHandler({ headers: { accept } }, {
      status(value) { status = value; },
      setHeader(key, value) { headers.set(key, value); },
      end(value) { body = value; },
    }, () => assert.fail("sitemap must not enter auth middleware"));
    assert.equal(status, 200);
    assert.equal(headers.get("Content-Type"), "application/xml; charset=utf-8");
    assert.equal(headers.has("Location"), false);
    assert.equal(body, buildXml());
    assert.doesNotMatch(body, /<lastmod>/);
  }
});
