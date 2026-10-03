import test from "node:test";
import assert from "node:assert/strict";
import { defaultClientForm, parseFormDefinition, validateFormAnswers, validateCustomAnswers, formSiteOrigin } from "./client-forms";
import type { Request } from "express";

const info = {
  companyName: "Empresa", contactName: "Contacto", phone: "", industry: "", website: "", socialLinks: "", goals: "",
  currentNetworks: [], targetNetworks: [], videoProduction: "undecided" as const, advertisingPlatforms: [], services: [],
};
const custom = (type: string, required = true) => ({
  ...defaultClientForm, customFields: [{ id: "extra", label: "Pregunta", type, required, options: ["Uno", "Dos"] }],
});

test("estimates retain text and aligned pricing tables, with optional questions and no company fields", () => {
  const definition = { ...defaultClientForm, kind: "estimate", coreFields: [],
    contentSections: [{ title: "Paquetes", body: "Texto privado", columns: ["Servicio", "Precio"], rows: [["Sitio", "$100"]] }],
  };
  const parsed = parseFormDefinition(definition);
  assert.equal(parsed.contentSections?.[0].rows?.[0][1], "$100");
  assert.equal(parsed.kind, "estimate");
  assert.doesNotThrow(() => validateCustomAnswers(parsed, {}));
  assert.throws(() => parseFormDefinition({ ...definition, contentSections: [{ title: "", body: "" }] }));
  assert.throws(() => parseFormDefinition({ ...definition, contentSections: [{ title: "Tabla", body: "", columns: ["A"], rows: [["1", "2"]] }] }));
  assert.throws(() => parseFormDefinition({ ...definition, kind: "intake" }));
});

test("question-only templates require a question and validate answers without company onboarding", () => {
  assert.throws(() => parseFormDefinition({ ...defaultClientForm, kind: "questionnaire", coreFields: [] }));
  const form = parseFormDefinition({ ...custom("select"), kind: "questionnaire", coreFields: [] });
  assert.throws(() => validateCustomAnswers(form, {}));
  assert.throws(() => validateCustomAnswers(form, { extra: "Otro" }));
  assert.throws(() => validateCustomAnswers(form, { extra: "Uno", unknown: "Injection" }));
  assert.doesNotThrow(() => validateCustomAnswers(form, { extra: "Uno" }));
});

test("form definitions preserve mandatory ownership fields and reject invalid IDs/options", () => {
  assert.equal(parseFormDefinition(defaultClientForm).coreFields.length, 12);
  assert.throws(() => parseFormDefinition({ ...defaultClientForm, coreFields: [] }));
  assert.throws(() => parseFormDefinition({ ...defaultClientForm, coreFields: defaultClientForm.coreFields.map(f => ({ ...f, enabled: false })) }));
  assert.throws(() => parseFormDefinition({ ...custom("text"), customFields: [{ id: "constructor", label: "X", type: "text", required: false, options: [] }] }));
  assert.throws(() => parseFormDefinition({ ...custom("select"), customFields: [{ id: "extra", label: "X", type: "select", required: false, options: [] }] }));
});

test("required and typed fields are validated on the server", () => {
  assert.throws(() => validateFormAnswers(custom("text"), { information: info, answers: {} }));
  assert.throws(() => validateFormAnswers(custom("number"), { information: info, answers: { extra: "3" } }));
  assert.doesNotThrow(() => validateFormAnswers(custom("number"), { information: info, answers: { extra: 0 } }));
  assert.throws(() => validateFormAnswers(custom("checkbox"), { information: info, answers: { extra: false } }));
  assert.doesNotThrow(() => validateFormAnswers(custom("checkbox", false), { information: info, answers: { extra: false } }));
  assert.throws(() => validateFormAnswers(custom("email"), { information: info, answers: { extra: "invalid" } }));
  assert.throws(() => validateFormAnswers(custom("url"), { information: info, answers: { extra: "javascript:alert(1)" } }));
  assert.throws(() => validateFormAnswers(custom("date"), { information: info, answers: { extra: "2026-02-30" } }));
  assert.doesNotThrow(() => validateFormAnswers(custom("date"), { information: info, answers: { extra: "2026-10-02" } }));
  assert.throws(() => validateFormAnswers(custom("select"), { information: info, answers: { extra: "Tres" } }));
  assert.throws(() => validateFormAnswers(defaultClientForm, { information: info, answers: { arbitrary: "No" } }));
});

test("required core fields enforce configuration; disabled fields do not block submission", () => {
  const form = { ...defaultClientForm, coreFields: defaultClientForm.coreFields.map(f => f.key === "phone" ? { ...f, required: true } : f) };
  assert.throws(() => validateFormAnswers(form, { information: info, answers: {} }));
  assert.doesNotThrow(() => validateFormAnswers({ ...form, coreFields: form.coreFields.map(f => f.key === "phone" ? { ...f, enabled: false } : f) }, { information: info, answers: {} }));
});

test("development links use the calling site, including HTTP localhost", () => {
  const request = (headers: Record<string, string>, protocol = "http") => ({ get: (key: string) => headers[key], protocol }) as Request;
  assert.equal(formSiteOrigin(request({ host: "127.0.0.1:80" })), "http://127.0.0.1:80");
  assert.equal(formSiteOrigin(request({ "x-forwarded-host": "example.test", "x-forwarded-proto": "https" })), "https://example.test");
  assert.equal(formSiteOrigin(request({ origin: "https://example.test", host: "localhost:8080" })), "https://example.test");
});