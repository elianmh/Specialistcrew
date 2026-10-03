import { useMemo } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { ClientCompanyInformation, ClientCustomAnswers, ClientCustomField, ClientFormDefinition, ClientCoreFieldKey } from "@workspace/api-client-react";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NETWORKS, VIDEO_OPTIONS, AD_PLATFORMS, SERVICES } from "../../lib/onboarding";
import { DEFAULT_DEFINITION, normalizeDefinition, LOCKED_KEYS } from "../../lib/clientForm";
import styles from "../../styles/onboarding.module.css";

type Values = { information: ClientCompanyInformation; answers: Record<string, unknown> };
type Opts = readonly (readonly [string, string])[];

export const BLANK_INFO: ClientCompanyInformation = {
  companyName: "", contactName: "", phone: "", industry: "", website: "", socialLinks: "", goals: "",
  currentNetworks: [], targetNetworks: [], videoProduction: "undecided", advertisingPlatforms: [], services: [],
};
const STR_MAX: Partial<Record<ClientCoreFieldKey, number>> = { companyName: 200, contactName: 200, phone: 80, industry: 200, website: 500, socialLinks: 4000, goals: 6000 };
const ARR: Record<string, { opts: Opts; max: number; testid: string }> = {
  currentNetworks: { opts: NETWORKS, max: 10, testid: "current-network" },
  targetNetworks: { opts: NETWORKS, max: 10, testid: "target-network" },
  advertisingPlatforms: { opts: AD_PLATFORMS, max: 10, testid: "ad-platform" },
  services: { opts: SERVICES, max: 12, testid: "service" },
};
const isEmpty = (v: unknown) => v === undefined || v === null || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.length === 0);

function buildSchema(def: ClientFormDefinition) {
  return z.object({ information: z.any(), answers: z.any() }).superRefine((v, ctx) => {
    const bad = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", message, path });
    const info = (v.information ?? {}) as Record<string, unknown>;
    const ans = (v.answers ?? {}) as Record<string, unknown>;
    for (const c of def.coreFields) {
      if (!c.enabled) continue;
      const val = info[c.key];
      const req = c.required || LOCKED_KEYS.includes(c.key);
      const p = ["information", c.key];
      if (c.key === "videoProduction") continue;
      if (Array.isArray(val)) {
        if (req && !val.length) bad(p, "Elige al menos una opcion");
        if (val.length > ARR[c.key].max) bad(p, "Demasiadas opciones");
      } else {
        const s = typeof val === "string" ? val : "";
        if (req && !s.trim()) bad(p, "Este campo es obligatorio");
        if (s.length > (STR_MAX[c.key] ?? 500)) bad(p, "Texto demasiado largo");
      }
    }
    for (const f of def.customFields) {
      const val = ans[f.id];
      const p = ["answers", f.id];
      if (f.type === "checkbox") { if (f.required && val !== true) bad(p, "Debes marcar esta casilla"); continue; }
      if (isEmpty(val)) { if (f.required) bad(p, "Este campo es obligatorio"); continue; }
      const s = typeof val === "string" ? val.trim() : "";
      if (f.type === "email" && !/^\S+@\S+\.\S+$/.test(s)) bad(p, "Escribe un email valido");
      else if (f.type === "url") { try { const u = new URL(s); if (!/^https?:$/.test(u.protocol)) throw 0; } catch { bad(p, "Escribe un enlace valido (https://...)"); } }
      else if (f.type === "number" && !Number.isFinite(Number(s))) bad(p, "Escribe un numero valido");
      else if (f.type === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s)))) bad(p, "Elige una fecha valida");
      else if (f.type === "select" && !f.options.includes(val as string)) bad(p, "Elige una de las opciones");
      else if (f.type === "multiselect" && (!Array.isArray(val) || val.some(x => !f.options.includes(x as string)))) bad(p, "Elige opciones de la lista");
      else if ((f.type === "text" || f.type === "tel") && s.length > 500) bad(p, "Texto demasiado largo");
      else if (f.type === "textarea" && s.length > 4000) bad(p, "Texto demasiado largo");
    }
  });
}

function initialAnswers(def: ClientFormDefinition, a?: ClientCustomAnswers): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of def.customFields) {
    const v = a?.[f.id];
    if (f.type === "checkbox") out[f.id] = v === true;
    else if (f.type === "multiselect") out[f.id] = Array.isArray(v) ? v : [];
    else out[f.id] = v === undefined || v === null ? "" : String(v);
  }
  return out;
}

export type CompanyProfileFormProps = {
  definition?: ClientFormDefinition;
  initialInformation?: ClientCompanyInformation;
  initialAnswers?: ClientCustomAnswers;
  defaultCompany?: string;
  submitting?: boolean;
  error?: string | null;
  submitLabel?: string;
  hideSubmit?: boolean;
  /** Renders a disabled submit button: used by admin previews, never persists. */
  preview?: boolean;
  hideTitle?: boolean;
  onCancel?: () => void;
  onSubmit: (information: ClientCompanyInformation, answers: ClientCustomAnswers) => void;
};

export default function CompanyProfileForm(props: CompanyProfileFormProps) {
  const { definition, initialInformation, initialAnswers: ia, defaultCompany = "", submitting = false, error = null, submitLabel, hideSubmit, preview, hideTitle, onCancel, onSubmit } = props;
  const def = useMemo(() => normalizeDefinition(definition ?? DEFAULT_DEFINITION), [definition]);
  const schema = useMemo(() => buildSchema(def), [def]);
  const form = useForm<Values>({
    resolver: zodResolver(schema) as unknown as Resolver<Values>,
    defaultValues: {
      information: { ...BLANK_INFO, ...initialInformation, companyName: initialInformation?.companyName || defaultCompany },
      answers: initialAnswers(def, ia),
    },
  });
  const nm = (n: string) => n as never;

  const submit = form.handleSubmit(v => {
    const info = { ...v.information } as Record<string, unknown>;
    for (const k of Object.keys(STR_MAX)) if (typeof info[k] === "string") info[k] = (info[k] as string).trim();
    const answers: ClientCustomAnswers = {};
    for (const [k, val] of Object.entries(ia ?? {})) if (!def.customFields.some(f => f.id === k)) answers[k] = val;
    for (const f of def.customFields) {
      const val = v.answers[f.id];
      if (f.type === "checkbox") answers[f.id] = val === true;
      else if (f.type === "multiselect") { if (Array.isArray(val) && val.length) answers[f.id] = val as string[]; }
      else if (!isEmpty(val)) answers[f.id] = f.type === "number" ? Number(val) : (val as string).trim();
    }
    onSubmit(info as unknown as ClientCompanyInformation, answers);
  });

  const lbl = (text: string, req: boolean) => text + (req ? " *" : "");

  const core = (key: ClientCoreFieldKey, label: string, required: boolean) => {
    const name = `information.${key}`;
    if (ARR[key]) {
      const { opts, testid } = ARR[key];
      return (
        <FormField key={key} control={form.control} name={nm(name)} render={({ field }) => (
          <FormItem data-testid={`field-core-${key}`}>
            <FormLabel>{lbl(label, required)}</FormLabel>
            <div className={styles.chips}>
              {opts.map(([v, l]) => {
                const arr = (field.value ?? []) as string[];
                const on = arr.includes(v);
                return (
                  <label key={v} className={`${styles.chip} ${on ? styles.chipOn : ""}`}>
                    <input type="checkbox" checked={on} data-testid={`checkbox-${testid}-${v}`}
                      onChange={() => field.onChange(on ? arr.filter(x => x !== v) : [...arr, v])} />
                    {l}
                  </label>
                );
              })}
            </div>
            <FormMessage />
          </FormItem>
        )} />
      );
    }
    if (key === "videoProduction") {
      return (
        <FormField key={key} control={form.control} name={nm(name)} render={({ field }) => (
          <FormItem data-testid={`field-core-${key}`}>
            <FormLabel>{label}</FormLabel>
            <div className={styles.grid}>
              {VIDEO_OPTIONS.map(([v, l]) => (
                <label key={v} className={styles.radio}>
                  <input type="radio" name="videoProduction" value={v} checked={field.value === v}
                    onChange={() => field.onChange(v)} data-testid={`radio-video-${v}`} />
                  {l}
                </label>
              ))}
            </div>
            <FormMessage />
          </FormItem>
        )} />
      );
    }
    const long = key === "goals" || key === "socialLinks";
    return (
      <FormField key={key} control={form.control} name={nm(name)} render={({ field }) => (
        <FormItem data-testid={`field-core-${key}`}>
          <FormLabel>{lbl(label, required)}</FormLabel>
          <FormControl>
            {long
              ? <Textarea {...field} value={field.value ?? ""} rows={key === "goals" ? 5 : 3} data-testid={`input-${key}`} />
              : <Input {...field} value={field.value ?? ""} type={key === "phone" ? "tel" : "text"} placeholder={key === "website" ? "https://" : ""} data-testid={`input-${key}`} />}
          </FormControl>
          <FormMessage />
        </FormItem>
      )} />
    );
  };

  const extra = (f: ClientCustomField) => {
    const name = `answers.${f.id}`;
    return (
      <FormField key={f.id} control={form.control} name={nm(name)} render={({ field }) => {
        const tid = `extra-${f.id}`;
        let control;
        if (f.type === "textarea") control = <Textarea {...field} value={(field.value as string) ?? ""} rows={4} data-testid={`input-${tid}`} />;
        else if (f.type === "select") control = (
          <select className={styles.select} value={(field.value as string) ?? ""} onChange={e => field.onChange(e.target.value)} onBlur={field.onBlur} data-testid={`select-${tid}`}
            style={{ width: "100%", minHeight: 44, padding: 10, borderRadius: 6, font: "inherit" }}>
            <option value="">Elige una opcion</option>
            {f.options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        );
        else if (f.type === "multiselect") control = (
          <div className={styles.chips}>
            {f.options.map((o, i) => {
              const arr = (field.value ?? []) as string[];
              const on = arr.includes(o);
              return (
                <label key={o} className={`${styles.chip} ${on ? styles.chipOn : ""}`}>
                  <input type="checkbox" checked={on} data-testid={`checkbox-${tid}-${i}`} onChange={() => field.onChange(on ? arr.filter(x => x !== o) : [...arr, o])} />
                  {o}
                </label>
              );
            })}
          </div>
        );
        else if (f.type === "checkbox") control = (
          <label className={styles.radio}>
            <input type="checkbox" checked={field.value === true} onChange={e => field.onChange(e.target.checked)} data-testid={`checkbox-${tid}`} />
            {f.label}{f.required ? " *" : ""}
          </label>
        );
        else control = <Input {...field} value={(field.value as string) ?? ""} type={{ text: "text", email: "email", url: "url", tel: "tel", number: "number", date: "date" }[f.type as string] ?? "text"} step={f.type === "number" ? "any" : undefined} data-testid={`input-${tid}`} />;
        return (
          <FormItem data-testid={`field-${tid}`}>
            {f.type !== "checkbox" && <FormLabel>{lbl(f.label, f.required)}</FormLabel>}
            <FormControl>{control}</FormControl>
            <FormMessage />
          </FormItem>
        );
      }} />
    );
  };

  const fields = def.coreFields.filter(c => c.enabled);
  const sectioned = !definition;
  return (
    <Form {...form}>
      <form onSubmit={submit} data-testid="form-company-profile" noValidate>
        {!hideTitle && (definition?.description ?? "").trim() && <p className={styles.note} style={{ marginBottom: 12 }} data-testid="text-form-description">{definition!.description}</p>}
        {(fields.length > 0 || def.customFields.length > 0) && <section className={styles.card}>
          {!hideTitle && <h2 className={styles.cardTitle}>{def.title}</h2>}
          <div className={styles.grid} style={{ gap: 16 }}>
            {fields.map(c => core(c.key, c.label, c.required))}
            {def.customFields.map(extra)}
          </div>
          {sectioned && <p className={styles.note} style={{ marginTop: 10 }}>Los servicios son una lista de intereses. No contratan nada: el Crew confirmara contigo el alcance.</p>}
        </section>}
        {error && <p className={styles.err} role="alert" data-testid="text-submit-error">{error}</p>}
        {!hideSubmit && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type={preview ? "button" : "submit"} className={styles.btn} disabled={submitting || preview} data-testid="button-submit-profile" style={{ flex: 1, minWidth: 160 }}>
              {submitting ? "Guardando..." : (submitLabel ?? def.submitLabel)}
            </button>
            {onCancel && <button type="button" className={styles.btnGhost} onClick={onCancel} disabled={submitting} data-testid="button-cancel-profile">Cancelar</button>}
          </div>
        )}
      </form>
    </Form>
  );
}
