import { z } from "zod/v4";

const id = z.string().trim().min(1).max(128);
const question = z.object({
  id, label: z.string().trim().min(1).max(500),
  type: z.enum(["text", "textarea", "select"]),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1).max(250)).max(50),
}).strict().superRefine((q, ctx) => {
  if (q.type === "select" && !q.options.length)
    ctx.addIssue({ code: "custom", message: "Las preguntas de selección necesitan opciones." });
});
const step = z.object({
  id, title: z.string().trim().min(1).max(200),
  instructions: z.string().max(10000),
  questions: z.array(question).max(30),
}).strict();
const price = z.object({
  id, label: z.string().trim().min(1).max(200),
  amount: z.number().finite().min(0).max(10000000).multipleOf(0.01),
  currency: z.literal("USD"),
  cadence: z.enum(["one_time", "monthly", "yearly"]),
  notes: z.string().max(2000),
}).strict();

const guideFields = {
  title: z.string().trim().min(1).max(200),
  service: z.string().trim().min(1).max(200),
  description: z.string().max(5000),
  archived: z.boolean(),
  steps: z.array(step).min(1).max(30),
  priceOptions: z.array(price).max(100),
};

function uniqueIds(value: { steps: z.infer<typeof step>[]; priceOptions: z.infer<typeof price>[] }, ctx: z.RefinementCtx) {
  const ids = [...value.steps.map(s => s.id), ...value.steps.flatMap(s => s.questions.map(q => q.id)), ...value.priceOptions.map(p => p.id)];
  if (new Set(ids).size !== ids.length)
    ctx.addIssue({ code: "custom", message: "Cada paso, pregunta y precio necesita un identificador único." });
  if (value.steps.reduce((n, s) => n + s.questions.length, 0) > 300)
    ctx.addIssue({ code: "custom", message: "Máximo 300 preguntas por guía." });
}

export const guideInput = z.object(guideFields).strict().superRefine(uniqueIds);
export const guideUpdate = z.object({ ...guideFields, revision: z.number().int().positive() }).strict().superRefine(uniqueIds);
export const callStart = z.object({ guideId: id }).strict();
const boundedRecord = z.record(id, z.string().max(10000)).superRefine((value, ctx) => {
  if (Object.keys(value).length > 600) ctx.addIssue({ code: "custom", message: "Demasiadas respuestas." });
});
export const callProgress = z.object({
  answers: boundedRecord,
  stepNotes: boundedRecord,
  selectedPriceIds: z.array(id).max(100),
  completedStepIds: z.array(id).max(30),
  currentStepId: id.nullable(),
  notes: z.string().max(20000),
  outcome: z.enum(["pending", "no_answer", "interested", "follow_up", "not_interested", "won"]),
  nextFollowUp: z.iso.datetime({ offset: true }).nullable(),
}).strict();
export const sessionUpdate = z.object({
  revision: z.number().int().positive(),
  status: z.enum(["DRAFT", "COMPLETED"]),
  data: callProgress,
}).strict();

export type GuideInput = z.infer<typeof guideInput>;
export type CallProgress = z.infer<typeof callProgress>;

export function progressError(guide: GuideInput, data: CallProgress, status: "DRAFT" | "COMPLETED"): string | null {
  const steps = new Set(guide.steps.map(s => s.id));
  const questions = new Map(guide.steps.flatMap(s => s.questions).map(q => [q.id, q]));
  const prices = new Set(guide.priceOptions.map(p => p.id));
  if (data.currentStepId && !steps.has(data.currentStepId)) return "El paso actual no pertenece a esta guía.";
  if (data.completedStepIds.some(id => !steps.has(id)) ||
      Object.keys(data.stepNotes).some(id => !steps.has(id))) return "Hay pasos que no pertenecen a esta guía.";
  if (Object.keys(data.answers).some(id => !questions.has(id))) return "Hay respuestas que no pertenecen a esta guía.";
  if (data.selectedPriceIds.some(id => !prices.has(id))) return "El precio seleccionado no pertenece a esta versión de la guía.";
  if (new Set(data.selectedPriceIds).size !== data.selectedPriceIds.length ||
      new Set(data.completedStepIds).size !== data.completedStepIds.length) return "Hay selecciones duplicadas.";
  for (const [id, value] of Object.entries(data.answers)) {
    const q = questions.get(id)!;
    if (q.type === "select" && value && !q.options.includes(value)) return `Selecciona una opción válida para: ${q.label}`;
  }
  for (const s of guide.steps) {
    if (!data.completedStepIds.includes(s.id)) continue;
    const missing = s.questions.find(q => q.required && !data.answers[q.id]?.trim());
    if (missing) return `Falta responder: ${missing.label}`;
  }
  if (status === "COMPLETED" && data.outcome === "pending") return "Selecciona el resultado de la llamada antes de finalizar.";
  if (status === "COMPLETED" && data.outcome === "follow_up" && !data.nextFollowUp)
    return "Indica la fecha del próximo seguimiento.";
  return null;
}
