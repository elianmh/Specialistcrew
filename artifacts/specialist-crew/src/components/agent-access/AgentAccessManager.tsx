import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "@clerk/react";
import {
  useGetAgentAccess,
  useCreateAgentCredential,
  useRevokeAgentCredential,
  getGetAgentAccessQueryKey,
  type AgentCredential,
  type AgentCardScope,
} from "@workspace/api-client-react";
import s from "./agentAccess.module.css";

const MAX_ACTIVE_PER_PROFILE = 20;
const EXPIRY_OPTIONS = [7, 30, 90] as const;

function fmtDate(iso: string | null | undefined) {
  if (!iso) return "Nunca";
  return new Date(iso).toLocaleString("es", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function credStatus(c: AgentCredential): "active" | "revoked" | "expired" {
  if (c.revokedAt) return "revoked";
  if (new Date(c.expiresAt).getTime() <= Date.now()) return "expired";
  return "active";
}

function errMsg(e: unknown, fallback: string) {
  const anyE = e as { data?: { error?: string; message?: string }; message?: string } | null;
  return anyE?.data?.error || anyE?.data?.message || anyE?.message || fallback;
}

const SCOPE_LABEL: Record<string, string> = {
  "card:read": "Leer",
  "card:write": "Editar",
  "card:upload": "Subir imagenes",
};

export default function AgentAccessManager() {
  const { user } = useUser();
  const userId = user?.id ?? "anon";
  const qc = useQueryClient();
  const queryKey = useMemo(() => [...getGetAgentAccessQueryKey(), userId], [userId]);

  const access = useGetAgentAccess({ query: { queryKey, refetchOnMount: "always", staleTime: 0, refetchInterval: 30_000, refetchOnWindowFocus: true } });
  const data = access.data;

  // One-time secret lives ONLY in component memory.
  const [token, setToken] = useState<string | null>(null);
  const [tokenLabel, setTokenLabel] = useState("");
  const [reveal, setReveal] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "ok" | "err">("idle");

  const [target, setTarget] = useState("");
  const [label, setLabel] = useState("");
  const [allowWrite, setAllowWrite] = useState(false);
  const [allowUpload, setAllowUpload] = useState(false);
  const [ack, setAck] = useState(false);
  const [days, setDays] = useState<number>(30);
  const [formErr, setFormErr] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [revokeErr, setRevokeErr] = useState("");
  const [notice, setNotice] = useState("");

  // Clear secret on unmount or user change (logout).
  const clearSecret = () => { setToken(null); setReveal(false); setCopyState("idle"); };
  useEffect(() => () => clearSecret(), []);
  const lastUser = useRef(userId);
  useEffect(() => { if (lastUser.current !== userId) { lastUser.current = userId; clearSecret(); } }, [userId]);

  const create = useCreateAgentCredential({ mutation: { gcTime: 0 } });
  const revoke = useRevokeAgentCredential({ mutation: { gcTime: 0 } });
  const createResetRef = useRef(create.reset);
  createResetRef.current = create.reset;

  const employees = data?.employees ?? [];
  useEffect(() => {
    if (!target && employees.length > 0) setTarget(employees[0].id);
  }, [employees, target]);

  const activeForTarget = (data?.credentials ?? []).filter(c => c.targetUserId === target && credStatus(c) === "active").length;
  const capReached = activeForTarget >= MAX_ACTIVE_PER_PROFILE;

  const scopes: AgentCardScope[] = useMemo(() => {
    const out: AgentCardScope[] = ["card:read" as AgentCardScope];
    if (allowWrite) out.push("card:write" as AgentCardScope);
    if (allowWrite && allowUpload) out.push("card:upload" as AgentCardScope);
    return out;
  }, [allowWrite, allowUpload]);

  const onCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(""); setNotice("");
    if (!target) { setFormErr("Elige el perfil de empleado."); return; }
    if (!label.trim()) { setFormErr("Ponle un nombre a la clave."); return; }
    if (allowWrite && !ack) { setFormErr("Confirma que entiendes que los cambios se publican directamente."); return; }
    if (capReached) { setFormErr(`Este perfil ya tiene ${MAX_ACTIVE_PER_PROFILE} claves activas. Revoca alguna primero.`); return; }
    clearSecret();
    create.mutate(
      { data: { targetUserId: target, label: label.trim(), scopes, expiresInDays: days, acknowledgeDirectEdits: allowWrite ? ack : false } },
      {
        onSuccess: res => {
          setToken(res.token);
          setTokenLabel(res.credential.label);
          createResetRef.current(); // drop token from MutationCache
          setLabel(""); setAck(false);
          qc.invalidateQueries({ queryKey: getGetAgentAccessQueryKey() });
        },
        onError: err => { setFormErr(errMsg(err, "No se pudo crear la clave.")); createResetRef.current(); },
      },
    );
  };

  const onRevoke = (id: string) => {
    setRevokeErr(""); setNotice("");
    revoke.mutate({ id }, {
      onSuccess: c => { setConfirmId(null); setNotice(`Clave "${c.label}" revocada.`); qc.invalidateQueries({ queryKey: getGetAgentAccessQueryKey() }); },
      onError: err => setRevokeErr(errMsg(err, "No se pudo revocar la clave.")),
    });
  };

  const copy = async (text: string, which: "token" | "other") => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === "token") setCopyState("ok");
    } catch {
      if (which === "token") setCopyState("err");
    }
  };

  const base = typeof window !== "undefined" ? window.location.origin + "/api/agent" : "/api/agent";
  const guide = `Base URL: ${base}
Autenticacion: Authorization: Bearer TU_CLAVE

GET   ${base}/card
      Devuelve solo la tarjeta vinculada a esta clave.

PATCH ${base}/card      (requiere card:write)
      Content-Type: application/json
      Campos permitidos: name, title, company, tagline, tags, slug,
      links [{ id, type, label, value }], colores y apariencia.
      No se aceptan id, userId, role ni permissions.

POST  ${base}/card/image/profile   (requiere card:write + card:upload)
POST  ${base}/card/image/banner
      Cuerpo: bytes JPEG, PNG o WebP (max 5 MB).
      Content-Type: image/jpeg | image/png | image/webp
      Devuelve la tarjeta actualizada.

Especificacion OpenAPI: GET ${base}/openapi.json`;

  const curl = `curl -s ${base}/card \\
  -H "Authorization: Bearer TU_CLAVE"

curl -s -X PATCH ${base}/card \\
  -H "Authorization: Bearer TU_CLAVE" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Director de Ventas","tagline":"Fort Myers, FL"}'

curl -s -X POST ${base}/card/image/profile \\
  -H "Authorization: Bearer TU_CLAVE" \\
  -H "Content-Type: image/jpeg" \\
  --data-binary @foto.jpg`;

  const agentPrompt = `Eres un agente que mantiene mi tarjeta digital de Specialist Crew.
Usa la API REST en ${base} con el encabezado "Authorization: Bearer TU_CLAVE".
Lee primero GET /card y el contrato en GET /openapi.json.
Solo puedes modificar esta tarjeta (PATCH /card y POST /card/image/profile|banner).
Los cambios se publican al instante: confirma conmigo antes de editar.
Nunca incluyas id, userId, role ni permissions. No accedas a otros datos.`;

  if (access.isLoading) {
    return (
      <div className={s.root} data-testid="agent-access-loading">
        <div className={s.skel} style={{ height: 120 }} />
        <div className={s.skel} style={{ height: 220 }} />
      </div>
    );
  }
  if (access.isError) {
    return (
      <div className={s.root}>
        <div className={s.errorBox} data-testid="agent-access-error">
          <span>{errMsg(access.error, "No se pudo cargar el acceso de agentes.")}</span>
          <button type="button" className={s.btnGhost} onClick={() => access.refetch()}>Reintentar</button>
        </div>
      </div>
    );
  }

  const creds = data?.credentials ?? [];
  const events = data?.events ?? [];

  return (
    <div className={s.root} data-testid="agent-access-manager">
      <section className={s.intro}>
        <h3 className={s.h3}>Claves para agentes de IA</h3>
        <p className={s.p}>
          Una clave permite que un agente o script lea y edite <strong>solo una tarjeta digital</strong> por HTTP (REST).
          No da acceso al CRM ni a otros registros. No es un servidor MCP ni la antigua clave global.
        </p>
      </section>

      {token && (
        <section className={s.secret} data-testid="agent-token-panel">
          <div className={s.secretHead}>
            <strong>Clave creada: {tokenLabel}</strong>
            <span className={s.warn}>Copiala ahora. No se volvera a mostrar.</span>
          </div>
          <div className={s.secretRow}>
            <input
              className={s.secretInput}
              type={reveal ? "text" : "password"}
              value={token}
              readOnly
              autoComplete="off"
              spellCheck={false}
              aria-label="Clave de agente"
              data-testid="agent-token-input"
            />
            <button type="button" className={s.btnGhost} onClick={() => setReveal(r => !r)} data-testid="agent-token-reveal">
              {reveal ? "Ocultar" : "Mostrar"}
            </button>
            <button type="button" className={s.btnPrimary} onClick={() => copy(token, "token")} data-testid="agent-token-copy">
              {copyState === "ok" ? "Copiada" : "Copiar"}
            </button>
          </div>
          {copyState === "err" && <div className={s.errText}>No se pudo copiar. Muestra la clave y copiala manualmente.</div>}
          <button type="button" className={s.linkBtn} onClick={clearSecret} data-testid="agent-token-dismiss">Ya la guarde, ocultar</button>
        </section>
      )}

      <form className={s.card} onSubmit={onCreate} data-testid="agent-create-form">
        <h4 className={s.h4}>Nueva clave</h4>
        <div className={s.grid}>
          <label className={s.field}>
            <span className={s.lbl}>Perfil</span>
            {data?.canChooseEmployee ? (
              <select className={s.input} value={target} onChange={e => setTarget(e.target.value)} data-testid="agent-target-select">
                {employees.map(emp => <option key={emp.id} value={emp.id}>{emp.name || emp.email} {emp.email ? `(${emp.email})` : ""}</option>)}
              </select>
            ) : (
              <div className={s.static}>{employees[0]?.name || employees[0]?.email || "Mi perfil"}</div>
            )}
          </label>
          <label className={s.field}>
            <span className={s.lbl}>Nombre de la clave</span>
            <input className={s.input} maxLength={100} value={label} onChange={e => setLabel(e.target.value)} placeholder="Ej. Asistente de ventas" data-testid="agent-label-input" />
          </label>
          <label className={s.field}>
            <span className={s.lbl}>Expira en</span>
            <select className={s.input} value={days} onChange={e => setDays(Number(e.target.value))} data-testid="agent-expiry-select">
              {EXPIRY_OPTIONS.map(d => <option key={d} value={d}>{d} dias</option>)}
            </select>
          </label>
        </div>

        <div className={s.scopes}>
          <label className={s.check}><input type="checkbox" checked disabled /> Leer tarjeta (siempre incluido)</label>
          <label className={s.check}>
            <input type="checkbox" checked={allowWrite} onChange={e => { setAllowWrite(e.target.checked); if (!e.target.checked) { setAllowUpload(false); setAck(false); } }} data-testid="agent-scope-write" />
            Permitir editar datos y links
          </label>
          <label className={`${s.check} ${!allowWrite ? s.disabled : ""}`}>
            <input type="checkbox" checked={allowUpload} disabled={!allowWrite} onChange={e => setAllowUpload(e.target.checked)} data-testid="agent-scope-upload" />
            Permitir subir foto y banner (requiere editar)
          </label>
          {allowWrite && (
            <label className={`${s.check} ${s.ack}`}>
              <input type="checkbox" checked={ack} onChange={e => setAck(e.target.checked)} data-testid="agent-ack" />
              Entiendo que los cambios del agente se publican en la tarjeta sin aprobacion por solicitud.
            </label>
          )}
        </div>

        {capReached && <div className={s.errText}>Limite de {MAX_ACTIVE_PER_PROFILE} claves activas alcanzado para este perfil.</div>}
        {formErr && <div className={s.errText} data-testid="agent-create-error">{formErr}</div>}
        <div className={s.actions}>
          <button type="submit" className={s.btnPrimary} disabled={create.isPending || capReached || (allowWrite && !ack)} data-testid="agent-create-submit">
            {create.isPending ? "Creando..." : "Crear clave"}
          </button>
          <span className={s.muted}>{activeForTarget}/{MAX_ACTIVE_PER_PROFILE} activas en este perfil</span>
        </div>
      </form>

      <section className={s.card}>
        <div className={s.rowHead}>
          <h4 className={s.h4}>Claves existentes</h4>
          {access.isFetching && <span className={s.muted}>Actualizando...</span>}
        </div>
        {notice && <div className={s.okText} data-testid="agent-revoke-notice">{notice}</div>}
        {revokeErr && <div className={s.errText} data-testid="agent-revoke-error">{revokeErr}</div>}
        {creds.length === 0 ? (
          <div className={s.empty}>Aun no hay claves. Crea una arriba para conectar tu agente.</div>
        ) : (
          <ul className={s.list} data-testid="agent-credential-list">
            {creds.map(c => {
              const st = credStatus(c);
              return (
                <li key={c.id} className={s.item} data-testid={`agent-credential-${c.id}`}>
                  <div className={s.itemMain}>
                    <div className={s.itemTitle}>
                      <span>{c.label}</span>
                      <span className={`${s.badge} ${s[`badge_${st}`]}`}>{st === "active" ? "Activa" : st === "revoked" ? "Revocada" : "Expirada"}</span>
                    </div>
                    <div className={s.meta}>
                      <code className={s.code}>{c.prefix}...</code>
                      <span>Perfil: {c.targetName}</span>
                      <span>{c.scopes.map(sc => SCOPE_LABEL[sc] ?? sc).join(", ")}</span>
                    </div>
                    <div className={s.meta}>
                      <span>Creada {fmtDate(c.createdAt)} por {c.creatorName}</span>
                      <span>{st === "revoked" ? `Revocada ${fmtDate(c.revokedAt)}` : `Expira ${fmtDate(c.expiresAt)}`}</span>
                      <span>Ultimo uso: {fmtDate(c.lastUsedAt)}</span>
                    </div>
                  </div>
                  {st === "active" && (
                    confirmId === c.id ? (
                      <div className={s.confirm}>
                        <span>Revocar?</span>
                        <button type="button" className={s.btnDanger} disabled={revoke.isPending} onClick={() => onRevoke(c.id)} data-testid={`agent-revoke-confirm-${c.id}`}>
                          {revoke.isPending ? "Revocando..." : "Si, revocar"}
                        </button>
                        <button type="button" className={s.btnGhost} disabled={revoke.isPending} onClick={() => setConfirmId(null)}>Cancelar</button>
                      </div>
                    ) : (
                      <button type="button" className={s.btnGhost} onClick={() => { setConfirmId(c.id); setRevokeErr(""); }} data-testid={`agent-revoke-${c.id}`}>Revocar</button>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={s.card} data-testid="agent-guide">
        <h4 className={s.h4}>Guia de conexion (HTTP REST)</h4>
        <p className={s.p}>Usa estas plantillas. Reemplaza TU_CLAVE por tu clave; nunca la pegues en lugares publicos.</p>
        <div className={s.docHead}><span className={s.lbl}>Endpoints</span><button type="button" className={s.linkBtn} onClick={() => copy(guide, "other")}>Copiar</button></div>
        <pre className={s.pre}>{guide}</pre>
        <div className={s.docHead}><span className={s.lbl}>Ejemplos curl</span><button type="button" className={s.linkBtn} onClick={() => copy(curl, "other")}>Copiar</button></div>
        <pre className={s.pre}>{curl}</pre>
        <div className={s.docHead}><span className={s.lbl}>Instrucciones para tu agente</span><button type="button" className={s.linkBtn} onClick={() => copy(agentPrompt, "other")} data-testid="agent-copy-prompt">Copiar</button></div>
        <pre className={s.pre}>{agentPrompt}</pre>
        <a className={s.linkBtn} href={`${base}/openapi.json`} target="_blank" rel="noopener noreferrer">Abrir openapi.json</a>
      </section>

      {events.length > 0 && (
        <section className={s.card}>
          <h4 className={s.h4}>Actividad reciente de agentes</h4>
          <ul className={s.list}>
            {events.map(ev => (
              <li key={ev.id} className={s.event}>
                <span className={s.muted}>{fmtDate(ev.createdAt)}</span>
                <span>{ev.credentialLabel} - {ev.action} en {ev.targetName}{ev.fields.length ? ` (${ev.fields.join(", ")})` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
