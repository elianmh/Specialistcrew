import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListClientInvitations, useListClientForms, useCreateClientInvitation, useRevokeClientInvitation,
  getListClientInvitationsQueryKey,
} from "@workspace/api-client-react";
import { apiErrorMessage, invitationUrl } from "../../lib/onboarding";
import { formPreviewUrl } from "../../lib/clientForm";
import { PreviewLinkPanel } from "./FormTemplateManager";
import ProfileDetails from "./ProfileDetails";
import styles from "../../styles/onboarding.module.css";

const STATUS: Record<string, string> = { pending: "Pendiente", accepted: "Completada", expired: "Vencida", revoked: "Revocada" };

export default function InvitationManager({ onProfilesChanged }: { onProfilesChanged: () => void }) {
  const qc = useQueryClient();
  const list = useListClientInvitations({ query: { queryKey: getListClientInvitationsQueryKey(), refetchInterval: 30000, refetchOnWindowFocus: true } });
  const forms = useListClientForms();
  const [formId, setFormId] = useState("");
  const templates = (forms.data?.forms ?? []).filter(f => !f.archived);
  const create = useCreateClientInvitation();
  const revoke = useRevokeClientInvitation();
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [formErr, setFormErr] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState("");
  const linkRef = useRef<HTMLTextAreaElement>(null);

  const invitations = list.data?.invitations ?? [];
  const accepted = invitations.filter(i => i.status === "accepted").length;
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (!list.data) return;
    if (prev.current !== null && prev.current !== accepted) onProfilesChanged();
    prev.current = accepted;
  }, [accepted, list.data, onProfilesChanged]);

  const refresh = () => qc.invalidateQueries({ queryKey: getListClientInvitationsQueryKey() });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !company.trim()) { setFormErr("Escribe un email valido y el nombre de la empresa."); return; }
    create.mutate({ data: { email: email.trim(), companyName: company.trim(), ...(formId ? { formId } : {}) } }, {
      onSuccess: (r) => { setLink(r.url ?? invitationUrl(r.token)); setCopied(false); setEmail(""); setCompany(""); refresh(); },
      onError: (err) => setFormErr(apiErrorMessage(err, "No se pudo crear la invitacion.")),
    });
  };

  const copy = async () => {
    if (!link) return;
    try { await navigator.clipboard.writeText(link); setCopied(true); }
    catch { linkRef.current?.focus(); linkRef.current?.select(); setFormErr("Copia manual: el enlace esta seleccionado, usa Ctrl/Cmd+C."); }
  };

  const doRevoke = (id: string) => {
    if (!confirm("Revocar esta invitacion? El enlace dejara de funcionar.")) return;
    setActionErr("");
    revoke.mutate({ id }, { onSuccess: refresh, onError: (err) => setActionErr(apiErrorMessage(err, "No se pudo revocar.")) });
  };

  return (
    <section style={{ marginBottom: 20 }} data-testid="section-invitations">
      <div className={`${styles.card} ${styles.light}`}>
        <h3 className={styles.cardTitle}>Invitar a un negocio</h3>
        <form onSubmit={submit} className={`${styles.grid} ${styles.grid2}`} data-testid="form-invite">
          <input className="" style={{ padding: 10, border: "1px solid #ddd", borderRadius: 6, minHeight: 44 }} type="email" placeholder="Email del cliente" value={email} onChange={e => setEmail(e.target.value)} data-testid="input-invite-email" />
          <input style={{ padding: 10, border: "1px solid #ddd", borderRadius: 6, minHeight: 44 }} placeholder="Nombre de la empresa" value={company} maxLength={200} onChange={e => setCompany(e.target.value)} data-testid="input-invite-company" />
          <select style={{ padding: 10, border: "1px solid #ddd", borderRadius: 6, minHeight: 44 }} value={formId} onChange={e => setFormId(e.target.value)} aria-label="Plantilla de formulario" data-testid="select-invite-template">
            <option value="">Onboarding estandar</option>
            {templates.map(f => <option key={f.id} value={f.id}>{f.definition.title}</option>)}
          </select>
          <button className={styles.btn} type="submit" disabled={create.isPending} data-testid="button-create-invite">{create.isPending ? "Creando..." : "Crear invitacion"}</button>
        </form>
        {formId && <div style={{ marginTop: 10 }}><PreviewLinkPanel url={formPreviewUrl(formId)} testid="panel-invite-template-preview" /></div>}
        {formErr && <p className={`${styles.err} ${styles.errLight}`} role="alert" data-testid="text-invite-error">{formErr}</p>}
        {link && (
          <div style={{ marginTop: 12 }} data-testid="panel-invite-link">
            <p className={`${styles.note} ${styles.noteLight}`}>Este enlace se muestra una sola vez. Copialo ahora y enviaselo al cliente.</p>
            <textarea ref={linkRef} readOnly rows={3} value={link} className={styles.linkBox} onFocus={e => e.currentTarget.select()} data-testid="input-invite-link" />
            <div className={styles.invActions}>
              <button className={styles.btn} onClick={copy} data-testid="button-copy-invite">{copied ? "Copiado" : "Copiar enlace"}</button>
              <button className={styles.btnGhost} onClick={() => setLink(null)} data-testid="button-dismiss-invite">Ya lo copie, ocultar</button>
            </div>
          </div>
        )}
      </div>

      <div className={`${styles.card} ${styles.light}`}>
        <div className={styles.invHead}>
          <h3 className={styles.cardTitle} style={{ margin: 0 }}>Invitaciones ({invitations.length})</h3>
          <button className={styles.btnGhost} onClick={() => list.refetch()} data-testid="button-refresh-invites">Actualizar</button>
        </div>
        {actionErr && <p className={`${styles.err} ${styles.errLight}`} role="alert" data-testid="text-invite-action-error">{actionErr}</p>}
        <div style={{ marginTop: 12 }}>
          {list.isLoading && <><div className={styles.skel} style={{ background: "#eee" }} /><div className={styles.skel} style={{ background: "#eee" }} /></>}
          {list.isError && (
            <div role="alert" data-testid="error-invitations">
              <p className={`${styles.err} ${styles.errLight}`}>{apiErrorMessage(list.error, "No se pudieron cargar las invitaciones.")}</p>
              <button className={styles.btnGhost} onClick={() => list.refetch()} data-testid="button-retry-invites">Reintentar</button>
            </div>
          )}
          {list.data && invitations.length === 0 && <p className={`${styles.note} ${styles.noteLight}`} data-testid="empty-invitations">Aun no hay invitaciones. Crea la primera arriba.</p>}
          {invitations.map(i => (
            <div key={i.id} className={styles.inv} data-testid={`row-invitation-${i.id}`}>
              <div className={styles.invHead}>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ wordBreak: "break-word" }}>{i.companyName}</strong>
                  <div className={`${styles.note} ${styles.noteLight}`} style={{ wordBreak: "break-all" }}>{i.email}</div>
                </div>
                <span className={`${styles.status} ${styles["st_" + i.status]}`} data-testid={`status-invitation-${i.id}`}>{STATUS[i.status] ?? i.status}</span>
              </div>
              <div className={`${styles.note} ${styles.noteLight}`} style={{ marginTop: 6 }}>
                Creada {new Date(i.createdAt).toLocaleDateString()} · Vence {new Date(i.expiresAt).toLocaleDateString()}
              </div>
              <div className={styles.invActions}>
                {i.status === "pending" && <button className={`${styles.btnGhost} ${styles.btnDanger}`} disabled={revoke.isPending} onClick={() => doRevoke(i.id)} data-testid={`button-revoke-${i.id}`}>Revocar</button>}
                {i.profile && <button className={styles.btnGhost} onClick={() => setOpen(open === i.id ? null : i.id)} data-testid={`button-review-${i.id}`}>{open === i.id ? "Ocultar perfil" : "Revisar perfil"}</button>}
              </div>
              {i.profile && open === i.id && <div style={{ marginTop: 10 }}><ProfileDetails profile={i.profile} id={i.id} /></div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
