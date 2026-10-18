import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAssistantNotifications,
  useReadAssistantNotification,
  useUpdateAssistantPreferences,
  type AgencyAssistantInfo,
  type AssistantPreferenceInput,
  type AssistantPreferenceInputEventsItem,
  type AssistantNotification,
} from "@workspace/api-client-react";
import { Bell, ChevronDown, ChevronRight, Loader2, Save, Settings, UserRound } from "lucide-react";
import s from "./assistant.module.css";
import { classifyUrl, errText, fmtWhen } from "./parts";
import { useAssistantKeys } from "./queryKeys";

type Tab = "me" | "alerts" | "prefs";

const EVENTS: { key: AssistantPreferenceInputEventsItem; label: string; needs: string }[] = [
  { key: "new_lead", label: "Nuevo lead", needs: "leads" },
  { key: "lead_change", label: "Cambios en leads", needs: "leads" },
  { key: "guide_change", label: "Cambios en guías de llamada", needs: "leads" },
  { key: "form_submission", label: "Formularios enviados por clientes", needs: "clients" },
];

const EMAIL_STATUS: Record<AssistantNotification["emailStatus"], string> = {
  DISABLED: "Correo desactivado",
  PENDING: "Correo en cola (no enviado aún)",
  SENT: "Correo enviado",
  FAILED: "Correo falló",
  SKIPPED: "Correo omitido",
};

const DELIVERY: Record<AgencyAssistantInfo["emailDelivery"], string> = {
  development_queue: "Desarrollo: los correos quedan en cola; al publicar se envían.",
  smtp_ready: "Envío de correo configurado.",
  not_configured: "El envío de correo no está configurado: solo verás avisos dentro del CRM.",
};

export default function AssistantSidePanel({ info, onOpenView, onPrefsDirty }: {
  info: AgencyAssistantInfo;
  onOpenView: (view: string) => void;
  onPrefsDirty: (dirty: boolean) => void;
}) {
  const qc = useQueryClient();
  const { getGetAssistantNotificationsQueryKey, getGetAgencyAssistantQueryKey } = useAssistantKeys();
  const [tab, setTab] = useState<Tab>("me");
  const [capsOpen, setCapsOpen] = useState(false);
  const notifQ = useGetAssistantNotifications({ query: { queryKey: getGetAssistantNotificationsQueryKey(), refetchInterval: 30_000 } });
  const readM = useReadAssistantNotification();
  const prefsM = useUpdateAssistantPreferences();

  const [prefs, setPrefs] = useState<AssistantPreferenceInput>(info.preferences);
  const [saved, setSaved] = useState(JSON.stringify(info.preferences));
  const [prefsMsg, setPrefsMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = JSON.stringify(prefs) !== saved;
  const cbRef = useRef(onPrefsDirty);
  cbRef.current = onPrefsDirty;
  useEffect(() => { cbRef.current(dirty); }, [dirty]);
  useEffect(() => () => { cbRef.current(false); }, []);

  const capKeys = new Set(info.capabilities.map(c => c.key));
  const hasCap = (k: string) => capKeys.has(k) || capKeys.has("all") || capKeys.has("owner");

  const toggleEvent = (k: AssistantPreferenceInputEventsItem) =>
    setPrefs(p => ({ ...p, events: p.events.includes(k) ? p.events.filter(e => e !== k) : [...p.events, k] }));

  const savePrefs = () => {
    setPrefsMsg(null);
    prefsM.mutate({ data: prefs }, {
      onSuccess: p => {
        setPrefs(p); setSaved(JSON.stringify(p));
        setPrefsMsg({ ok: true, text: "Preferencias guardadas." });
        qc.setQueryData<AgencyAssistantInfo>(getGetAgencyAssistantQueryKey(), old => (old ? { ...old, preferences: p } : old));
      },
      onError: e => setPrefsMsg({ ok: false, text: `No se guardaron: ${errText(e)}` }),
    });
  };

  const openNotif = (n: AssistantNotification) => {
    const go = () => { const c = classifyUrl(n.url); if (c?.kind === "hash") onOpenView(c.view); };
    if (n.readAt) { go(); return; }
    readM.mutate({ id: n.id }, {
      onSettled: () => { void qc.invalidateQueries({ queryKey: getGetAssistantNotificationsQueryKey() }); },
      onSuccess: go,
    });
  };

  const unread = notifQ.data?.unreadCount ?? 0;

  return (
    <div className={`${s.col} ${s.right}`}>
      <div className={s.tabs}>
        <button className={`${s.tab} ${tab === "me" ? s.tabActive : ""}`} onClick={() => setTab("me")}><UserRound size={13} /> Mi acceso</button>
        <button className={`${s.tab} ${tab === "alerts" ? s.tabActive : ""}`} onClick={() => setTab("alerts")} data-testid="tab-assistant-alerts">
          <Bell size={13} /> Avisos{unread ? ` (${unread})` : ""}
        </button>
        <button className={`${s.tab} ${tab === "prefs" ? s.tabActive : ""}`} onClick={() => setTab("prefs")} data-testid="tab-assistant-prefs">
          <Settings size={13} /> Ajustes{dirty ? " *" : ""}
        </button>
      </div>
      <div className={`${s.scroll} ${s.pad}`}>
        {tab === "me" && (
          <>
            <div className={s.idCard} data-testid="text-assistant-identity">
              <div className={s.eyebrow} style={{ color: "#f8937f" }}>Conectado como</div>
              <div className={s.idName}>{info.user.name || "Administrador"}</div>
              <div className={s.idMail}>{info.user.email}</div>
            </div>
            {!info.aiReady && <div className={`${s.alert} ${s.alertWarn}`}>El proveedor de IA no está listo. Puedes revisar avisos y ajustes; el chat puede fallar.</div>}
            <div className={s.section}>
              <button className={s.sectionTitle} onClick={() => setCapsOpen(o => !o)} data-testid="button-toggle-capabilities">
                {capsOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />} Qué puede consultar ({info.capabilities.length})
              </button>
              {capsOpen && (
                <>
                  <div className={s.capList}>{info.capabilities.map(c => <span key={c.key} className={s.cap}>{c.label}</span>)}</div>
                  <p className={s.muted} style={{ marginTop: 8 }}>
                    Solo datos que tus permisos actuales permiten ver, filtrados en el servidor en cada consulta. Nunca accede a contraseñas, claves, cookies ni secretos.
                  </p>
                </>
              )}
            </div>
            <div className={s.section}>
              <div className={s.sectionTitle} style={{ cursor: "default" }}>Qué puede cambiar (solo con tu confirmación)</div>
              <ul className={s.list}>
                <li>Notas, etapa y valor de un lead</li>
                <li>Notas y campos de un contacto</li>
                <li>Precios de una guía de llamada (solo propietario)</li>
                <li>Marcar tareas como completadas</li>
                <li>Tus propias notificaciones</li>
              </ul>
              <p className={s.muted} style={{ marginTop: 6 }}>El asistente propone; el cambio solo ocurre al pulsar Confirmar. Escribir "sí" en el chat no ejecuta nada.</p>
            </div>
          </>
        )}

        {tab === "alerts" && (
          <>
            <div className={`${s.alert} ${s.alertInfo}`}>{DELIVERY[info.emailDelivery]}</div>
            {notifQ.isLoading && [0, 1, 2].map(i => <div key={i} className={s.skeleton} />)}
            {notifQ.isError && (
              <div className={`${s.alert} ${s.alertError}`}>
                No se cargaron los avisos. {errText(notifQ.error)}
                <button className={`${s.btn} ${s.ghost} ${s.sm}`} style={{ marginLeft: "auto" }} onClick={() => void notifQ.refetch()}>Reintentar</button>
              </div>
            )}
            {notifQ.data && notifQ.data.notifications.length === 0 && <div className={s.muted}>Sin avisos por ahora.</div>}
            {notifQ.data?.notifications.map(n => (
              <div key={n.id} className={`${s.notif} ${n.readAt ? "" : s.notifUnread}`} data-testid={`card-notification-${n.id}`}>
                <div className={s.notifTitle}>{n.title}</div>
                {n.body && <div className={s.notifBody}>{n.body}</div>}
                <div className={s.notifFoot}>
                  <span className={s.muted}>{fmtWhen(n.createdAt)}</span>
                  <span className={s.chip}>{EMAIL_STATUS[n.emailStatus]}</span>
                  <span style={{ flex: 1 }} />
                  {classifyUrl(n.url)?.kind === "hash" && (
                    <button className={`${s.btn} ${s.ghost} ${s.sm}`} disabled={readM.isPending} onClick={() => openNotif(n)}>Abrir</button>
                  )}
                  {!n.readAt && (
                    <button className={`${s.btn} ${s.ghost} ${s.sm}`} disabled={readM.isPending}
                      onClick={() => readM.mutate({ id: n.id }, { onSettled: () => void qc.invalidateQueries({ queryKey: getGetAssistantNotificationsQueryKey() }) })}
                      data-testid={`button-read-${n.id}`}>
                      Marcar leído
                    </button>
                  )}
                </div>
              </div>
            ))}
            {readM.isError && <div className={`${s.alert} ${s.alertError}`}>No se pudo marcar: {errText(readM.error)}</div>}
          </>
        )}

        {tab === "prefs" && (
          <>
            <div className={s.section}>
              <div className={s.sectionTitle} style={{ cursor: "default" }}>Canales</div>
              <label className={s.toggle}>
                <input type="checkbox" checked={prefs.inApp} onChange={e => setPrefs(p => ({ ...p, inApp: e.target.checked }))} data-testid="checkbox-pref-inapp" />
                <span>Avisos dentro del CRM</span>
              </label>
              <label className={s.toggle}>
                <input type="checkbox" checked={prefs.email} onChange={e => setPrefs(p => ({ ...p, email: e.target.checked }))} data-testid="checkbox-pref-email" />
                <span>Correo a <strong>{info.user.email}</strong><br /><span className={s.muted}>{DELIVERY[info.emailDelivery]}</span></span>
              </label>
            </div>
            <div className={s.section}>
              <div className={s.sectionTitle} style={{ cursor: "default" }}>Eventos</div>
              {EVENTS.map(ev => {
                const allowed = hasCap(ev.needs);
                return (
                  <label key={ev.key} className={`${s.toggle} ${allowed ? "" : s.toggleOff}`}>
                    <input type="checkbox" checked={prefs.events.includes(ev.key)} disabled={!allowed} onChange={() => toggleEvent(ev.key)} data-testid={`checkbox-event-${ev.key}`} />
                    <span>{ev.label}{!allowed && <><br /><span className={s.muted}>Requiere permiso que no tienes.</span></>}</span>
                  </label>
                );
              })}
            </div>
            {prefsMsg && <div className={`${s.alert} ${prefsMsg.ok ? s.alertInfo : s.alertError}`}>{prefsMsg.text}</div>}
            <div style={{ display: "flex", gap: 8 }}>
              <button className={`${s.btn} ${s.primary}`} disabled={!dirty || prefsM.isPending} onClick={savePrefs} data-testid="button-save-prefs">
                {prefsM.isPending ? <Loader2 size={14} className={s.spin} /> : <Save size={14} />} {prefsM.isPending ? "Guardando…" : "Guardar ajustes"}
              </button>
              {dirty && <button className={`${s.btn} ${s.ghost}`} disabled={prefsM.isPending} onClick={() => setPrefs(JSON.parse(saved))}>Descartar</button>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
