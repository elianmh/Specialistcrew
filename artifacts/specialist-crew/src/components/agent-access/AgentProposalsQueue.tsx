import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAgentProposals,
  useReviewAgentProposal,
  getGetAgentProposalsQueryKey,
  getGetAgentAccessQueryKey,
} from "@workspace/api-client-react";
import s from "./agentAccess.module.css";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pendiente", APPLIED: "Aplicada", FAILED: "Fallida", CANCELLED: "Cancelada", EXPIRED: "Expirada",
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function statusOf(e: unknown): number | undefined {
  return (e as { status?: number } | null)?.status;
}
function msgOf(e: unknown, fb: string) {
  const a = e as { data?: { error?: string; message?: string }; message?: string } | null;
  return a?.data?.error || a?.data?.message || a?.message || fb;
}

export default function AgentProposalsQueue({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const queryKey = [...getGetAgentProposalsQueryKey(), userId];
  const q = useGetAgentProposals({ query: { queryKey, refetchInterval: 30_000, refetchOnWindowFocus: true, staleTime: 0 } });
  const review = useReviewAgentProposal({ mutation: { gcTime: 0 } });
  const [feedback, setFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const decide = (id: string, decision: "confirm" | "cancel") => {
    if (decision === "confirm" && !window.confirm("Confirmar aplicara estos cambios en el CRM. ¿Continuar?")) return;
    setBusy(id);
    review.mutate({ id, decision }, {
      onSuccess: p => {
        setFeedback(f => ({ ...f, [id]: { ok: true, text: decision === "confirm" ? (p.result || "Cambios aplicados.") : "Propuesta cancelada." } }));
        qc.invalidateQueries({ queryKey: getGetAgentProposalsQueryKey() });
        qc.invalidateQueries({ queryKey: getGetAgentAccessQueryKey() });
        if (decision === "confirm") {
          qc.invalidateQueries({ predicate: query => { const k = String(query.queryKey[0] ?? ""); return k.startsWith("/api/admin") || k.includes("lead") || k.includes("crm"); } });
        }
      },
      onError: e => {
        const st = statusOf(e);
        const text = st === 410 ? "La propuesta expiro (15 min). Pide al agente que la cree de nuevo."
          : st === 409 ? "Los datos cambiaron o la propuesta ya fue revisada. Revisa el registro y pide una nueva propuesta."
          : msgOf(e, "No se pudo revisar la propuesta.");
        setFeedback(f => ({ ...f, [id]: { ok: false, text } }));
        qc.invalidateQueries({ queryKey: getGetAgentProposalsQueryKey() });
      },
      onSettled: () => setBusy(null),
    });
  };

  const items = q.data ?? [];
  const pending = items.filter(p => p.status.toUpperCase() === "PENDING");
  const rest = items.filter(p => p.status.toUpperCase() !== "PENDING").slice(0, 10);

  return (
    <section className={s.card} data-testid="agent-proposals">
      <div className={s.rowHead}>
        <h4 className={s.h4}>Propuestas de agentes para revisar</h4>
        {q.isFetching && <span className={s.muted}>Actualizando...</span>}
      </div>
      <p className={s.hint}>Cada propuesta expira a los 15 minutos. Nada cambia en el CRM hasta que la confirmes aqui.</p>
      {q.isLoading ? (
        <div className={s.skel} style={{ height: 90 }} />
      ) : q.isError ? (
        <div className={s.errorBox}>
          <span>{msgOf(q.error, "No se pudieron cargar las propuestas.")}</span>
          <button type="button" className={s.btnGhost} onClick={() => q.refetch()}>Reintentar</button>
        </div>
      ) : pending.length === 0 && rest.length === 0 ? (
        <div className={s.empty}>No hay propuestas pendientes.</div>
      ) : (
        <ul className={s.list}>
          {[...pending, ...rest].map(p => {
            const fb = feedback[p.id];
            const st = p.status.toUpperCase();
            const isPending = st === "PENDING";
            const expired = new Date(p.expiresAt).getTime() <= Date.now();
            return (
              <li key={p.id} className={s.proposal} data-testid={`agent-proposal-${p.id}`}>
                <div className={s.itemTitle}>
                  <span>{p.label}</span>
                  <span className={`${s.badge} ${isPending && !expired ? s.badge_active : st === "FAILED" ? s.badge_revoked : s.badge_expired}`} data-testid={`status-proposal-${p.id}`}>{expired && isPending ? "Expirada" : (STATUS_LABEL[st] ?? st)}</span>
                </div>
                {p.description && <p className={s.p}>{p.description}</p>}
                <div className={s.meta}>
                  <span>Clave: {p.credentialLabel || "-"}</span>
                  <span>Perfil: {p.targetName || "-"}</span>
                  <span>Tipo: {p.kind}</span>
                  <span>Creada {fmt(p.createdAt)}</span>
                  <span>Expira {fmt(p.expiresAt)}</span>
                </div>
                {p.changes.length > 0 && (
                  <div className={s.diffWrap}>
                    <table className={s.diff}>
                      <thead><tr><th>Campo</th><th>Antes</th><th>Despues</th></tr></thead>
                      <tbody>
                        {p.changes.map((c, i) => (
                          <tr key={i} data-testid={`row-proposal-change-${p.id}-${i}`}><td>{c.field}</td><td className={s.before}>{c.before || "(vacio)"}</td><td className={s.after}>{c.after || "(vacio)"}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {p.result && !isPending && <div className={s.muted} data-testid={`text-proposal-result-${p.id}`}>Resultado: {p.result}</div>}
                {fb && <div className={fb.ok ? s.okText : s.errText} data-testid={`agent-proposal-feedback-${p.id}`}>{fb.text}</div>}
                {isPending && !expired && (
                  <div className={s.actions}>
                    <button type="button" className={s.btnPrimary} disabled={busy === p.id} onClick={() => decide(p.id, "confirm")} data-testid={`agent-proposal-confirm-${p.id}`}>
                      {busy === p.id ? "Procesando..." : "Confirmar cambios"}
                    </button>
                    <button type="button" className={s.btnGhost} disabled={busy === p.id} onClick={() => decide(p.id, "cancel")} data-testid={`agent-proposal-cancel-${p.id}`}>
                      Cancelar
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
