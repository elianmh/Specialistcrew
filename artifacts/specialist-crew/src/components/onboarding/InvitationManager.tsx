import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListClientInvitations, useListClientForms, useCreateClientInvitation, useRevokeClientInvitation,
    getListClientInvitationsQueryKey, getListClientFormsQueryKey,
} from "@workspace/api-client-react";
import { apiErrorMessage, invitationUrl } from "../../lib/onboarding";
import { formPreviewUrl } from "../../lib/clientForm";
import { PreviewLinkPanel } from "./FormTemplateManager";
import InvitationActivityList from "./InvitationActivityList";
import ConfirmationDialog from "./ConfirmationDialog";
import styles from "../../styles/onboarding.module.css";


export default function InvitationManager({ onProfilesChanged }: { onProfilesChanged?: () => void }) {
  const qc = useQueryClient();
  const list = useListClientInvitations({ query: { queryKey: getListClientInvitationsQueryKey(), refetchInterval: 30000, refetchOnWindowFocus: true } });
  const forms = useListClientForms({ query: { queryKey: getListClientFormsQueryKey(), refetchInterval: 30000, refetchOnWindowFocus: true } });
  const [formId, setFormId] = useState("");
  const templates = (forms.data?.forms ?? []).filter(f => !f.archived);
  const create = useCreateClientInvitation();
  const revoke = useRevokeClientInvitation();
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [formErr, setFormErr] = useState("");
  const [shared, setShared] = useState(true);
  const [link, setLink] = useState<string | null>(null);
  const [linkShared, setLinkShared] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionErr, setActionErr] = useState("");
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [refreshMessage, setRefreshMessage] = useState("");
  const linkRef = useRef<HTMLTextAreaElement>(null);

  const sharedMode = shared;
  const invitations = list.data?.invitations ?? [];
  const accepted = invitations.filter(i => i.status === "accepted").length;
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (!list.data) return;
    if (prev.current !== null && prev.current !== accepted) onProfilesChanged?.();
    prev.current = accepted;
  }, [accepted, list.data, onProfilesChanged]);

  const refresh = () => qc.invalidateQueries({ queryKey: getListClientInvitationsQueryKey() });
  const reload = async () => { setRefreshMessage(""); const result = await list.refetch(); if (!result.isError) setRefreshMessage("Seguimiento actualizado."); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr("");
    if ((!sharedMode && !/^\S+@\S+\.\S+$/.test(email.trim())) || !company.trim()) { setFormErr(sharedMode ? "Escribe el nombre de la empresa o proyecto." : "Escribe un email valido y el nombre de la empresa."); return; }
    if (formId && !templates.some(f => f.id === formId)) { setFormErr("Esta plantilla ya no está disponible. Selecciona otra antes de crear la invitación."); return; }
    create.mutate({ data: { ...(sharedMode ? {} : { email: email.trim() }), companyName: company.trim(), ...(formId ? { formId } : {}) } }, {
      onSuccess: (r) => { setLink(r.url ?? invitationUrl(r.token)); setLinkShared(sharedMode); setCopied(false); setEmail(""); setCompany(""); refresh(); },
      onError: (err) => setFormErr(apiErrorMessage(err, "No se pudo crear la invitacion.")),
    });
  };

  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setCopied(true); }
    catch { linkRef.current?.focus(); linkRef.current?.select(); setFormErr("Copia manual: el enlace esta seleccionado, usa Ctrl/Cmd+C."); }
  };

  const doRevoke = (id: string) => {
    setActionErr("");
    revoke.mutate({ id }, { onSuccess: () => { setRevokingId(null); setRefreshMessage("Invitación revocada. El enlace dejó de funcionar."); refresh(); }, onError: (err) => { setRevokingId(null); setActionErr(apiErrorMessage(err, "No se pudo revocar.")); } });
  };

  return (
    <section style={{ marginBottom: 20 }} data-testid="section-invitations">
      <div className={`${styles.card} ${styles.light}`}>
        <h3 className={styles.cardTitle}>Invitar a un negocio</h3>
        <form onSubmit={submit} className={`${styles.grid} ${styles.grid2}`} data-testid="form-invite">
          <input className="" style={{ padding: 10, border: "1px solid #ddd", borderRadius: 6, minHeight: 44 }} type="email" placeholder={sharedMode ? "Sin email: se asocia a la primera cuenta" : "Email del cliente"} disabled={sharedMode} aria-required={!sharedMode} value={sharedMode ? "" : email} onChange={e => setEmail(e.target.value)} data-testid="input-invite-email" />
          <input style={{ padding: 10, border: "1px solid #ddd", borderRadius: 6, minHeight: 44 }} placeholder="Nombre de la empresa" value={company} maxLength={200} onChange={e => setCompany(e.target.value)} data-testid="input-invite-company" />
          <select style={{ padding: 10, border: "1px solid #ddd", borderRadius: 6, minHeight: 44 }} value={formId} onChange={e => setFormId(e.target.value)} aria-label="Plantilla de formulario" data-testid="select-invite-template">
            <option value="">Onboarding estandar</option>
            {formId && !templates.some(f => f.id === formId) && <option value={formId} disabled>Plantilla no disponible: selecciona otra</option>}
            {templates.map(f => <option key={f.id} value={f.id}>{f.definition.title}{f.definition.kind === "estimate" ? " (estimado)" : f.definition.kind === "questionnaire" ? " (preguntas)" : ""}</option>)}
          </select>
          {(
            <label className={styles.note} style={{ display: "flex", gap: 8, alignItems: "flex-start", minHeight: 44, gridColumn: "1 / -1" }}>
              <input type="checkbox" checked={shared} onChange={e => setShared(e.target.checked)} style={{ marginTop: 3 }} data-testid="checkbox-invite-shared" />
              <span style={{ color: "#333" }}>Enlace sin email previo: se asocia a la primera cuenta verificada que lo abra; despues solo esa cuenta podra acceder. Vence en 14 dias y puedes revocarlo.</span>
            </label>
          )}
          <button className={styles.btn} type="submit" disabled={create.isPending} data-testid="button-create-invite">{create.isPending ? "Creando..." : "Crear invitacion"}</button>
        </form>
        {formId && templates.some(f => f.id === formId) && <div style={{ marginTop: 10 }}><PreviewLinkPanel url={formPreviewUrl(formId)} testid="panel-invite-template-preview" /></div>}
        {formErr && <p className={`${styles.err} ${styles.errLight}`} role="alert" data-testid="text-invite-error">{formErr}</p>}
        {link && (
          <div style={{ marginTop: 12 }} data-testid="panel-invite-link">
            {linkShared && <p className={`${styles.note} ${styles.noteLight}`} data-testid="text-shared-link-note">Enlace sin email previo: la primera cuenta verificada que lo abra queda asociada y, desde entonces, solo esa cuenta puede acceder. Compartelo solo con la persona correcta; si se reclama por error, revocalo y crea otro.</p>}
            <p className={`${styles.note} ${styles.noteLight}`}>Este enlace se muestra una sola vez y no se puede recuperar despues. Copialo ahora y enviaselo al cliente; crearlo o copiarlo no cuenta como envio.</p>
            <textarea ref={linkRef} readOnly rows={3} value={link} className={styles.linkBox} onFocus={e => e.currentTarget.select()} data-testid="input-invite-link" />
            <div className={styles.invActions}>
              <button className={styles.btn} onClick={copy} data-testid="button-copy-invite">{copied ? "Copiado" : "Copiar enlace"}</button>
              <button className={styles.btnGhost} onClick={() => setLink(null)} data-testid="button-dismiss-invite">Ya lo copie, ocultar</button>
            </div>
          </div>
        )}
      </div>

      {actionErr && <p className={`${styles.err} ${styles.errLight}`} role="alert" data-testid="text-invite-action-error">{actionErr}</p>}
      {refreshMessage && <p className={`${styles.note} ${styles.noteLight}`} role="status" data-testid="text-invites-refresh-success">{refreshMessage}</p>}
      <InvitationActivityList invitations={invitations} isLoading={list.isLoading} error={list.isError ? list.error : null}
        refreshing={list.isFetching} onRetry={reload} onRefresh={reload} onRevoke={setRevokingId} revoking={revoke.isPending} />
      {revokingId && <ConfirmationDialog title="Revocar invitación" description="El enlace dejará de funcionar. Esta acción no elimina la plantilla ni sus respuestas."
        confirmLabel="Revocar" pending={revoke.isPending} onClose={() => setRevokingId(null)} onConfirm={() => doRevoke(revokingId)} />}
    </section>
  );
}
