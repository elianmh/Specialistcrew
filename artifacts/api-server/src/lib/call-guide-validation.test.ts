import test from "node:test";
import assert from "node:assert/strict";
import { guideInput, guideUpdate, sessionUpdate, progressError, type GuideInput, type CallProgress } from "./call-guide-validation";

const guide: GuideInput = {
  title: "Diseño web", service: "Web", description: "", archived: false,
  steps: [
    { id: "intro", title: "Introducción", instructions: "Confirmar quién toma decisiones.", questions: [{ id: "need", label: "¿Qué necesita?", type: "textarea", required: true, options: [] }] },
    { id: "proposal", title: "Propuesta", instructions: "", questions: [{ id: "interest", label: "Interés", type: "select", required: false, options: ["Sí", "No"] }] },
  ],
  priceOptions: [{ id: "web", label: "Sitio", amount: 1200.50, currency: "USD", cadence: "one_time", notes: "" }],
};
const progress = (): CallProgress => ({
  answers: {}, stepNotes: {}, selectedPriceIds: [], completedStepIds: [], currentStepId: "intro",
  notes: "", outcome: "pending", nextFollowUp: null,
});

test("guide contract accepts editable content, zero or multiple approved prices and positive revisions", () => {
  assert.ok(guideInput.safeParse(guide).success);
  assert.ok(guideInput.safeParse({ ...guide, priceOptions: [] }).success);
  assert.ok(guideUpdate.safeParse({ ...guide, revision: 1 }).success);
  assert.equal(guideUpdate.safeParse({ ...guide, revision: 0 }).success, false);
});
test("guide rejects duplicate IDs, empty selects, invalid money, and invalid edits", () => {
  const duplicate = structuredClone(guide);
  duplicate.steps[1].questions[0].id = "need";
  assert.equal(guideInput.safeParse(duplicate).success, false);
  const empty = structuredClone(guide);
  empty.steps[1].questions[0].options = [];
  assert.equal(guideInput.safeParse(empty).success, false);
  for (const amount of [-1, 1.001, Infinity, NaN]) {
    assert.equal(guideInput.safeParse({ ...guide, priceOptions: [{ ...guide.priceOptions[0], amount }] }).success, false);
  }
  assert.equal(guideInput.safeParse({ ...guide, steps: [] }).success, false);
  assert.equal(guideInput.safeParse({ ...guide, title: " " }).success, false);
});
test("drafts save partial answers but a completed step must satisfy required questions", () => {
  const data = progress();
  assert.equal(progressError(guide, data, "DRAFT"), null);
  data.stepNotes.intro = "Continuar en la próxima llamada.";
  data.completedStepIds = ["intro"];
  assert.match(progressError(guide, data, "DRAFT")!, /Falta responder/);
  data.answers.need = "Una web con solicitud de estimados.";
  data.currentStepId = "proposal";
  assert.equal(progressError(guide, data, "DRAFT"), null);
});
test("saved calls reject forged prices, unknown fields and options, duplicated selections", () => {
  for (const data of [
    { ...progress(), selectedPriceIds: ["unapproved-price"] },
    { ...progress(), currentStepId: "foreign-step" },
    { ...progress(), stepNotes: { foreign: "note" } },
    { ...progress(), answers: { foreign: "answer" } },
    { ...progress(), answers: { interest: "unknown" } },
    { ...progress(), selectedPriceIds: ["web", "web"] },
  ]) assert.ok(progressError(guide, data, "DRAFT"));
  assert.equal(sessionUpdate.safeParse({ revision: 1, status: "DRAFT", data: progress(), actorId: "forged" }).success, false);
});
test("call closure supports early outcomes but requires an outcome and date for follow-up", () => {
  const data = progress();
  assert.match(progressError(guide, data, "COMPLETED")!, /resultado/);
  data.outcome = "no_answer";
  assert.equal(progressError(guide, data, "COMPLETED"), null);
  data.outcome = "follow_up";
  assert.match(progressError(guide, data, "COMPLETED")!, /fecha/);
  data.nextFollowUp = "2027-01-10T15:00:00Z";
  assert.equal(progressError(guide, data, "COMPLETED"), null);
  assert.ok(sessionUpdate.safeParse({ revision: 1, status: "COMPLETED", data }).success);
  data.nextFollowUp = "tomorrow";
  assert.equal(sessionUpdate.safeParse({ revision: 1, status: "COMPLETED", data }).success, false);
});
