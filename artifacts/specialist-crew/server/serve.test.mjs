import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createAppServer, isSpaRoute } from "./serve.mjs";
import { contentPaths, getPage } from "./content.mjs";

test("recognizes only published SPA routes", () => {
  assert.equal(isSpaRoute("/contact"), true);
  assert.equal(isSpaRoute("/meta-ads-fort-myers"), true);
  assert.equal(isSpaRoute("/agencia-de-marketing-fort-myers"), true);
  assert.equal(isSpaRoute("/web-design-fort-myers"), true);
  assert.equal(isSpaRoute("/auto-dealer-marketing"), true);
  assert.equal(isSpaRoute("/contractor-marketing-fort-myers"), true);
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
  assert.match(homeHtml, /hreflang="es" href="https:\/\/myspecialistcrew.com\/agencia-de-marketing-fort-myers"/);
  assert.equal((homeHtml.match(/hreflang="en"/g) ?? []).length, 1);

  // All sitemap pages must identify themselves before JavaScript runs.
  for (const path of contentPaths) {
    const page = getPage(path);
    assert.equal(page.path, path);
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    const canonicals = [...html.matchAll(/<link rel="canonical" href="([^"]*)"/g)];
    assert.equal(canonicals.length, 1, path);
    assert.equal(canonicals[0][1], `https://myspecialistcrew.com${path}`, path);
    assert.ok(html.includes(`property="og:url" content="https://myspecialistcrew.com${path}"`), path);
    assert.ok(page.description.length >= 120 && page.description.length <= 160, path);
    assert.ok(homeHtml.includes(`href="${path}"`), `${path} needs an incoming internal link`);
  }

  for (const path of ["/contact", "/privacy"]) {
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<!--email_off-->[\s\S]*main@myspecialistcrew\.com[\s\S]*<!--\/email_off-->/);
    assert.doesNotMatch(html, /\/cdn-cgi\/l\/email-protection|__cf_email__/);
  }
  // This is not a real site page: fix the referring HTML, not its 404 status.
  assert.equal((await fetch(`${origin}/cdn-cgi/l/email-protection`)).status, 404);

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
  const schema = JSON.parse(serviceHtml.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const faq = schema["@graph"].find(entity => entity["@type"] === "FAQPage");
  assert.equal(faq.mainEntity.length, page.faqs.length);
  assert.ok(serviceHtml.includes(page.faqs[0].question));
  const serviceMarkdown = await fetch(`${origin}/meta-ads-fort-myers`, { headers: { Accept: "text/markdown" } });
  assert.match(serviceMarkdown.headers.get("content-type"), /^text\/markdown/);
  assert.ok((await serviceMarkdown.text()).includes(page.h1));
  const slash = await fetch(`${origin}/meta-ads-fort-myers/`, { redirect: "manual" });
  assert.equal(slash.status, 301);
  assert.equal(slash.headers.get("location"), "/meta-ads-fort-myers");

  const spanishPath = "/agencia-de-marketing-fort-myers";
  const spanishPage = getPage(spanishPath);
  const spanish = await fetch(`${origin}${spanishPath}`);
  assert.equal(spanish.status, 200);
  const spanishHtml = await spanish.text();
  assert.match(spanishHtml, /<html lang="es">/);
  assert.ok(spanishHtml.includes(`<title>${spanishPage.title}</title>`));
  assert.ok(spanishHtml.includes(`<h1>${spanishPage.h1}</h1>`));
  assert.equal((spanishHtml.match(/<h1>/g) ?? []).length, 1);
  assert.ok(spanishHtml.includes(`rel="canonical" href="https://myspecialistcrew.com${spanishPath}"`));
  assert.equal((spanishHtml.match(/hreflang="es"/g) ?? []).length, 1);
  assert.match(spanishHtml, /hreflang="en" href="https:\/\/myspecialistcrew.com\/"/);
  assert.match(spanishHtml, /href="https:\/\/wa.me\/12397105099\?text=/);
  assert.match(spanishHtml, /href="tel:\+12397105099"/);
  assert.doesNotMatch(spanishHtml, /Mazda|20 camiones|5\.0|AQUÍ VAN|X citas|Y días/);
  const spanishSchema = JSON.parse(spanishHtml.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const spanishFaq = spanishSchema["@graph"].find(entity => entity["@type"] === "FAQPage");
  assert.deepEqual(spanishFaq.mainEntity.map(entity => [entity.name, entity.acceptedAnswer.text]), spanishPage.faqs.map(faq => [faq.question, faq.answer]));
  const spanishMarkdown = await fetch(`${origin}${spanishPath}`, { headers: { Accept: "text/markdown" } });
  assert.match(spanishMarkdown.headers.get("content-type"), /^text\/markdown/);
  assert.ok((await spanishMarkdown.text()).includes(spanishPage.h1));
  const spanishSlash = await fetch(`${origin}${spanishPath}/`, { redirect: "manual" });
  assert.equal(spanishSlash.status, 301);
  assert.equal(spanishSlash.headers.get("location"), spanishPath);
  assert.doesNotMatch(serviceHtml, /hreflang=/, "The Meta Ads service is not a language alternate of the agency homepage");

  const webDesignPath = "/web-design-fort-myers";
  const webDesignPage = getPage(webDesignPath);
  const webDesign = await fetch(`${origin}${webDesignPath}`);
  assert.equal(webDesign.status, 200);
  const webDesignHtml = await webDesign.text();
  assert.match(webDesignHtml, /<html lang="en">/);
  assert.ok(webDesignHtml.includes(`<title>${webDesignPage.title}</title>`));
  assert.equal((webDesignHtml.match(/<h1>/g) ?? []).length, 1);
  assert.match(webDesignHtml, /<h1>Web Design in Fort Myers, FL<\/h1>/);
  assert.ok(webDesignHtml.includes(`rel="canonical" href="https://myspecialistcrew.com${webDesignPath}"`));
  assert.doesNotMatch(webDesignHtml, /hreflang=/);
  assert.doesNotMatch(webDesignHtml, /Mazda|20-truck|5\.0|AQUÍ VA|\$1,000|Will I own my website/);
  const webDesignSchema = JSON.parse(webDesignHtml.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const webDesignFaq = webDesignSchema["@graph"].find(entity => entity["@type"] === "FAQPage");
  assert.deepEqual(webDesignFaq.mainEntity.map(entity => [entity.name, entity.acceptedAnswer.text]), webDesignPage.faqs.map(faq => [faq.question, faq.answer]));
  assert.equal(webDesignPage.portfolio.length, 2);
  for (const project of webDesignPage.portfolio) {
    assert.ok(webDesignHtml.includes(project.image));
    assert.ok(webDesignHtml.includes(project.url));
    assert.ok(project.alt.length > 15);
  }
  assert.match(webDesignHtml, /href="\/meta-ads-fort-myers"/);
  assert.match(webDesignHtml, /href="\/agencia-de-marketing-fort-myers"/);
  const webMarkdown = await fetch(`${origin}${webDesignPath}`, { headers: { Accept: "text/markdown" } });
  assert.match(webMarkdown.headers.get("content-type"), /^text\/markdown/);
  assert.ok((await webMarkdown.text()).includes(webDesignPage.portfolio[0].title));
  const webSlash = await fetch(`${origin}${webDesignPath}/`, { redirect: "manual" });
  assert.equal(webSlash.status, 301);
  assert.equal(webSlash.headers.get("location"), webDesignPath);

  const dealerPath = "/auto-dealer-marketing";
  const dealerPage = getPage(dealerPath);
  const dealer = await fetch(`${origin}${dealerPath}`);
  assert.equal(dealer.status, 200);
  const dealerHtml = await dealer.text();
  assert.match(dealerHtml, /<html lang="en">/);
  assert.ok(dealerHtml.includes(`<title>${dealerPage.title}</title>`));
  assert.match(dealerHtml, /<h1>Marketing Agency for Car Dealerships<\/h1>/);
  assert.equal((dealerHtml.match(/<h1>/g) ?? []).length, 1);
  assert.ok(dealerHtml.includes(`rel="canonical" href="https://myspecialistcrew.com${dealerPath}"`));
  assert.ok(dealerHtml.includes(`property="og:url" content="https://myspecialistcrew.com${dealerPath}"`));
  assert.doesNotMatch(dealerHtml, /hreflang=|Mazda|20-truck|5\.0|MERCADO\/REGIÓN|TESTIMONIO REAL|\[NÚMERO\]/);
  const dealerSchema = JSON.parse(dealerHtml.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const dealerFaq = dealerSchema["@graph"].find(entity => entity["@type"] === "FAQPage");
  assert.deepEqual(dealerFaq.mainEntity.map(entity => [entity.name, entity.acceptedAnswer.text]), dealerPage.faqs.map(faq => [faq.question, faq.answer]));
  for (const href of ["/meta-ads-fort-myers", "/web-design-fort-myers", "/agencia-de-marketing-fort-myers", "/contact"]) {
    assert.ok(dealerHtml.includes(`href="${href}"`));
  }
  const dealerMarkdown = await fetch(`${origin}${dealerPath}`, { headers: { Accept: "text/markdown" } });
  assert.match(dealerMarkdown.headers.get("content-type"), /^text\/markdown/);
  assert.ok((await dealerMarkdown.text()).includes(dealerPage.h1));
  const dealerSlash = await fetch(`${origin}${dealerPath}/`, { redirect: "manual" });
  assert.equal(dealerSlash.status, 301);
  assert.equal(dealerSlash.headers.get("location"), dealerPath);

  const contractorPath = "/contractor-marketing-fort-myers";
  const contractorPage = getPage(contractorPath);
  const contractor = await fetch(`${origin}${contractorPath}`);
  assert.equal(contractor.status, 200);
  const contractorHtml = await contractor.text();
  assert.ok(contractorHtml.includes(`<title>${contractorPage.title}</title>`));
  assert.match(contractorHtml, /<h1>Contractor Marketing Agency in Fort Myers, FL<\/h1>/);
  assert.equal((contractorHtml.match(/<h1>/g) ?? []).length, 1);
  assert.ok(contractorHtml.includes(`rel="canonical" href="https://myspecialistcrew.com${contractorPath}"`));
  assert.doesNotMatch(contractorHtml, /hreflang=|20-truck|20 camiones|5\.0|TESTIMONIO REAL|\[ANTES\]|\[DESPUÉS\]/);
  const contractorSchema = JSON.parse(contractorHtml.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const contractorFaq = contractorSchema["@graph"].find(entity => entity["@type"] === "FAQPage");
  assert.deepEqual(contractorFaq.mainEntity.map(entity => [entity.name, entity.acceptedAnswer.text]), contractorPage.faqs.map(faq => [faq.question, faq.answer]));
  for (const href of ["/meta-ads-fort-myers", "/web-design-fort-myers", "/agencia-de-marketing-fort-myers", "/contact"]) {
    assert.ok(contractorHtml.includes(`href="${href}"`));
  }
  const contractorMarkdown = await fetch(`${origin}${contractorPath}`, { headers: { Accept: "text/markdown" } });
  assert.match(contractorMarkdown.headers.get("content-type"), /^text\/markdown/);
  assert.ok((await contractorMarkdown.text()).includes(contractorPage.h1));
  const contractorSlash = await fetch(`${origin}${contractorPath}/`, { redirect: "manual" });
  assert.equal(contractorSlash.status, 301);
  assert.equal(contractorSlash.headers.get("location"), contractorPath);

  const asset = await fetch(`${origin}/assets/app.js`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get("content-type"), /^text\/javascript/);

  const missing = await fetch(`${origin}/does-not-exist`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /sitemap\.xml/);
});