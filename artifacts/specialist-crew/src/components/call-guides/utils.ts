import type {
  CallGuide,
  CallGuideInput,
  CallPrice,
  CallPriceCadence,
  CallProgress,
  CallProgressOutcome,
  CallQuestion,
  CallStep,
} from "@workspace/api-client-react";

export const newId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function errorStatus(e: unknown): number | undefined {
  if (e && typeof e === "object" && "status" in e && typeof (e as { status: unknown }).status === "number") {
    return (e as { status: number }).status;
  }
  return undefined;
}

export function errorText(e: unknown): string {
  if (e && typeof e === "object") {
    const data = (e as { data?: unknown }).data;
    if (data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string") {
      return (data as { error: string }).error;
    }
    if (e instanceof Error && e.message) return e.message;
  }
  return "Error desconocido. Intenta de nuevo.";
}

export const CADENCE_LABELS: Record<CallPriceCadence, string> = {
  one_time: "Pago único",
  monthly: "Mensual",
  yearly: "Anual",
};
export const CADENCE_SUFFIX: Record<CallPriceCadence, string> = {
  one_time: "",
  monthly: "/mes",
  yearly: "/año",
};

export const OUTCOME_LABELS: Record<CallProgressOutcome, string> = {
  pending: "Pendiente",
  no_answer: "No contestó",
  interested: "Interesado",
  follow_up: "Dar seguimiento",
  not_interested: "No interesado",
  won: "Cerrado / Ganado",
};

export const QUESTION_TYPE_LABELS = {
  text: "Texto corto",
  textarea: "Texto largo",
  select: "Selección",
} as const;

const money = new Intl.NumberFormat("es-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
export const fmtMoney = (n: number) => money.format(n);

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("es", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function localInputToIso(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function summarizePrices(prices: CallPrice[]): { cadence: CallPriceCadence; total: number; count: number }[] {
  const order: CallPriceCadence[] = ["one_time", "monthly", "yearly"];
  return order
    .map(c => {
      const items = prices.filter(p => p.cadence === c);
      return { cadence: c, total: items.reduce((s, p) => s + (Number(p.amount) || 0), 0), count: items.length };
    })
    .filter(x => x.count > 0);
}

export function guideToInput(g: CallGuide): CallGuideInput {
  return {
    title: g.title,
    service: g.service,
    description: g.description,
    archived: g.archived,
    steps: g.steps,
    priceOptions: g.priceOptions,
  };
}

export function cleanGuide(g: CallGuideInput): CallGuideInput {
  return {
    ...g,
    title: g.title.trim(),
    service: g.service.trim(),
    description: g.description.trim(),
    steps: g.steps.map(s => ({
      ...s,
      title: s.title.trim(),
      questions: s.questions.map(q => ({
        ...q,
        label: q.label.trim(),
        options: q.type === "select" ? q.options.map(o => o.trim()).filter(Boolean) : [],
      })),
    })),
    priceOptions: g.priceOptions.map(p => ({ ...p, label: p.label.trim(), notes: p.notes.trim(), amount: Number(p.amount) || 0 })),
  };
}

export function validateGuide(g: CallGuideInput): string[] {
  const errs: string[] = [];
  if (!g.title.trim()) errs.push("La guía necesita un título.");
  if (!g.service.trim()) errs.push("Indica el servicio de la guía.");
  if (g.steps.length === 0) errs.push("Agrega al menos un paso.");
  g.steps.forEach((s, i) => {
    if (!s.title.trim()) errs.push(`Paso ${i + 1}: falta el título.`);
    s.questions.forEach((q, j) => {
      if (!q.label.trim()) errs.push(`Paso ${i + 1}, pregunta ${j + 1}: falta el texto.`);
      if (q.type === "select" && q.options.filter(o => o.trim()).length === 0)
        errs.push(`Paso ${i + 1}, pregunta ${j + 1}: una selección necesita opciones.`);
    });
  });
  g.priceOptions.forEach((p, i) => {
    if (!p.label.trim()) errs.push(`Precio ${i + 1}: falta el nombre.`);
    if (!(Number(p.amount) >= 0)) errs.push(`Precio ${i + 1}: el monto debe ser 0 o mayor.`);
  });
  return errs;
}

export const blankQuestion = (): CallQuestion => ({ id: newId(), label: "", type: "text", required: false, options: [] });
export const blankStep = (): CallStep => ({ id: newId(), title: "Nuevo paso", instructions: "", questions: [] });
export const blankPrice = (): CallPrice => ({ id: newId(), label: "", amount: 0, currency: "USD", cadence: "one_time", notes: "" });

const q = (label: string, type: CallQuestion["type"] = "text", required = false, options: string[] = []): CallQuestion =>
  ({ id: newId(), label, type, required, options });

export type StarterKind = "meta_ads" | "web_design" | "crm" | "general";
export const STARTER_LABELS: Record<StarterKind, string> = {
  meta_ads: "Meta Ads",
  web_design: "Diseño web",
  crm: "CRM",
  general: "General / personalizada",
};

export function starterGuide(kind: StarterKind): CallGuideInput {
  const service = kind === "general" ? "General" : STARTER_LABELS[kind];
  const needs: Record<StarterKind, CallQuestion[]> = {
    meta_ads: [
      q("¿Cuál es el objetivo principal de la publicidad?", "select", true, ["Más llamadas", "Más mensajes", "Ventas en línea", "Visitas al local", "Otro"]),
      q("¿Qué producto o servicio quiere promocionar primero?", "textarea"),
    ],
    web_design: [
      q("¿Para qué necesita el sitio web?", "select", true, ["Sitio nuevo", "Rediseño", "Tienda en línea", "Página de aterrizaje", "Otro"]),
      q("¿Qué debe hacer un visitante al entrar al sitio?", "textarea"),
    ],
    crm: [
      q("¿Qué proceso quiere organizar?", "select", true, ["Seguimiento de prospectos", "Ventas", "Atención al cliente", "Otro"]),
      q("¿Cuántas personas usarían el sistema?", "text"),
    ],
    general: [q("¿Qué problema quiere resolver?", "textarea", true)],
  };
  const current: Record<StarterKind, CallQuestion[]> = {
    meta_ads: [q("¿Ha invertido en anuncios antes? ¿Cómo le fue?", "textarea"), q("Presupuesto mensual aproximado para anuncios", "text")],
    web_design: [q("Sitio web actual (si tiene)", "text"), q("¿Qué no le gusta del sitio actual?", "textarea")],
    crm: [q("¿Cómo lleva hoy el control de clientes?", "select", false, ["Papel", "Hojas de cálculo", "Otro sistema", "No lleva control"]), q("Herramientas que usa actualmente", "textarea")],
    general: [q("¿Qué ha intentado hasta ahora?", "textarea")],
  };
  return {
    title: `Guía de llamada: ${service}`,
    service,
    description: "Guía inicial editable. Ajusta pasos, preguntas y precios a tu proceso.",
    archived: false,
    priceOptions: [],
    steps: [
      { id: newId(), title: "Introducción", instructions: "Saluda, preséntate y confirma que es un buen momento para hablar.", questions: [q("¿Es buen momento para hablar?", "select", true, ["Sí", "Llamar más tarde"])] },
      { id: newId(), title: "Necesidades", instructions: "Escucha más de lo que hablas. Anota palabras exactas del cliente.", questions: needs[kind] },
      { id: newId(), title: "Situación actual", instructions: "Entiende qué tiene hoy y qué ha funcionado o no.", questions: current[kind] },
      { id: newId(), title: "Propuesta", instructions: "Resume lo que escuchaste y presenta las opciones de precio que apliquen.", questions: [q("¿Cómo reaccionó a la propuesta?", "textarea")] },
      { id: newId(), title: "Siguiente paso", instructions: "Acuerda una acción concreta con fecha.", questions: [q("Siguiente paso acordado", "text", true)] },
    ],
  };
}

export function emptyProgress(): CallProgress {
  return { answers: {}, stepNotes: {}, selectedPriceIds: [], completedStepIds: [], currentStepId: null, notes: "", outcome: "pending", nextFollowUp: null };
}
