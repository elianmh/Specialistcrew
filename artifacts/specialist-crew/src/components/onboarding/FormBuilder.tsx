import type { ClientCoreField, ClientCustomField, ClientCustomFieldType, ClientFormDefinition } from "@workspace/api-client-react";
import { useState } from "react";
import ConfirmationDialog from "./ConfirmationDialog";
import ContentSectionsEditor from "./ContentSectionsEditor";
import { DEFAULT_DEFINITION, normalizeDefinition, hasContent, CORE_LABELS, LOCKED_KEYS, TYPE_LABELS, CHOICE_TYPES, newCustomField, slugId } from "../../lib/clientForm";
import styles from "../../styles/onboarding.module.css";
import b from "../../styles/formBuilder.module.css";

function move<T>(arr: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

const Mover = ({ i, n, on, id }: { i: number; n: number; on: (d: number) => void; id: string }) => (
  <>
    <button type="button" className={b.mini} disabled={i === 0} onClick={() => on(-1)} aria-label="Subir" data-testid={`button-${id}-up`}>Subir</button>
    <button type="button" className={b.mini} disabled={i === n - 1} onClick={() => on(1)} aria-label="Bajar" data-testid={`button-${id}-down`}>Bajar</button>
  </>
);

export default function FormBuilder({ value, onChange }: { value: ClientFormDefinition; onChange: (v: ClientFormDefinition) => void }) {
  const [pendingKind, setPendingKind] = useState<{ kind: "intake" | "estimate" | "questionnaire"; message: string } | null>(null);
  const set = (p: Partial<ClientFormDefinition>) => onChange({ ...value, ...p });
  const setCore = (i: number, p: Partial<ClientCoreField>) => set({ coreFields: value.coreFields.map((c, k) => k === i ? { ...c, ...p } : c) });
  const setExtra = (i: number, p: Partial<ClientCustomField>) => set({ customFields: value.customFields.map((c, k) => k === i ? { ...c, ...p } : c) });

  const est = value.kind === "estimate";
  const generic = value.kind === "estimate" || value.kind === "questionnaire";
  const changeKind = (kind: "intake" | "estimate" | "questionnaire", confirmed = false) => {
    const cur = value.kind ?? "intake";
    if (kind === cur) return;
    if (kind === "intake") {
      if (!confirmed && hasContent(value)) { setPendingKind({ kind, message: "Cambiar a formulario de empresa elimina las secciones de contenido del estimado en este borrador." }); return; }
      onChange(normalizeDefinition({ ...value, kind, contentSections: [], coreFields: DEFAULT_DEFINITION.coreFields }));
      return;
    }
    if (cur === "intake") {
      const customized = value.coreFields.some(c => c.label !== CORE_LABELS[c.key] || !c.enabled || (c.required && !LOCKED_KEYS.includes(c.key)));
      if (!confirmed && customized) { setPendingKind({ kind, message: "Este tipo quita los campos base de empresa y su configuración en este borrador." }); return; }
    }
    if (kind === "questionnaire") {
      if (!confirmed && hasContent(value)) { setPendingKind({ kind, message: "Cambiar a solo preguntas elimina las secciones de contenido del estimado en este borrador." }); return; }
      onChange({ ...value, kind, coreFields: [], contentSections: [] });
    } else {
      onChange({ ...value, kind, coreFields: [], contentSections: value.contentSections?.length ? value.contentSections : [{ title: "", body: "" }] });
    }
  };

  return (
    <div className={b.stack} data-testid="builder-form">
      {pendingKind && <ConfirmationDialog title="Cambiar tipo de formulario" description={`${pendingKind.message} Los cambios no se guardan hasta pulsar Guardar plantilla.`}
        confirmLabel="Cambiar tipo" onClose={() => setPendingKind(null)} onConfirm={() => { changeKind(pendingKind.kind, true); setPendingKind(null); }} />}
      <label><span className={b.lbl}>Tipo de formulario</span>
        <select className={b.input} value={value.kind ?? "intake"} onChange={e => changeKind(e.target.value as "intake" | "estimate" | "questionnaire")} data-testid="select-form-kind">
          <option value="intake">Perfil de empresa (onboarding)</option>
          <option value="estimate">Estimado (contenido + preguntas opcionales)</option>
          <option value="questionnaire">Solo preguntas</option>
        </select></label>
      <div className={b.stack}>
        <label><span className={b.lbl}>Titulo del formulario</span>
          <input className={b.input} maxLength={200} value={value.title} onChange={e => set({ title: e.target.value })} data-testid="input-form-title" /></label>
        <label><span className={b.lbl}>Descripcion (opcional)</span>
          <textarea className={b.input} rows={3} maxLength={2000} value={value.description} onChange={e => set({ description: e.target.value })} data-testid="input-form-description" /></label>
        <label><span className={b.lbl}>Texto del boton de envio</span>
          <input className={b.input} maxLength={100} value={value.submitLabel} onChange={e => set({ submitLabel: e.target.value })} data-testid="input-form-submit-label" /></label>
      </div>

      {est && <ContentSectionsEditor value={value.contentSections ?? []} onChange={contentSections => set({ contentSections })} />}

      {!generic && <div data-testid="builder-core-fields">
        <h4 className={styles.cardTitle}>Campos base</h4>
        <p className={`${styles.note} ${styles.noteLight}`} style={{ marginBottom: 8 }}>Empresa y contacto siempre estan activos y son obligatorios. Un campo oculto no bloquea el envio.</p>
        {value.coreFields.map((c, i) => {
          const locked = LOCKED_KEYS.includes(c.key);
          return (
            <div key={c.key} className={`${b.item} ${!c.enabled ? b.itemOff : ""}`} data-testid={`core-field-${c.key}`}>
              <span className={b.lbl}>{CORE_LABELS[c.key]}</span>
              <input className={b.input} maxLength={150} value={c.label} onChange={e => setCore(i, { label: e.target.value })} data-testid={`input-core-label-${c.key}`} />
              <div className={b.row}>
                <label className={b.chk}><input type="checkbox" checked={c.enabled} disabled={locked} onChange={e => setCore(i, { enabled: e.target.checked, required: e.target.checked ? c.required : false })} data-testid={`checkbox-core-enabled-${c.key}`} />Mostrar</label>
                <label className={b.chk}><input type="checkbox" checked={c.required} disabled={locked || !c.enabled} onChange={e => setCore(i, { required: e.target.checked })} data-testid={`checkbox-core-required-${c.key}`} />Obligatorio</label>
                <Mover i={i} n={value.coreFields.length} id={`core-${c.key}`} on={d => set({ coreFields: move(value.coreFields, i, d) })} />
              </div>
            </div>
          );
        })}
      </div>}

      <div data-testid="builder-extra-fields">
        <h4 className={styles.cardTitle}>{est ? "Preguntas para el prospecto" : "Campos extra"}</h4>
        {value.customFields.length === 0 && <p className={`${styles.note} ${styles.noteLight}`} data-testid="empty-extra-fields">Sin campos extra. Agrega preguntas propias para este tipo de negocio.</p>}
        {value.customFields.map((f, i) => (
          <div key={i} className={b.item} data-testid={`extra-field-${i}`}>
            <div className={b.two}>
              <label><span className={b.lbl}>Pregunta</span>
                <input className={b.input} maxLength={150} value={f.label} data-testid={`input-extra-label-${i}`}
                  onChange={e => {
                    const auto = f.id === slugId(f.label) || /^campo_\d+$/.test(f.id);
                    const ids = value.customFields.filter((_, k) => k !== i).map(x => x.id);
                    let id = auto ? slugId(e.target.value) : f.id;
                    if (auto && ids.includes(id)) id = (id.slice(0, 37) + "_" + (i + 1));
                    setExtra(i, { label: e.target.value, id });
                  }} /></label>
              <label><span className={b.lbl}>Identificador</span>
                <input className={b.input} maxLength={40} value={f.id} onChange={e => setExtra(i, { id: e.target.value })} data-testid={`input-extra-id-${i}`} /></label>
              <label><span className={b.lbl}>Tipo</span>
                <select className={b.input} value={f.type} data-testid={`select-extra-type-${i}`}
                  onChange={e => { const type = e.target.value as ClientCustomFieldType; setExtra(i, { type, options: CHOICE_TYPES.includes(type) ? (f.options.length ? f.options : [""]) : [] }); }}>
                  {Object.entries(TYPE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select></label>
            </div>
            {CHOICE_TYPES.includes(f.type) && (
              <div style={{ marginTop: 8 }}>
                <span className={b.lbl}>Opciones</span>
                {f.options.map((o, j) => (
                  <div key={j} className={b.row} style={{ marginBottom: 6 }}>
                    <input className={b.input} style={{ flex: 1, minWidth: 120, width: "auto" }} maxLength={150} value={o} onChange={e => setExtra(i, { options: f.options.map((x, k) => k === j ? e.target.value : x) })} data-testid={`input-extra-option-${i}-${j}`} />
                    <Mover i={j} n={f.options.length} id={`extra-option-${i}-${j}`} on={d => setExtra(i, { options: move(f.options, j, d) })} />
                    <button type="button" className={b.mini} onClick={() => setExtra(i, { options: f.options.filter((_, k) => k !== j) })} data-testid={`button-remove-option-${i}-${j}`}>Quitar</button>
                  </div>
                ))}
                <button type="button" className={styles.btnGhost} disabled={f.options.length >= 50} onClick={() => setExtra(i, { options: [...f.options, ""] })} data-testid={`button-add-option-${i}`}>Agregar opcion</button>
              </div>
            )}
            <div className={b.row} style={{ marginTop: 6 }}>
              <label className={b.chk}><input type="checkbox" checked={f.required} onChange={e => setExtra(i, { required: e.target.checked })} data-testid={`checkbox-extra-required-${i}`} />Obligatorio</label>
              <Mover i={i} n={value.customFields.length} id={`extra-${i}`} on={d => set({ customFields: move(value.customFields, i, d) })} />
              <button type="button" className={`${styles.btnGhost} ${styles.btnDanger}`} onClick={() => set({ customFields: value.customFields.filter((_, k) => k !== i) })} data-testid={`button-extra-remove-${i}`}>Eliminar campo</button>
            </div>
          </div>
        ))}
        <button type="button" className={styles.btnGhost} disabled={value.customFields.length >= 30} onClick={() => set({ customFields: [...value.customFields, newCustomField(value.customFields)] })} data-testid="button-add-extra-field">Agregar campo extra</button>
      </div>
    </div>
  );
}
