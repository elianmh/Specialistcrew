import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useMarkClientInvitationSent, getListClientInvitationsQueryKey, type ClientInvitationSummary } from "@workspace/api-client-react";
import { apiErrorMessage } from "../../lib/onboarding";
import ProfileDetails from "./ProfileDetails";
import ConfirmationDialog from "./ConfirmationDialog";
import { EstimateResponseDetails } from "./EstimateEntry";
import styles from "../../styles/onboarding.module.css";
import b from "../../styles/formBuilder.module.css";

export const estResp = (i: ClientInvitationSummary) => (i.estimateResponses?.length ? i.estimateResponses : i.estimateResponse ? [i.estimateResponse] : []);
type Life = "completed" | "revoked" | "expired" | "inprogress" | "opened" | "sent" | "created";
export function lifecycle(i: ClientInvitationSummary): Life {
  if (i.status === "accepted" || estResp(i).some(r => r.submittedAt)) return "completed";
  if (i.status === "revoked") return "revoked";
  if (i.status === "expired") return "expired";
  if (i.startedAt) return "inprogress";
  if (i.firstOpenedAt) return "opened";
  if (i.sentAt) return "sent";
  return "created";
}
const LIFE: Record<Life, [string, string]> = {
  completed: ["Completada", b.bDone], revoked: ["Revocada", b.bBad], expired: ["Vencida", b.bBad],
  inprogress: ["En progreso", b.bProg], opened: ["Abierta", b.bOpen], sent: ["Enviada (confirmada)", b.bSent], created: ["Creada", ""],
};
const FILTERS: [string, string, (i: ClientInvitationSummary) => boolean][] = [
  ["all", "Todas", () => true],
  ["unopened", "Sin abrir", i => i.status === "pending" && i.trackingEnabled === true && !i.firstOpenedAt && !i.startedAt],
  ["opened", "Con aperturas", i => !!i.firstOpenedAt],
  ["inprogress", "En progreso", i => lifecycle(i) === "inprogress"],
  ["completed", "Completadas", i => i.status === "accepted" || estResp(i).some(r => !!r.submittedAt)],
  ["expired", "Vencidas", i => i.status === "expired"],
  ["revoked", "Revocadas", i => i.status === "revoked"],
  ["sent", "Envio confirmado", i => !!i.sentAt],
  ["unsent", "Sin confirmar envio", i => i.status === "pending" && !i.sentAt],
];
const EMAIL = { pending: "En cola (aun sin confirmar entrega)", sent: "Enviado por el servidor", failed: "Fallo el envio" } as const;
const fmt = (d?: string) => (d ? new Date(d).toLocaleString() : null);

export default function InvitationActivityList({ invitations, isLoading, error, onRetry, onRefresh, onRevoke, revoking, refreshing = false }: {
  invitations: ClientInvitationSummary[]; isLoading: boolean; error: unknown; onRetry: () => void; onRefresh: () => void;
  onRevoke: (id: string) => void; revoking: boolean; refreshing?: boolean;
}) {
  const qc = useQueryClient();
  const mark = useMarkClientInvitationSent();
  const [q, setQ] = useState("");
  const [f, setF] = useState("all");
  const [open, setOpen] = useState<string | null>(null);
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [confirmSent, setConfirmSent] = useState<ClientInvitationSummary | null>(null);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map(([k, , fn]) => [k, invitations.filter(fn).length])), [invitations]);
  const shown = useMemo(() => {
    const fn = FILTERS.find(x => x[0] === f)![2];
    const s = q.trim().toLowerCase();
    return invitations.filter(fn).filter(i => !s || [i.companyName, i.profile?.companyName, i.email, i.formTitle, ...estResp(i).flatMap(r => [r.name, r.email])].some(x => (x ?? "").toLowerCase().includes(s)));
  }, [invitations, f, q]);

  const doMark = (i: ClientInvitationSummary) => {
    mark.mutate({ id: i.id }, {
      onSuccess: async () => { setConfirmSent(null); await qc.invalidateQueries({ queryKey: getListClientInvitationsQueryKey() }); setMsg(m => ({ ...m, [i.id]: { ok: true, text: "Envio confirmado y guardado." } })); },
      onError: e => { setConfirmSent(null); setMsg(m => ({ ...m, [i.id]: { ok: false, text: apiErrorMessage(e, "No se pudo guardar la confirmacion.") } })); },
    });
  };

  const row = (id: string, label: string, value: string | null | undefined, empty = "Pendiente") => (
    <div><dt>{label}</dt><dd data-testid={`text-${id}`}>{value ?? <span style={{ color: "#8a837c" }}>{empty}</span>}</dd></div>
  );

  return (
    <div className={`${styles.card} ${styles.light}`} data-testid="section-invitation-activity">
      <div className={styles.invHead}>
        <h3 className={styles.cardTitle} style={{ margin: 0 }}>Seguimiento de formularios ({invitations.length})</h3>
        <button className={styles.btnGhost} disabled={refreshing} onClick={onRefresh} data-testid="button-refresh-invites">{refreshing ? "Actualizando..." : "Actualizar"}</button>
      </div>
      <p className={`${styles.note} ${styles.noteLight}`} style={{ marginTop: 6 }}>Se actualiza cada 30 segundos. Una apertura indica que el enlace cargó, no quién lo abrió. «En progreso» indica que la cuenta invitada y verificada accedió al formulario. No hay datos de aperturas anteriores a este seguimiento.</p>
      <input className={`${b.input} ${b.search}`} type="search" placeholder="Buscar por empresa, email o formulario" value={q} onChange={e => setQ(e.target.value)} data-testid="input-search-invitations" />
      <div className={b.filters} role="group" aria-label="Filtrar por estado">
        {FILTERS.map(([k, l]) => (
          <button key={k} type="button" className={`${b.fbtn} ${f === k ? b.fbtnOn : ""}`} aria-pressed={f === k} onClick={() => setF(k)} data-testid={`filter-invitations-${k}`}>
            {l} <span data-testid={`count-invitations-${k}`}>{counts[k]}</span>
          </button>
        ))}
      </div>
      {isLoading && <><div className={styles.skel} style={{ background: "#eee" }} /><div className={styles.skel} style={{ background: "#eee" }} /></>}
      {!!error && (
        <div role="alert" data-testid="error-invitations">
          <p className={`${styles.err} ${styles.errLight}`}>{apiErrorMessage(error, "No se pudieron cargar las invitaciones.")}</p>
          <button className={styles.btnGhost} onClick={onRetry} data-testid="button-retry-invites">Reintentar</button>
        </div>
      )}
      {!isLoading && !error && invitations.length === 0 && <p className={`${styles.note} ${styles.noteLight}`} data-testid="empty-invitations">{f === "all" ? "Aún no hay invitaciones. Crea la primera en la sección de arriba." : `No hay invitaciones en «${FILTERS.find(x => x[0] === f)?.[1]}».`}</p>}
      {invitations.length > 0 && shown.length === 0 && <p className={`${styles.note} ${styles.noteLight}`} data-testid="empty-invitations-filtered">Ninguna invitacion coincide con la busqueda o el filtro.</p>}
      {shown.map(i => {
        const life = lifecycle(i);
        const legacy = i.trackingEnabled === false && !i.firstOpenedAt;
        const done = i.acceptedAt ?? estResp(i).find(r => r.submittedAt)?.submittedAt ?? i.profile?.createdAt;
        const est = i.kind === "estimate" || i.kind === "questionnaire";
        const resps = estResp(i);
        const sharedLink = est && !i.email;
        const hasReview = !!i.profile || resps.length > 0;
        const canMark = i.status === "pending" && !i.sentAt;
        const m = msg[i.id];
        return (
          <div key={i.id} className={styles.inv} style={{ minWidth: 0 }} data-testid={`row-invitation-${i.id}`}>
            <div className={styles.invHead}>
              <div style={{ minWidth: 0 }}>
                <strong style={{ wordBreak: "break-word" }} data-testid={`text-company-${i.id}`}>{i.profile?.companyName ?? i.companyName}</strong>
                <div className={`${styles.note} ${styles.noteLight}`} style={{ wordBreak: "break-all" }}>{sharedLink ? "Enlace sin email previo (primera cuenta)" : i.email}</div>
                <div className={`${styles.note} ${styles.noteLight}`} data-testid={`text-form-title-${i.id}`}>{i.kind === "questionnaire" ? "Preguntas" : est ? "Estimado" : "Formulario"}: {i.formTitle ?? "Onboarding estandar"}</div>
              </div>
              <span className={`${b.badge} ${LIFE[life][1]}`} data-testid={`status-invitation-${i.id}`}>{LIFE[life][0]}</span>
            </div>
            <dl className={b.tl}>
              {row(`created-${i.id}`, "Creada", fmt(i.createdAt))}
              {row(`sent-${i.id}`, "Envio confirmado", fmt(i.sentAt), "Sin confirmar")}
              {row(`first-open-${i.id}`, "Primera apertura registrada", fmt(i.firstOpenedAt), legacy ? "Sin datos anteriores" : "Sin aperturas registradas")}
              {row(`last-open-${i.id}`, "Última apertura registrada", fmt(i.lastOpenedAt), legacy ? "Sin datos anteriores" : "Sin aperturas registradas")}
              {row(`open-count-${i.id}`, "Aperturas registradas", legacy ? null : String(i.openCount ?? 0), "Sin datos anteriores")}
              {row(`started-${i.id}`, "Inicio verificado", fmt(i.startedAt), legacy && i.status === "accepted" ? "Sin datos anteriores" : "Sin iniciar")}
              {row(`completed-${i.id}`, "Completada", fmt(done), "Sin completar")}
              {i.profile?.updatedAt && row(`updated-${i.id}`, "Última actualización de datos", fmt(i.profile.updatedAt))}
              {est && row(`estimate-count-${i.id}`, "Cuentas registradas", String(resps.length), "0")}
              {est && row(`estimate-submitted-count-${i.id}`, "Formularios enviados", String(resps.filter(r => r.submittedAt).length), "0")}
              {i.emailStatus && row(`email-owner-${i.id}`, "Aviso al dueno", EMAIL[i.emailStatus.owner ?? "pending"])}
              {i.emailStatus && row(`email-prospect-${i.id}`, "Copia al prospecto", EMAIL[i.emailStatus.prospect ?? "pending"])}
              {row(`expires-${i.id}`, "Vence", fmt(i.expiresAt))}
            </dl>
            {m && <p role={m.ok ? "status" : "alert"} className={m.ok ? styles.note : `${styles.err} ${styles.errLight}`} style={m.ok ? { color: "#17653a", fontWeight: 600 } : undefined} data-testid={`text-mark-sent-${i.id}`}>{m.text}</p>}
            <div className={styles.invActions}>
              {canMark && <button className={styles.btnGhost} disabled={mark.isPending} onClick={() => setConfirmSent(i)} data-testid={`button-mark-sent-${i.id}`}>Marcar como enviada</button>}
              {i.status === "pending" && <button className={`${styles.btnGhost} ${styles.btnDanger}`} disabled={revoking} onClick={() => onRevoke(i.id)} data-testid={`button-revoke-${i.id}`}>Revocar</button>}
              {hasReview && <button className={styles.btnGhost} onClick={() => setOpen(open === i.id ? null : i.id)} data-testid={`button-review-${i.id}`}>{open === i.id ? "Ocultar respuestas" : "Ver respuestas"}</button>}
            </div>
            {open === i.id && <div style={{ marginTop: 10, minWidth: 0 }}>
              {resps.map((r, k) => <div key={r.email + k} style={{ marginBottom: 8 }}><EstimateResponseDetails response={r} id={`${i.id}-${k}`} /></div>)}
              {i.profile && <ProfileDetails profile={i.profile} id={i.id} />}
            </div>}
          </div>
        );
      })}
      {confirmSent && <ConfirmationDialog title="Confirmar envío del enlace"
        description={`Confirma solo si ya enviaste el enlace de "${confirmSent.companyName}" por email, WhatsApp u otro canal. Este botón registra el envío; no manda el enlace automáticamente.`}
        confirmLabel="Confirmar envío" pending={mark.isPending} onClose={() => setConfirmSent(null)} onConfirm={() => doMark(confirmSent)} />}
    </div>
  );
}
