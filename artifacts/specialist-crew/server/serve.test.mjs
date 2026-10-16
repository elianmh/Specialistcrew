import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createAppServer, isSpaRoute } from "./serve.mjs";
import { getPage } from "./content.mjs";

test("recognizes only published SPA routes", () => {
  assert.equal(isSpaRoute("/contact"), true);
  assert.equal(isSpaRoute("/meta-ads-fort-myers"), true);
  assert.equal(isSpaRoute("/bienvenida"), true);
  assert.equal(isSpaRoute("/formularios/12345678-1234-1234-1234-123456789abc"), true);
  assert.equal(isSpaRoute("/formularios/no-existe"), false);
  assert.equal(isSpaRoute("/em/team-member"), true);
  assert.equal(isSpaRoute("/does-not-exist"), false);
});

test("serves HTML, Markdown, assets, and real 404 statuses", async (t) => {
  const dist = mkdtempSync(join(tmpdir(), "specialist-crew-"));
  mkdirSync(join(dist, "assets"));
  writeFileSync(
    join(dist, "index.html"),
    '<html><head><title>Home</title><meta name="description" content="Home description" /><meta property="og:title" content="Home" /><meta property="og:url" content="https://myspecialistcrew.com/" /><meta name="twitter:description" content="Home description" /><link rel="canonical" href="https://myspecialistcrew.com/" /><script>document.documentElement.classList.add("js");</script><style>.js #static-content { display: none; }</style></head><body><div id="root"></div></body></html>',
  );
  writeFileSync(join(dist, "assets", "app.js"), "console.log('ok')");
  const server = createAppServer(dist);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;

  const home = await fetch(`${origin}/`);
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert.match(homeHtml, /Specialist Crew/);
  assert.match(homeHtml, /\.js #static-content\s*\{\s*display:\s*none;\s*\}/);

  const onboarding = await fetch(`${origin}/bienvenida`);
  assert.equal(onboarding.status, 200);
  assert.equal(onboarding.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.equal(onboarding.headers.get("referrer-policy"), "no-referrer");

  const markdown = await fetch(`${origin}/about`, { headers: { Accept: "text/markdown" } });
  assert.equal(markdown.status, 200);
  assert.match(markdown.headers.get("content-type"), /^text\/markdown/);
  assert.equal(markdown.headers.get("vary"), "Accept, Accept-Encoding");
  assert.ok((await markdown.text()).length > 500);

  const service = await fetch(`${origin}/meta-ads-fort-myers`);
  assert.equal(service.status, 200);
  const serviceHtml = await service.text();
  const page = getPage("/meta-ads-fort-myers");
  assert.ok(serviceHtml.includes(`<title>${page.title}</title>`));
  assert.match(serviceHtml, /rel="canonical" href="https:\/\/myspecialistcrew.com\/meta-ads-fort-myers"/);
  assert.match(serviceHtml, /property="og:url" content="https:\/\/myspecialistcrew.com\/meta-ads-fort-myers"/);
  assert.equal((serviceHtml.match(/<h1>/g) ?? []).length, 1);
  const schema = JSON.parse(serviceHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const faq = schema["@graph"].find(entity => entity["@type"] === "FAQPage");
  assert.equal(faq.mainEntity.length, page.faqs.length);
  assert.ok(serviceHtml.includes(page.faqs[0].question));
  const serviceMarkdown = await fetch(`${origin}/meta-ads-fort-myers`, { headers: { Accept: "text/markdown" } });
  assert.match(serviceMarkdown.headers.get("content-type"), /^text\/markdown/);
  assert.ok((await serviceMarkdown.text()).includes(page.h1));
  const slash = await fetch(`${origin}/meta-ads-fort-myers/`, { redirect: "manual" });
  assert.equal(slash.status, 301);
  assert.equal(slash.headers.get("location"), "/meta-ads-fort-myers");

  const asset = await fetch(`${origin}/assets/app.js`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get("content-type"), /^text\/javascript/);

  const missing = await fetch(`${origin}/does-not-exist`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /sitemap\.xml/);
});