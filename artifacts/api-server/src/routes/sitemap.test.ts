import assert from "node:assert/strict";
import test from "node:test";
import type { Request, Response } from "express";
import { buildXml, sitemapHandler } from "./sitemap";

test("sitemap contains the fourteen canonical public routes and no private links", () => {
  const xml = buildXml();
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.match(xml, /xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
  const locations = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(locations, ["/", "/meta-ads-fort-myers", "/agencia-de-marketing-fort-myers", "/web-design-fort-myers", "/auto-dealer-marketing", "/contractor-marketing-fort-myers", "/contact", "/about", "/privacy", "/faq", "/terms", "/pricing", "/precios", "/me"]
    .map(path => `https://myspecialistcrew.com${path}`));
  assert.equal(new Set(locations).size, 14);
  assert.doesNotMatch(xml, /\/admin|\/portal|\/bienvenida|\/formularios|invite=/);
  assert.doesNotMatch(xml, /<lastmod>/, "Do not fabricate modification dates");
});

test("sitemap handler responds with XML without configured database access", () => {
  const headers = new Map<string, string>();
  let status: number | undefined;
  let body: string | undefined;
  const response = {
    status(code: number) { status = code; return this; },
    setHeader(name: string, value: string) { headers.set(name.toLowerCase(), value); return this; },
    end(value: string) { body = value; return this; },
  };
  sitemapHandler({} as Request, response as unknown as Response, () => assert.fail("Unexpected middleware delegation"));
  assert.equal(status, 200);
  assert.equal(headers.get("content-type"), "application/xml; charset=utf-8");
  assert.equal(headers.get("cache-control"), "public, max-age=3600");
  assert.equal(body, buildXml());
});
