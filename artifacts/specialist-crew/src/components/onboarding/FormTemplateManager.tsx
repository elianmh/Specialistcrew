import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListClientForms, useCreateClientForm, useUpdateClientForm, useArchiveClientForm, useDeleteClientForm,
  getListClientFormsQueryKey, getGetClientFormQueryKey, type ClientForm, type ClientFormDefinition,
} from "@workspace/api-client-react";
import { apiErrorMessage } from "../../lib/onboarding";
import { ESTIMATE_DEFAULT, QUESTIONNAIRE_DEFAULT, DEFAULT_DEFINITION, normalizeDefinition, validateDefinition, cleanDefinition, formPreviewUrl } from "../../lib/clientForm";
import FormBuilder from "./FormBuilder";
import AgentGuide from "./AgentGuide";
import { DefinitionPreview } from "./EstimateEntry";
import styles from "../../styles/onboarding.module.css";
import b from "../../styles/formBuilder.module.css";

export function PreviewLinkPanel({ url, testid }: { url: string; testid: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={b.banner} data-testid={testid}>
      <strong>Enlace de vista previa (solo admin)</strong>
      <p style={{ margin: "4px 0", wordBreak: "break-all" }} data-testid={`${testid}-url`}>{url}</p>
      <p style={{ margin: "4px 0", opacity: .8 }}>Requiere iniciar sesion como admin. No es el enlace de registro del cliente: para eso crea una invitacion.</p>
      <div className={b.row}>
        <button type="button" className={styles.btn} onClick={async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); } }} data-testid={`${testid}-copy`}>{copied ? "Copiado" : "Copiar enlace"}</button>
        <a className={styles.btnGhost} style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }} href={url} target="_blank" rel="noreferrer" data-testid={`${testid}-open`}>Abrir vista previa</a>
      </div>
    </div>
  );
}

export default function FormTemplateManager() {
  const qc = useQueryClient();
  const list = useListClientForms({ query: { queryKey: getListClientFormsQueryKey(), refetchInterval: 30000, refetchOnWindowFocus: true } });
  const create = useCreateClientForm();
  const update = useUpdateClientForm();
  const archive = useArchiveClientForm();
  const remove = useDeleteClientForm();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [draft, setDraft] = useState<ClientFormDefinition>(() => normalizeDefinition(DEFAULT_DEFINITION));
  const [errs, setErrs] = useState<string[]>([]);
  const [apiErr, setApiErr] = useState("");
  const [showPrev, setShowPrev] = useState(false);
  const [saved, setSaved] = useState<{ id: string; url: string } | null>(null);
  const [actionMessage, setActionMessage] = useState("");

  const forms = list.data?.forms ?? [];
  const cleaned = useMemo(() => cleanDefinition(draft), [draft]);
  const previewDef = useMemo(() => ({ ...cleaned, customFields: cleaned.customFields.filter(f => f.label && f.id) }), [cleaned]);
  const previewKey = JSON.stringify(previewDef);

  const refresh = (id?: string) => {
    qc.invalidateQueries({ queryKey: getListClientFormsQueryKey() });
    if (id) qc.invalidateQueries({ queryKey: getGetClientFormQueryKey(id) });
  };
  const startNew = (kind: "intake" | "estimate" | "questionnaire" = "intake") => { setEditing("new"); setDraft(normalizeDefinition(kind === "estimate" ? ESTIMATE_DEFAULT : kind === "questionnaire" ? QUESTIONNAIRE_DEFAULT : DEFAULT_DEFINITION)); setErrs([]); setApiErr(""); setSaved(null); setShowPrev(false); };
  const startEdit = (f: ClientForm) => { setEditing(f.id); setDraft(normalizeDefinition(f.definition)); setErrs([]); setApiErr(""); setSaved(null); setShowPrev(false); };

  const save = () => {
    const e = validateDefinition(cleaned);
    setErrs(e); setApiErr("");
    if (e.length) return;
    const ok = (r: { form: ClientForm; previewUrl: string }) => { setSaved({ id: r.form.id, url: r.previewUrl }); setEditing(r.form.id); refresh(r.form.id); };
    const bad = (err: unknown) => setApiErr(apiErrorMessage(err, "No se pudo guardar la plantilla."));
    if (editing === "new") create.mutate({ data: cleaned }, { onSuccess: ok, onError: bad });
    else if (editing) update.mutate({ id: editing, data: cleaned }, { onSuccess: ok, onError: bad });
  };
  const doArchive = (f: ClientForm) => {
    if (!confirm("Archivar esta plantilla? No se borra: las invitaciones y perfiles existentes conservan su copia del formulario.")) return;
    setActionMessage(""); setApiErr("");
    archive.mutate({ id: f.id }, { onSuccess: () => { refresh(f.id); if (editing === f.id) setEditing(null); }, onError: (err) => setApiErr(apiErrorMessage(err, "No se pudo archivar.")) });
  };
  const doDelete = (f: ClientForm) => {
    if (!confirm(`¿Eliminar definitivamente la plantilla "${f.definition.title}"? No se puede recuperar. Las invitaciones enviadas y las respuestas de clientes conservarán su copia; no se borrarán.`)) return;
    setApiErr(""); setActionMessage("");
    remove.mutate({ id: f.id }, {
      onSuccess: () => {
        refresh(f.id);
        if (editing === f.id) { setEditing(null); setSaved(null); }
        setActionMessage("Plantilla eliminada. Las invitaciones y respuestas existentes se conservaron.");
      },
      onError: err => setApiErr(apiErrorMessage(err, "No se pudo eliminar la plantilla.")),
    });
  };
  const busy = create.isPending || update.isPending || archive.isPending || remove.isPending;

  return (
    <section style={{ marginBottom: 20 }} data-testid="section-form-templates">
      <div className={`${styles.card} ${styles.light}`}>
        <div className={styles.invHead}>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>Plantillas de formulario ({forms.filter(f => !f.archived).length})</h3>
          <div className={b.row}>
            <button className={styles.btnGhost} onClick={() => list.refetch()} data-testid="button-refresh-templates">Actualizar</button>
            <button className={styles.btn} disabled={busy} onClick={() => startNew("intake")} data-testid="button-new-template">Nueva plantilla</button>
            <button className={styles.btnGhost} onClick={() => startNew("estimate")} data-testid="button-new-estimate-template">Nueva plantilla de estimado</button>
            <button className={styles.btnGhost} onClick={() => startNew("questionnaire")} data-testid="button-new-questionnaire-template">Nueva plantilla de preguntas</button>
          </div>
        </div>
        <p className={`${styles.note} ${styles.noteLight}`} style={{ marginTop: 8 }} data-testid="text-template-snapshot-note">
          Aquí también aparecen los formularios creados por el agente. La lista se actualiza cada 30 segundos. Editar, archivar o eliminar una plantilla no cambia las invitaciones ya enviadas ni las respuestas recibidas.
        </p>
        {actionMessage && <p role="status" className={`${styles.note} ${styles.noteLight}`} data-testid="text-template-action-success">{actionMessage}</p>}
        {apiErr && !editing && <p role="alert" className={`${styles.err} ${styles.errLight}`} data-testid="text-template-action-error">{apiErr}</p>}
        {list.isLoading && <div className={styles.skel} style={{ background: "#eee" }} />}
        {list.isError && (
          <div role="alert" data-testid="error-templates">
            <p className={`${styles.err} ${styles.errLight}`}>{apiErrorMessage(list.error, "No se pudieron cargar las plantillas.")}</p>
            <button className={styles.btnGhost} onClick={() => list.refetch()} data-testid="button-retry-templates">Reintentar</button>
          </div>
        )}
        {list.data && forms.length === 0 && <p className={`${styles.note} ${styles.noteLight}`} data-testid="empty-templates">Aun no hay plantillas. Se usa el formulario estandar hasta que crees una.</p>}
        {forms.map(f => (
          <div key={f.id} className={b.tplRow} data-testid={`row-template-${f.id}`} style={{ opacity: f.archived ? .55 : 1 }}>
            <div style={{ minWidth: 0 }}>
              <strong style={{ wordBreak: "break-word" }}>{f.definition.title}</strong>
              <div className={`${styles.note} ${styles.noteLight}`}>{f.definition.kind === "estimate" ? "Estimado" : f.definition.kind === "questionnaire" ? "Preguntas" : "Perfil de empresa"} · {f.definition.customFields.length} {f.definition.kind === "intake" || !f.definition.kind ? "campos extra" : "preguntas"}{f.archived ? " · Archivada" : ""}</div>
            </div>
            <div className={b.row}>
              <a className={styles.btnGhost} href={formPreviewUrl(f.id)} target="_blank" rel="noreferrer" data-testid={`button-preview-template-${f.id}`}>Ver</a>
              <button className={styles.btnGhost} disabled={f.archived || busy} onClick={() => startEdit(f)} data-testid={`button-edit-template-${f.id}`}>Editar</button>
              {!f.archived && <button className={`${styles.btnGhost} ${styles.btnDanger}`} disabled={busy} onClick={() => doArchive(f)} data-testid={`button-archive-template-${f.id}`}>Archivar</button>}
              <button className={`${styles.btnGhost} ${styles.btnDanger}`} disabled={busy} onClick={() => doDelete(f)} data-testid={`button-delete-template-${f.id}`}>Eliminar</button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className={`${styles.card} ${styles.light}`} data-testid="panel-template-editor">
          <h3 className={styles.cardTitle}>{editing === "new" ? "Nueva plantilla" : "Editar plantilla"}</h3>
          <FormBuilder value={draft} onChange={setDraft} />
          {errs.length > 0 && <div role="alert" data-testid="text-template-errors" style={{ marginTop: 10 }}>{errs.map(e => <p key={e} className={b.err}>{e}</p>)}</div>}
          {apiErr && <p className={`${styles.err} ${styles.errLight}`} role="alert" data-testid="text-template-error">{apiErr}</p>}
          <div className={b.row} style={{ marginTop: 12 }}>
            <button className={styles.btn} onClick={save} disabled={busy} data-testid="button-save-template">{busy ? "Guardando..." : "Guardar plantilla"}</button>
            <button className={styles.btnGhost} onClick={() => setShowPrev(v => !v)} data-testid="button-toggle-preview">{showPrev ? "Ocultar vista previa" : "Ver vista previa"}</button>
            <button className={styles.btnGhost} disabled={busy} onClick={() => setEditing(null)} data-testid="button-close-template">Cerrar</button>
          </div>
          {saved && <div style={{ marginTop: 12 }}><PreviewLinkPanel url={saved.url} testid="panel-preview-link" /></div>}
          {!saved && editing !== "new" && <div style={{ marginTop: 12 }}><PreviewLinkPanel url={formPreviewUrl(editing)} testid="panel-preview-link" /></div>}
          {showPrev && (
            <div data-testid="panel-form-preview">
              <div className={b.banner} style={{ marginTop: 12, marginBottom: 0 }}>Vista previa sin guardar: asi vera el prospecto o cliente el formulario. Nada se envia ni se crea ninguna cuenta.</div>
              <div className={b.previewBox}>
                <DefinitionPreview key={previewKey} definition={previewDef} />
              </div>
            </div>
          )}
        </div>
      )}
      <AgentGuide />
    </section>
  );
}
