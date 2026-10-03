import type { ClientContentSection, ClientCoreField, ClientCoreFieldKey, ClientCustomField, ClientCustomFieldType, ClientFormDefinition } from "@workspace/api-client-react";

export const CORE_ORDER: ClientCoreFieldKey[] = ["companyName", "contactName", "phone", "industry", "website", "socialLinks", "currentNetworks", "targetNetworks", "videoProduction", "advertisingPlatforms", "services", "goals"];
export const CORE_LABELS: Record<ClientCoreFieldKey, string> = {
  companyName: "Nombre de la empresa", contactName: "Persona de contacto", phone: "Telefono", industry: "Industria o productos",
  website: "Sitio web", socialLinks: "Enlaces a tus perfiles", currentNetworks: "Redes que ya tienes", targetNetworks: "Redes que quieres tener",
  videoProduction: "Video", advertisingPlatforms: "Plataformas de publicidad de interes", services: "Servicios que te interesan", goals: "Que vendes y que quieres lograr",
};
export const LOCKED_KEYS: ClientCoreFieldKey[] = ["companyName", "contactName"];
export const TYPE_LABELS: Record<ClientCustomFieldType, string> = {
  text: "Texto corto", textarea: "Texto largo", email: "Email", url: "Enlace (URL)", tel: "Telefono", number: "Numero",
  date: "Fecha", select: "Lista (una opcion)", multiselect: "Lista (varias opciones)", checkbox: "Casilla si/no",
};
export const CHOICE_TYPES: ClientCustomFieldType[] = ["select", "multiselect"];
export const RESERVED_IDS = ["__proto__", "constructor", "prototype", "hasownproperty", "tostring", "valueof", "isprototypeof", "tolocalestring", "propertyisenumerable"];
export const ID_RE = /^[a-z][a-z0-9_]{0,39}$/;

export const DEFAULT_DEFINITION: ClientFormDefinition = {
  title: "Perfil de tu empresa", description: "", submitLabel: "Enviar perfil y entrar al portal",
  coreFields: CORE_ORDER.map(key => ({ key, label: CORE_LABELS[key], enabled: true, required: LOCKED_KEYS.includes(key) })),
  customFields: [],
};

/** Normalise a definition: all core keys present in order (missing = hidden), locked fields forced on. */
export const cloneSection = (s: ClientContentSection): ClientContentSection => ({
  title: s.title, body: s.body, ...(s.columns ? { columns: [...s.columns] } : {}), ...(s.rows ? { rows: s.rows.map(r => [...r]) } : {}),
});

export const ESTIMATE_DEFAULT: ClientFormDefinition = {
  kind: "estimate", title: "Tu estimado", description: "", submitLabel: "Enviar formulario",
  coreFields: [], customFields: [], contentSections: [{ title: "Resumen", body: "" }],
};
export const QUESTIONNAIRE_DEFAULT: ClientFormDefinition = {
  kind: "questionnaire", title: "Preguntas para ti", description: "", submitLabel: "Enviar respuestas", coreFields: [], customFields: [],
};
export const newSection = (): ClientContentSection => ({ title: "", body: "" });
export const newTable = (): Pick<ClientContentSection, "columns" | "rows"> => ({ columns: ["Columna 1", "Columna 2"], rows: [["", ""]] });
export const hasContent = (d: ClientFormDefinition) => (d.contentSections ?? []).length > 0;

export function normalizeDefinition(d: ClientFormDefinition): ClientFormDefinition {
  const kind = d.kind ?? "intake";
  const sections = (d.contentSections ?? []).map(cloneSection);
  if (kind === "estimate" || kind === "questionnaire") {
    return { ...d, kind, contentSections: kind === "estimate" ? sections : [], coreFields: [], customFields: d.customFields.map(f => ({ ...f, options: [...f.options] })) };
  }
  const seen = new Set<string>();
  const core: ClientCoreField[] = [];
  for (const c of d.coreFields) if (!seen.has(c.key)) { seen.add(c.key); core.push({ ...c }); }
  for (const k of CORE_ORDER) if (!seen.has(k)) core.push({ key: k, label: CORE_LABELS[k], enabled: false, required: false });
  return { ...d, kind, contentSections: sections, coreFields: core.map(c => LOCKED_KEYS.includes(c.key) ? { ...c, enabled: true, required: true } : c), customFields: d.customFields.map(f => ({ ...f, options: [...f.options] })) };
}

export function slugId(label: string) {
  let s = label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  if (!s || !/^[a-z]/.test(s)) s = ("campo_" + s).slice(0, 40);
  return s;
}

export function newCustomField(existing: ClientCustomField[]): ClientCustomField {
  let n = existing.length + 1;
  while (existing.some(f => f.id === `campo_${n}`)) n++;
  return { id: `campo_${n}`, label: "", type: "text", required: false, options: [] };
}

export function validateDefinition(d: ClientFormDefinition): string[] {
  const e: string[] = [];
  if (!d.title.trim()) e.push("El titulo del formulario es obligatorio.");
  if (!d.submitLabel.trim()) e.push("El texto del boton es obligatorio.");
  const isEst = d.kind === "estimate";
  const isQ = d.kind === "questionnaire";
  const secs = d.contentSections ?? [];
  if (isQ && d.customFields.length < 1) e.push("Un formulario de preguntas necesita al menos una pregunta.");
  if (!isEst && secs.length) e.push("Solo los formularios de estimado pueden tener secciones de contenido.");
  if (secs.length > 30) e.push("Maximo 30 secciones de contenido.");
  secs.forEach((c, i) => {
    const n = `Seccion ${i + 1}`;
    if (c.title.length > 200) e.push(`${n}: el titulo supera 200 caracteres.`);
    if (c.body.length > 12000) e.push(`${n}: el texto supera 12000 caracteres.`);
    const cols = c.columns ?? [], rows = c.rows ?? [];
    if (rows.length && !cols.length) e.push(`${n}: la tabla necesita encabezados.`);
    if (cols.length > 6) e.push(`${n}: maximo 6 columnas.`);
    if (cols.some(x => !x.trim() || x.length > 150)) e.push(`${n}: cada encabezado debe tener entre 1 y 150 caracteres.`);
    if (rows.length > 50) e.push(`${n}: maximo 50 filas.`);
    if (rows.some(r => r.length !== cols.length)) e.push(`${n}: todas las filas deben tener ${cols.length} columnas.`);
    if (rows.some(r => r.some(x => x.length > 1500))) e.push(`${n}: una celda supera 1500 caracteres.`);
  });
  d.coreFields.forEach(c => { if (!c.label.trim()) e.push(`El campo base "${CORE_LABELS[c.key]}" necesita un nombre.`); });
  const ids = new Set<string>();
  d.customFields.forEach((f, i) => {
    const n = `Campo extra ${i + 1}`;
    if (!f.label.trim()) e.push(`${n}: escribe el nombre.`);
    if (!ID_RE.test(f.id)) e.push(`${n}: el identificador debe empezar con letra minuscula y usar solo a-z, 0-9 y _ (max. 40).`);
    else if (RESERVED_IDS.includes(f.id)) e.push(`${n}: el identificador "${f.id}" esta reservado.`);
    if (ids.has(f.id)) e.push(`${n}: el identificador "${f.id}" esta repetido.`);
    ids.add(f.id);
    if (CHOICE_TYPES.includes(f.type)) {
      const o = f.options.map(x => x.trim());
      if (!o.length || o.some(x => !x)) e.push(`${n}: agrega al menos una opcion y no dejes opciones vacias.`);
    }
  });
  return e;
}

export function cleanDefinition(d: ClientFormDefinition): ClientFormDefinition {
  const est = d.kind === "estimate";
  return {
    kind: d.kind ?? "intake",
    ...(est ? { contentSections: (d.contentSections ?? []).map(c => ({ title: c.title.trim(), body: c.body.trim(), ...(c.columns?.length ? { columns: c.columns.map(x => x.trim()), rows: (c.rows ?? []).map(r => [...r]) } : {}) })) } : {}),
    title: d.title.trim(), description: d.description.trim(), submitLabel: d.submitLabel.trim(),
    coreFields: d.coreFields.map(c => ({ ...c, label: c.label.trim() })),
    customFields: d.customFields.map(f => ({ ...f, label: f.label.trim(), options: CHOICE_TYPES.includes(f.type) ? f.options.map(x => x.trim()) : [] })),
  };
}

export function formPreviewUrl(id: string) {
  return new URL(import.meta.env.BASE_URL + "formularios/" + id, window.location.origin).toString();
}
