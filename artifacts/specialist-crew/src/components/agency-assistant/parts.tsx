import { useGetAssistantNotifications } from "@workspace/api-client-react";
import type { AssistantAction, AssistantMessage, AssistantSource } from "@workspace/api-client-react";
import { CheckCircle2, ExternalLink, Link2, Loader2, ShieldCheck, XCircle } from "lucide-react";
import s from "./assistant.module.css";
import { useAssistantKeys } from "./queryKeys";

export const fmtWhen = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
};

export function errText(e: unknown): string {
  if (e && typeof e === "object") {
    const data = (e as { data?: unknown }).data;
    if (data && typeof data === "object" && typeof (data as { error?: unknown }).error === "string") return (data as { error: string }).error;
    if (e instanceof Error && e.message) return e.message;
  }
  return "Error desconocido";
}

/** Safe link classification: internal CRM hash, same-site path, or https. Anything else is not clickable. */
export function classifyUrl(url: string): { kind: "hash"; view: string } | { kind: "path" | "external"; href: string } | null {
  const u = (url || "").trim();
  if (!u) return null;
  const hashIdx = u.indexOf("#");
  if ((u.startsWith("/admin") || u.startsWith("#")) && hashIdx >= 0) return { kind: "hash", view: u.slice(hashIdx + 1).split(/[?&/]/)[0] };
  if (u.startsWith("/") && !u.startsWith("//")) return { kind: "path", href: u };
  if (/^https:\/\//i.test(u)) return { kind: "external", href: u };
  return null;
}

export function SafeLink({ url, label, onOpenView, className, testId }: {
  url: string; label: string; onOpenView: (view: string) => void; className: string; testId?: string;
}) {
  const c = classifyUrl(url);
  if (!c) return <span className={className}>{label}</span>;
  if (c.kind === "hash") {
    return <button type="button" className={className} onClick={() => onOpenView(c.view)} data-testid={testId}><Link2 size={11} /> {label}</button>;
  }
  return (
    <a className={className} href={c.href} target="_blank" rel="noopener noreferrer" data-testid={testId}>
      <ExternalLink size={11} /> {label}
    </a>
  );
}

export function MessageBubble({ m, onOpenView }: { m: AssistantMessage; onOpenView: (v: string) => void }) {
  const paras = m.body.split(/\n{2,}/).filter(p => p.trim());
  const user = m.role === "user";
  return (
    <div className={`${s.msg} ${user ? s.msgUser : s.msgBot} ${m.error ? s.msgErr : ""}`} data-testid={`msg-${m.id}`}>
      {paras.map((p, i) => <p key={i}>{p}</p>)}
      {m.sources.length > 0 && (
        <div className={s.sources}>
          {m.sources.map((src: AssistantSource, i) => (
            <SafeLink key={i} url={src.url} label={src.label} onOpenView={onOpenView} className={s.source} testId={`link-source-${m.id}-${i}`} />
          ))}
        </div>
      )}
      <div className={s.msgTime}>{user ? "Tú" : "Asistente"} · {fmtWhen(m.createdAt)}</div>
    </div>
  );
}

const STATUS_LABEL: Record<AssistantAction["status"], string> = {
  PENDING: "Esperando confirmación",
  APPLIED: "Aplicada",
  CANCELLED: "Cancelada",
  EXPIRED: "Expirada",
  FAILED: "Falló",
};

export function ActionCard({ a, busy, locked, onConfirm, onCancel }: {
  a: AssistantAction; busy: "confirm" | "cancel" | null; locked: boolean;
  onConfirm: () => void; onCancel: () => void;
}) {
  const expired = a.status === "PENDING" && new Date(a.expiresAt).getTime() < Date.now();
  const actionable = a.status === "PENDING" && !expired;
  return (
    <div className={s.action} data-testid={`card-action-${a.id}`}>
      <div className={s.actionHead}>
        <ShieldCheck size={15} /> {a.label}
        <span className={`${s.chip} ${s[`chip${expired ? "EXPIRED" : a.status}`]}`}>{expired ? "Expirada" : STATUS_LABEL[a.status]}</span>
      </div>
      <div className={s.actionBody}>
        {a.description && <div style={{ fontSize: "0.82rem" }}>{a.description}</div>}
        {a.changes.length > 0 && (
          <table className={s.changes}>
            <thead><tr><th>Campo</th><th>Antes</th><th>Después</th></tr></thead>
            <tbody>
              {a.changes.map((c, i) => (
                <tr key={i}><td>{c.field}</td><td className={s.before}>{c.before || "(vacío)"}</td><td className={s.after}>{c.after || "(vacío)"}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        {a.result && <div className={`${s.alert} ${a.status === "FAILED" ? s.alertError : s.alertInfo}`} style={{ marginBottom: 0 }}>{a.result}</div>}
        {actionable ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <button className={`${s.btn} ${s.primary}`} disabled={locked} onClick={onConfirm} data-testid={`button-confirm-action-${a.id}`}>
              {busy === "confirm" ? <Loader2 size={14} className={s.spin} /> : <CheckCircle2 size={14} />} Confirmar
            </button>
            <button className={`${s.btn} ${s.ghost}`} disabled={locked} onClick={onCancel} data-testid={`button-cancel-action-${a.id}`}>
              {busy === "cancel" ? <Loader2 size={14} className={s.spin} /> : <XCircle size={14} />} Cancelar
            </button>
            <span className={s.muted}>Nada cambia hasta que pulses Confirmar. Vence {fmtWhen(a.expiresAt)}.</span>
          </div>
        ) : (
          <div className={s.muted}>{a.status === "PENDING" ? "Esta propuesta venció. Pide al asistente que la genere de nuevo." : `Creada ${fmtWhen(a.createdAt)}`}</div>
        )}
      </div>
    </div>
  );
}

/** Sidebar unread count. Mounted only after the admin role check. Polls every 30s. */
export function AssistantUnreadBadge() {
  const { getGetAssistantNotificationsQueryKey } = useAssistantKeys();
  const q = useGetAssistantNotifications({
    query: { queryKey: getGetAssistantNotificationsQueryKey(), refetchInterval: 30_000, retry: false },
  });
  const n = q.data?.unreadCount ?? 0;
  if (!n) return null;
  return <span className={s.badge} aria-label={`${n} notificaciones sin leer`} data-testid="badge-assistant-unread">{n > 99 ? "99+" : n}</span>;
}
