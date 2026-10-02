import type { ClientCoreField, ClientCoreFieldKey, ClientCustomField, ClientCustomFieldType, ClientFormDefinition } from "@workspace/api-client-react";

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
export function normalizeDefinition(d: ClientFormDefinition): ClientFormDefinition {
  const seen = new Set<string>();
  const core: ClientCoreField[] = [];
  for (const c of d.coreFields) if (!seen.has(c.key)) { seen.add(c.key); core.push({ ...c }); }
  for (const k of CORE_ORDER) if (!seen.has(k)) core.push({ key: k, label: CORE_LABELS[k], enabled: false, required: false });
  return { ...d, coreFields: core.map(c => LOCKED_KEYS.includes(c.key) ? { ...c, enabled: true, required: true } : c), customFields: d.customFields.map(f => ({ ...f, options: [...f.options] })) };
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
  return {
    title: d.title.trim(), description: d.description.trim(), submitLabel: d.submitLabel.trim(),
    coreFields: d.coreFields.map(c => ({ ...c, label: c.label.trim() })),
    customFields: d.customFields.map(f => ({ ...f, label: f.label.trim(), options: CHOICE_TYPES.includes(f.type) ? f.options.map(x => x.trim()) : [] })),
  };
}

export function formPreviewUrl(id: string) {
  return new URL(import.meta.env.BASE_URL + "formularios/" + id, window.location.origin).toString();
}
