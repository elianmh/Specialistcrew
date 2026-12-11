import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "@clerk/react";
import {
  useGetAgentAccess,
  useCreateAgentCredential,
  useRevokeAgentCredential,
  getGetAgentAccessQueryKey,
  useUpdateAgentPermissions,
  type AgentCredential,
  type AgentSection,
} from "@workspace/api-client-react";
import AgentPermissionsEditor, { draftFrom, scopesOf, crmOf, type PermDraft } from "./AgentPermissionsEditor";
import AgentProposalsQueue from "./AgentProposalsQueue";
import s from "./agentAccess.module.css";

const MAX_ACTIVE_PER_PROFILE = 20;
const EXPIRY_OPTIONS = [7, 30, 90, 365] as const;

function fmtDate(iso: string | null | undefined) {
  if (!iso) return "Nunca";
  return new Date(iso).toLocaleString("es", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function credStatus(c: AgentCredential): "active" | "revoked" | "expired" {
  if (c.revokedAt) return "revoked";
  if (c.expiresAt && new Date(c.expiresAt).getTime() <= Date.now()) return "expired";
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
  const [draft, setDraft] = useState<PermDraft>(() => draftFrom(["card:read"], []));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [days, setDays] = useState<number | null>(30);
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

  const sections: AgentSection[] = data?.sections ?? [];
  const canManageCrm = !!data?.canManageCrm;

  const onCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(""); setNotice("");
    if (!target) { setFormErr("Elige el perfil de empleado."); return; }
    if (!label.trim()) { setFormErr("Ponle un nombre a la clave."); return; }
    if (draft.supreme && !draft.supremeAck) { setFormErr("Confirma explícitamente el acceso de Administrador supremo."); return; }
    if (draft.write && !draft.ack && !(draft.supreme && draft.supremeAck)) { setFormErr("Confirma que entiendes que los cambios se publican directamente."); return; }
    if (capReached) { setFormErr(`Este perfil ya tiene ${MAX_ACTIVE_PER_PROFILE} claves activas. Revoca alguna primero.`); return; }
    clearSecret();
    create.mutate(
      { data: { targetUserId: target, label: label.trim(), scopes: scopesOf(draft), expiresInDays: days, acknowledgeDirectEdits: draft.write ? draft.ack || (draft.supreme && draft.supremeAck) : false, ...(canManageCrm ? { crmPermissions: crmOf(draft, sections), supremeAdmin: draft.supreme, acknowledgeSupremeAdmin: draft.supremeAck } : {}) } },
      {
        onSuccess: res => {
          setToken(res.token);
          setTokenLabel(res.credential.label);
          createResetRef.current(); // drop token from MutationCache
          setLabel(""); setDraft(d => ({ ...d, ack: false, supremeAck: false }));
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

CRM (solo si el propietario habilito secciones en esta clave):
GET   ${base}/crm/records?resource=leads&id=ID_DEL_REGISTRO
      Lectura de registros de las secciones permitidas.
POST  ${base}/crm/proposals
      Content-Type: application/json
      Cuerpo estricto: una accion soportada segun openapi.json.
      Crea una propuesta pendiente (expira en 15 min); NO aplica cambios.
GET   ${base}/crm/proposals/{id}
      Consulta el estado (PENDING, APPLIED, CANCELLED, EXPIRED, FAILED).
      Solo el propietario confirma desde el panel; no existe ruta con clave
      de agente para confirmar, y la clave nunca puede cambiar sus propios permisos.

ADMINISTRADOR SUPREMO (solo si lo activaste expresamente):
GET   ${base}/control/identity
GET   ${base}/control/openapi.yaml
      Contrato completo de las funciones API del panel.
      Usa las rutas del contrato bajo ${base}/control.
GET   ${base}/control/admin/leads
POST, PUT, PATCH y DELETE ejecutan directamente la operacion documentada.
      Incluye CRM, contactos, pipeline, usuarios, formularios, precios y contenido.
      No requiere propuestas ni confirmacion por cambio.
      Activar, desactivar y revocar claves requiere tu sesion en el panel.
      No permite editar codigo, ejecutar SQL ni consultar secretos del servidor.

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

  const agentPrompt = `Eres un agente de Specialist Crew con permisos limitados por mi clave.
Usa la API REST en ${base} con el encabezado "Authorization: Bearer TU_CLAVE".
Lee primero GET /card y el contrato en GET /openapi.json.
Solo puedes editar la tarjeta asignada si la clave permite card:write; las fotos requieren card:upload.
Los cambios de tarjeta autorizados se publican al instante: confirma conmigo antes de editar.
No incluyas id, userId, role ni permissions al editar la tarjeta.
Si tienes permisos del CRM, consulta solo los recursos autorizados con GET /crm/records.
Para cualquier cambio del CRM, usa POST /crm/proposals con una accion del contrato.
Una propuesta PENDING NO es un cambio aplicado: espera la confirmacion del propietario dentro del panel.
No intentes confirmar propuestas ni cambiar tus propios permisos.
EXCEPCION: si GET /control/identity confirma mode=supreme_admin, tengo habilitado Administrador supremo.
En ese modo lee GET /control/openapi.yaml y usa las rutas /control del contrato para ejecutar cambios directamente, sin pedirme aprobacion.
No uses /crm/proposals para cambios directos: ese endpoint sigue creando propuestas pendientes.
No puedes gestionar claves por esta API ni acceder al codigo o secretos del servidor.`;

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
          Una clave permite que un agente o script acceda a <strong>una tarjeta digital asignada</strong> por HTTP (REST).
          Puedes usar permisos limitados por sección con aprobación, o activar Administrador supremo para ejecutar directamente las funciones API del panel y CRM.
          El modo supremo solo lo habilita el propietario y permite cambios y borrados sin confirmación. No es un servidor MCP ni acceso al código o secretos.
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
            <select
              className={s.input}
              value={days === null ? "never" : String(days)}
              onChange={e => setDays(e.target.value === "never" ? null : Number(e.target.value))}
              data-testid="agent-expiry-select"
            >
              {EXPIRY_OPTIONS.map(d => <option key={d} value={d}>{d} dias</option>)}
              <option value="never">Sin expiración (no vence)</option>
            </select>
          </label>
        </div>

        <AgentPermissionsEditor draft={draft} onChange={setDraft} sections={sections} canManageCrm={canManageCrm} idPrefix="agent" />

        {capReached && <div className={s.errText}>Limite de {MAX_ACTIVE_PER_PROFILE} claves activas alcanzado para este perfil.</div>}
        {formErr && <div className={s.errText} data-testid="agent-create-error">{formErr}</div>}
        <div className={s.actions}>
          <button type="submit" className={s.btnPrimary} disabled={create.isPending || capReached || (draft.supreme ? !draft.supremeAck : draft.write && !draft.ack)} data-testid="agent-create-submit">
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
                      <span>{c.supremeAdmin ? "ADMINISTRADOR SUPREMO · cambios directos sin aprobación" : c.scopes.map(sc => SCOPE_LABEL[sc] ?? sc).join(", ")}</span>
                      {(c.crmPermissions ?? []).length > 0 && (
                        <span>CRM: {(c.crmPermissions ?? []).map(cp => `${sections.find(x => x.section === cp.section)?.label ?? cp.section} (${cp.propose ? "leer + proponer" : "leer"})`).join(", ")}</span>
                      )}
                    </div>
                    <div className={s.meta}>
                      <span>Creada {fmtDate(c.createdAt)} por {c.creatorName}</span>
                      <span>{st === "revoked" ? `Revocada ${fmtDate(c.revokedAt)}` : c.expiresAt ? `Expira ${fmtDate(c.expiresAt)}` : "Sin expiración"}</span>
                      <span>Ultimo uso: {fmtDate(c.lastUsedAt)}</span>
                    </div>
                  </div>
                  {st === "active" && editingId !== c.id && (!c.supremeAdmin || canManageCrm) && (
                    <button type="button" className={s.btnGhost} onClick={() => setEditingId(c.id)} data-testid={`agent-edit-${c.id}`}>Editar permisos</button>
                  )}
                  {st === "active" && editingId === c.id && (
                    <CredentialPermEdit cred={c} sections={sections} canManageCrm={canManageCrm}
                      onDone={msg => { setEditingId(null); if (msg) setNotice(msg); }} />
                  )}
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

      {canManageCrm && <AgentProposalsQueue userId={userId} />}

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

function CredentialPermEdit({
  cred, sections, canManageCrm, onDone,
}: {
  cred: AgentCredential;
  sections: AgentSection[];
  canManageCrm: boolean;
  onDone: (msg?: string) => void;
}) {
  const qc = useQueryClient();
  // Initialized once from the credential; polling never overwrites the unsaved draft.
  const [draft, setDraft] = useState<PermDraft>(() => draftFrom(cred.scopes, cred.crmPermissions, cred.supremeAdmin));
  const [err, setErr] = useState("");
  const update = useUpdateAgentPermissions({ mutation: { gcTime: 0 } });

  const save = () => {
    setErr("");
    if (draft.supreme && !draft.supremeAck) { setErr("Confirma explícitamente el acceso de Administrador supremo."); return; }
    if (draft.write && !draft.ack && !(draft.supreme && draft.supremeAck)) { setErr("Confirma que entiendes que los cambios se publican directamente."); return; }
    const crmPermissions = canManageCrm ? crmOf(draft, sections) : (cred.crmPermissions ?? []);
    update.mutate(
      { id: cred.id, data: { scopes: scopesOf(draft), crmPermissions, acknowledgeDirectEdits: draft.write ? draft.ack || (draft.supreme && draft.supremeAck) : false, ...(canManageCrm ? { supremeAdmin: draft.supreme, acknowledgeSupremeAdmin: draft.supremeAck } : {}) } },
      {
        onSuccess: c => {
          qc.invalidateQueries({ queryKey: getGetAgentAccessQueryKey() });
          onDone(`Permisos de "${c.label}" actualizados. La misma clave sigue funcionando; los cambios aplican de inmediato.`);
        },
        onError: e => {
          const st = (e as { status?: number } | null)?.status;
          setErr(st === 403 ? "No tienes permiso para otorgar esos accesos a este perfil." : errMsg(e, "No se pudieron guardar los permisos."));
        },
      },
    );
  };

  return (
    <div className={s.editPanel} data-testid={`agent-edit-panel-${cred.id}`}>
      <p className={s.hint}>Editar permisos no cambia la clave: el agente sigue usando la misma, sin volver a copiarla.</p>
      <AgentPermissionsEditor draft={draft} onChange={setDraft} sections={sections} canManageCrm={canManageCrm} idPrefix={`agent-edit-${cred.id}`} />
      {err && <div className={s.errText} data-testid={`agent-edit-error-${cred.id}`}>{err}</div>}
      <div className={s.actions}>
        <button type="button" className={s.btnPrimary} disabled={update.isPending || (draft.supreme ? !draft.supremeAck : draft.write && !draft.ack)} onClick={save} data-testid={`agent-edit-save-${cred.id}`}>
          {update.isPending ? "Guardando..." : "Guardar permisos"}
        </button>
        <button type="button" className={s.btnGhost} disabled={update.isPending} onClick={() => onDone()} data-testid={`agent-edit-cancel-${cred.id}`}>Cancelar</button>
      </div>
    </div>
  );
}
