import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetAgencyAssistant,
  useListAssistantConversations,
  useCreateAssistantConversation,
  useGetAssistantConversation,
  useArchiveAssistantConversation,
  useSendAssistantMessage,
  useConfirmAssistantAction,
  useCancelAssistantAction,
  type AgencyAssistantInfo,
  type AssistantAction,
  type AssistantConversation,
  type AssistantMessage,
} from "@workspace/api-client-react";
import { Archive, Bot, ChevronDown, ChevronUp, Loader2, MessageSquarePlus, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, RefreshCw, Send } from "lucide-react";
import { ResizeHandle, useElementWidth, usePaneWidth } from "../admin-layout/ResizeHandle";
import s from "./assistant.module.css";
import AssistantSidePanel from "./AssistantSidePanel";
import { ActionCard, MessageBubble, errText, fmtWhen } from "./parts";
import { useAssistantKeys } from "./queryKeys";
import { GuideCatalog, OpportunityContext } from "./OpportunityContext";

type Props = { onDirtyChange: (dirty: boolean) => void; onOpenView: (view: string) => void };

const newRequestId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() :
    "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = Math.floor(Math.random() * 16);
      return (c === "x" ? r : (r & 3) | 8).toString(16);
    });

const LIST_W = { def: 240, min: 180, max: 380 };
const SIDE_W = { def: 320, min: 240, max: 480 };
const CHAT_MIN = 380;
/** wide: 3 resizable columns; medium: list + chat, panel below; narrow: everything stacked. */
type Layout = "wide" | "medium" | "narrow";

const SUGGESTIONS = [
  "¿Qué leads nuevos llegaron esta semana?",
  "Resume los cambios de precios en las guías de llamada",
  "¿Qué seguimientos tengo pendientes?",
];

function bootErr(e: unknown) {
  const t = errText(e);
  return /<\/?[a-z!][^>]*>/i.test(t) || t.length > 200 ? "El servidor respondió de forma inesperada." : t;
}

export default function AgencyAssistant({ onDirtyChange, onOpenView }: Props) {
  const { getGetAgencyAssistantQueryKey } = useAssistantKeys();
  const infoQ = useGetAgencyAssistant({ query: { queryKey: getGetAgencyAssistantQueryKey(), refetchOnMount: "always" } });

  if (infoQ.isLoading) {
    return <div className={s.shell}><div className={`${s.col} ${s.left} ${s.pad}`}>{[0, 1, 2].map(i => <div key={i} className={s.skeleton} />)}</div><div className={s.empty}><Loader2 className={s.spin} /> Verificando tu identidad…</div></div>;
  }
  if (infoQ.isError || !infoQ.data) {
    return (
      <div className={`${s.alert} ${s.alertError}`}>
        {(infoQ.error as { status?: number } | null)?.status === 404
          ? "El servicio del asistente no está disponible: la versión del servidor parece no estar actualizada. Intenta de nuevo en unos minutos."
          : <>No se pudo cargar el asistente. {infoQ.error ? bootErr(infoQ.error) : ""}</>}
        <button className={`${s.btn} ${s.ghost} ${s.sm}`} style={{ marginLeft: "auto" }} onClick={() => void infoQ.refetch()}>Reintentar</button>
      </div>
    );
  }
  // Keyed by the server-confirmed user id: switching accounts resets all local state.
  return <AssistantForUser key={infoQ.data.user.id} info={infoQ.data} onDirtyChange={onDirtyChange} onOpenView={onOpenView} />;
}

function AssistantForUser({ info, onDirtyChange, onOpenView }: Props & { info: AgencyAssistantInfo }) {
  const qc = useQueryClient();
  const { getListAssistantConversationsQueryKey, getGetAssistantConversationQueryKey, getGetAssistantNotificationsQueryKey } = useAssistantKeys();
  const listQ = useListAssistantConversations({ query: { queryKey: getListAssistantConversationsQueryKey(), refetchOnMount: "always" } });
  const createM = useCreateAssistantConversation();
  const archiveM = useArchiveAssistantConversation();
  const sendM = useSendAssistantMessage();
  const confirmM = useConfirmAssistantAction();
  const cancelM = useCancelAssistantAction();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [pendingReq, setPendingReq] = useState<Record<string, { text: string; requestId: string }>>({});
  const [sendErr, setSendErr] = useState<Record<string, string>>({});
  const [actionBusy, setActionBusy] = useState<{ id: string; kind: "confirm" | "cancel" } | null>(null);
  const [actionErr, setActionErr] = useState("");
  const [listErr, setListErr] = useState("");
  const [prefsDirty, setPrefsDirty] = useState(false);
  const [ctxDirty, setCtxDirty] = useState(false);
  const [ctxBusy, setCtxBusy] = useState(false);
  const canLeads = info.capabilities.some(c => c.key === "leads");
  const canContacts = info.capabilities.some(c => c.key === "contacts");
  const canGuides = info.capabilities.some(c => c.key === "guides");
  const [elapsed, setElapsed] = useState(0);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const conversations = useMemo(
    () => (listQ.data ?? []).filter(c => !c.archived).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [listQ.data],
  );

  const threadQ = useGetAssistantConversation(selectedId ?? "", {
    query: { queryKey: getGetAssistantConversationQueryKey(selectedId ?? ""), enabled: !!selectedId },
  });

  const busy = sendM.isPending || ctxBusy;
  const mutating = busy || createM.isPending || archiveM.isPending || confirmM.isPending || cancelM.isPending;
  const chatDirty = Object.values(drafts).some(t => t.trim().length > 0);
  const dirty = chatDirty || prefsDirty || ctxDirty || busy;

  const dirtyCb = useRef(onDirtyChange);
  dirtyCb.current = onDirtyChange;
  useEffect(() => { dirtyCb.current(dirty); }, [dirty]);
  useEffect(() => () => { dirtyCb.current(false); }, []);
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  useEffect(() => {
    if (!busy) { setElapsed(0); return; }
    const t0 = Date.now();
    const iv = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(iv);
  }, [busy]);

  // Drop a selection that no longer exists (archived elsewhere).
  useEffect(() => {
    if (selectedId && listQ.data && !conversations.some(c => c.id === selectedId)) setSelectedId(null);
  }, [selectedId, listQ.data, conversations]);

  const thread = threadQ.data;
  const timeline = useMemo(() => {
    if (!thread) return [] as ({ t: "m"; m: AssistantMessage; at: string } | { t: "a"; a: AssistantAction; at: string })[];
    return [
      ...thread.messages.map(m => ({ t: "m" as const, m, at: m.createdAt })),
      ...thread.actions.map(a => ({ t: "a" as const, a, at: a.createdAt })),
    ].sort((x, y) => x.at.localeCompare(y.at));
  }, [thread]);

  const scrollEnd = () => setTimeout(() => feedEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 40);
  useEffect(() => { if (thread) scrollEnd(); }, [thread?.conversation.id, timeline.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = (id: string) => {
    if (busy || id === selectedId) return;
    if (ctxDirty && !window.confirm("Tienes una nota de llamada sin guardar en esta conversación. ¿Descartarla?")) return;
    setSelectedId(id); setActionErr("");
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const create = () => {
    setListErr("");
    createM.mutate(undefined, {
      onSuccess: c => {
        qc.setQueryData<AssistantConversation[]>(getListAssistantConversationsQueryKey(), old => [c, ...(old ?? []).filter(x => x.id !== c.id)]);
        setSelectedId(c.id);
        void qc.invalidateQueries({ queryKey: getListAssistantConversationsQueryKey() });
        setTimeout(() => inputRef.current?.focus(), 60);
      },
      onError: e => setListErr(`No se pudo crear la conversación: ${errText(e)}`),
    });
  };

  const archive = () => {
    if (!selectedId) return;
    const hasDraft = (drafts[selectedId] ?? "").trim();
    if (!window.confirm(`¿Archivar esta conversación?${hasDraft ? " También se descartará el texto sin enviar." : ""}`)) return;
    const id = selectedId;
    archiveM.mutate({ id }, {
      onSuccess: () => {
        setDrafts(d => { const n = { ...d }; delete n[id]; return n; });
        setPendingReq(p => { const n = { ...p }; delete n[id]; return n; });
        setSelectedId(null);
        void qc.invalidateQueries({ queryKey: getListAssistantConversationsQueryKey() });
      },
      onError: e => setListErr(`No se pudo archivar: ${errText(e)}`),
    });
  };

  const send = (preset?: string) => {
    if (!selectedId || busy) return;
    const id = selectedId;
    const text = (preset ?? drafts[id] ?? "").trim();
    if (!text) return;
    // Reuse the requestId on retry of the same text so the backend can deduplicate.
    const prev = pendingReq[id];
    const requestId = prev && prev.text === text ? prev.requestId : newRequestId();
    setPendingReq(p => ({ ...p, [id]: { text, requestId } }));
    if (preset) setDrafts(d => ({ ...d, [id]: preset }));
    setSendErr(e => ({ ...e, [id]: "" }));
    scrollEnd();
    sendM.mutate({ id, data: { text, requestId } }, {
      onSuccess: t => {
        qc.setQueryData(getGetAssistantConversationQueryKey(id), t);
        void qc.invalidateQueries({ queryKey: getListAssistantConversationsQueryKey() });
        setDrafts(d => ({ ...d, [id]: "" }));
        setPendingReq(p => { const n = { ...p }; delete n[id]; return n; });
        scrollEnd();
      },
      onError: e => setSendErr(x => ({ ...x, [id]: errText(e) })),
    });
  };

  const runAction = (a: AssistantAction, kind: "confirm" | "cancel") => {
    if (!selectedId) return;
    const convId = selectedId;
    setActionErr(""); setActionBusy({ id: a.id, kind });
    const opts = {
      onSuccess: () => {
        void qc.invalidateQueries({ queryKey: getGetAssistantConversationQueryKey(convId) });
        void qc.invalidateQueries({ queryKey: getGetAssistantNotificationsQueryKey() });
      },
      onError: (e: unknown) => {
        setActionErr(`${kind === "confirm" ? "No se aplicó" : "No se canceló"}: ${errText(e)}`);
        void qc.invalidateQueries({ queryKey: getGetAssistantConversationQueryKey(convId) });
      },
      onSettled: () => setActionBusy(null),
    };
    if (kind === "confirm") confirmM.mutate({ id: a.id }, opts);
    else cancelM.mutate({ id: a.id }, opts);
  };

  // ── Adaptive layout driven by the actual container width (not the viewport) ──
  const { ref: shellRef, width: shellW } = useElementWidth<HTMLDivElement>();
  const listPref = usePaneWidth(`sc_assistant_list_width:${info.user.id}`, LIST_W.def, LIST_W.min, LIST_W.max);
  const sidePref = usePaneWidth(`sc_assistant_side_width:${info.user.id}`, SIDE_W.def, SIDE_W.min, SIDE_W.max);
  const [listOpen, setListOpen] = useState(true);
  const [sideOpenPref, setSideOpenPref] = useState<boolean | null>(null);
  const W = shellW || 1200;
  const layout: Layout = W >= LIST_W.min + CHAT_MIN + SIDE_W.min ? "wide" : W >= LIST_W.min + CHAT_MIN - 40 ? "medium" : "narrow";
  const sideOpen = sideOpenPref ?? layout === "wide";
  const showList = layout === "narrow" ? true : listOpen;
  let sideW = 0, listW = 0, sideMax = SIDE_W.min, listMax = LIST_W.min;
  if (layout === "wide") {
    const listBase = showList ? Math.min(listPref.width, Math.max(LIST_W.min, W - CHAT_MIN - SIDE_W.min)) : 0;
    sideMax = Math.max(SIDE_W.min, Math.min(SIDE_W.max, W - CHAT_MIN - (showList ? LIST_W.min : 0)));
    sideW = sideOpen ? Math.min(sidePref.width, sideMax, Math.max(SIDE_W.min, W - CHAT_MIN - listBase)) : 0;
    listMax = Math.max(LIST_W.min, Math.min(LIST_W.max, W - CHAT_MIN - sideW));
    listW = showList ? Math.min(listPref.width, listMax) : 0;
  } else if (layout === "medium" && showList) {
    listMax = Math.max(LIST_W.min, Math.min(LIST_W.max, W - CHAT_MIN));
    listW = Math.min(listPref.width, listMax);
  }
  const gridCols = layout === "narrow" ? "minmax(0, 1fr)"
    : layout === "medium" ? (showList ? `${listW}px minmax(0, 1fr)` : "minmax(0, 1fr)")
    : [showList ? `${listW}px` : "", "minmax(0, 1fr)", sideOpen ? `${sideW}px` : ""].filter(Boolean).join(" ");
  const pickConv = (id: string) => { select(id); if (layout === "narrow") setListOpen(false); };
  const narrowListCollapsed = layout === "narrow" && !listOpen;

  const draft = selectedId ? drafts[selectedId] ?? "" : "";
  const err = selectedId ? sendErr[selectedId] : "";

  return (
    <div ref={shellRef} className={s.shell} data-layout={layout} style={{ gridTemplateColumns: gridCols }} data-testid="assistant-view">
      {showList && (
      <div className={`${s.col} ${s.left}`} id="assistant-conversation-list">
        <div className={s.pad} style={{ paddingBottom: 8 }}>
          <div className={s.leftHead}>
            {layout === "narrow" ? (
              <button className={s.listToggle} aria-expanded={listOpen} aria-controls="assistant-conv-items" onClick={() => setListOpen(o => !o)} data-testid="button-toggle-conversation-list">
                <span className={s.eyebrow}>Conversaciones ({conversations.length})</span>
                {listOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            ) : <div className={s.eyebrow} style={{ flex: 1, minWidth: 0 }}>Asistente de la agencia</div>}
            {layout !== "narrow" && (
              <button className={`${s.btn} ${s.ghost} ${s.sm} ${s.iconBtn}`} onClick={() => setListOpen(false)} aria-label="Ocultar conversaciones" title="Ocultar conversaciones" data-testid="button-hide-conversation-list">
                <PanelLeftClose size={14} />
              </button>
            )}
          </div>
          <button className={`${s.btn} ${s.primary}`} style={{ width: "100%", marginTop: 8 }} disabled={mutating} onClick={create} data-testid="button-new-conversation">
            {createM.isPending ? <Loader2 size={14} className={s.spin} /> : <MessageSquarePlus size={14} />} Nueva conversación
          </button>
          {listErr && <div className={`${s.alert} ${s.alertError}`} style={{ marginTop: 8 }}>{listErr}</div>}
        </div>
        <div className={s.scroll} id="assistant-conv-items" hidden={narrowListCollapsed} style={{ padding: "0 10px 10px" }}>
          {listQ.isLoading && [0, 1, 2].map(i => <div key={i} className={s.skeleton} />)}
          {listQ.isError && (
            <div className={`${s.alert} ${s.alertError}`}>
              No se cargaron tus conversaciones.
              <button className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => void listQ.refetch()}>Reintentar</button>
            </div>
          )}
          {listQ.data && conversations.length === 0 && <div className={s.muted} style={{ padding: 6 }}>Aún no tienes conversaciones. Son privadas: solo tú las ves.</div>}
          {conversations.map(c => (
            <button key={c.id} className={`${s.conv} ${c.id === selectedId ? s.convActive : ""}`} disabled={busy && c.id !== selectedId} onClick={() => pickConv(c.id)} data-testid={`button-conversation-${c.id}`}>
              <span className={s.convTitle}>{c.title || "Conversación sin título"}</span>
              <span className={s.convMeta}>{fmtWhen(c.updatedAt)}{(drafts[c.id] ?? "").trim() && <><span className={s.draftDot} /> Borrador</>}</span>
            </button>
          ))}
        </div>
      </div>
      )}

      <div className={`${s.col} ${s.chatCol}`}>
        {(!showList || !sideOpen) && (
          <div className={s.paneBar}>
            {!showList && (
              <button className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => setListOpen(true)} aria-label="Mostrar conversaciones" title="Mostrar conversaciones" data-testid="button-show-conversation-list">
                <PanelLeftOpen size={14} /> <span className={s.hideNarrow}>Conversaciones</span>
              </button>
            )}
            <span style={{ flex: 1 }} />
            {!sideOpen && (
              <button className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => setSideOpenPref(true)} aria-label="Mostrar panel de acceso y avisos" title="Mostrar panel de acceso y avisos" data-testid="button-show-side-panel">
                <PanelRightOpen size={14} /> <span className={s.hideNarrow}>Acceso y avisos</span>
              </button>
            )}
          </div>
        )}
        {!selectedId ? (
          <div className={s.empty}>
            <div className={s.emptyMark}><Bot size={24} /></div>
            <div className={s.h}>Hola, {info.user.name || info.user.email}</div>
            <div style={{ maxWidth: 420 }}>Pregunta sobre el sitio y el CRM dentro de tus permisos. Los cambios siempre se proponen y esperan tu confirmación.</div>
            <button className={`${s.btn} ${s.dark}`} disabled={mutating} onClick={create}><MessageSquarePlus size={14} /> Empezar conversación</button>
          </div>
        ) : (
          <>
            <div className={s.chatHead}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className={s.h} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{thread?.conversation.title || "Conversación"}</div>
                <div className={s.muted}>Privada · {info.user.email}</div>
              </div>
              <button className={`${s.btn} ${s.ghost} ${s.sm}`} disabled={busy || threadQ.isFetching} onClick={() => void threadQ.refetch()} title="Recargar conversación" aria-label="Recargar conversación">
                <RefreshCw size={13} className={threadQ.isFetching ? s.spin : undefined} />
              </button>
              <button className={`${s.btn} ${s.danger} ${s.sm}`} disabled={mutating} onClick={archive} aria-label="Archivar conversación" title="Archivar conversación" data-testid="button-archive-conversation"><Archive size={13} /> <span className={s.hideNarrow}>Archivar</span></button>
            </div>

            {(canLeads || canContacts) && <OpportunityContext key={selectedId} conversationId={selectedId} thread={thread} locked={sendM.isPending || mutating}
              canLeads={canLeads} canContacts={canContacts}
              onDirty={setCtxDirty} onBusy={setCtxBusy} />}

            <div className={s.feed}>
              {threadQ.isLoading && [0, 1].map(i => <div key={i} className={s.skeleton} style={{ height: 70 }} />)}
              {threadQ.isError && (
                <div className={`${s.alert} ${s.alertError}`}>
                  No se cargó la conversación. {errText(threadQ.error)}
                  <button className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => void threadQ.refetch()}>Reintentar</button>
                </div>
              )}
              {thread && timeline.length === 0 && !busy && (
                <div className={s.empty}>
                  <div className={s.muted}>Prueba con:</div>
                  <div className={s.suggest}>
                    {SUGGESTIONS.map(q => <button key={q} className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => { setDrafts(d => ({ ...d, [selectedId]: q })); inputRef.current?.focus(); }}>{q}</button>)}
                  </div>
                </div>
              )}
              {timeline.map(item => item.t === "m"
                ? <MessageBubble key={`m-${item.m.id}`} m={item.m} onOpenView={onOpenView} />
                : <ActionCard key={`a-${item.a.id}`} a={item.a} locked={mutating}
                    busy={actionBusy?.id === item.a.id ? actionBusy.kind : null}
                    onConfirm={() => runAction(item.a, "confirm")} onCancel={() => runAction(item.a, "cancel")} />)}
              {busy && (
                <>
                  <div className={`${s.msg} ${s.msgUser}`} style={{ opacity: 0.7 }}><p>{pendingReq[selectedId]?.text}</p><div className={s.msgTime}>Enviando…</div></div>
                  <div className={s.busy} role="status" data-testid="status-assistant-busy">
                    <span className={s.bars}><i /><i /><i /></span>
                    Consultando datos y redactando la respuesta · {elapsed} s
                    {elapsed > 20 && <span className={s.muted}>Puede tardar hasta un minuto.</span>}
                  </div>
                </>
              )}
              {actionErr && <div className={`${s.alert} ${s.alertError}`}>{actionErr}</div>}
              <div ref={feedEndRef} />
            </div>

            <div className={s.composer}>
              {err && <div className={`${s.alert} ${s.alertError}`} data-testid="text-send-error">No se obtuvo respuesta: {err}. Tu mensaje sigue aquí; puedes reintentar.</div>}
              {(canLeads || canContacts) && <GuideCatalog disabled={busy} draft={draft}
                onApply={t => { setDrafts(d => ({ ...d, [selectedId]: t })); setTimeout(() => inputRef.current?.focus(), 30); }}
                onManage={canGuides ? () => onOpenView("call_guides") : undefined} />}
              <textarea
                ref={inputRef}
                className={s.textarea}
                value={draft}
                disabled={busy}
                maxLength={8000}
                placeholder="Escribe tu pregunta. Enter envía, Shift+Enter nueva línea."
                onChange={e => setDrafts(d => ({ ...d, [selectedId]: e.target.value }))}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                data-testid="input-assistant-message"
              />
              <div className={s.composerRow}>
                <span className={s.muted}>Confirmar en el chat no aplica cambios: usa los botones de cada propuesta.</span>
                <span style={{ flex: 1 }} />
                <button className={`${s.btn} ${s.primary}`} disabled={busy || !draft.trim()} onClick={() => send()} data-testid="button-send-message">
                  {busy ? <Loader2 size={14} className={s.spin} /> : <Send size={14} />} {busy ? "Esperando…" : err ? "Reintentar" : "Enviar"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Kept mounted while hidden so unsaved preference edits are not lost. */}
      <div className={s.sideSlot} hidden={!sideOpen} data-testid="assistant-side-panel">
        <div className={s.sideBar}>
          <span className={s.eyebrow} style={{ flex: 1, minWidth: 0 }}>Acceso y avisos</span>
          <button className={`${s.btn} ${s.ghost} ${s.sm} ${s.iconBtn}`} onClick={() => setSideOpenPref(false)} aria-label="Ocultar panel de acceso y avisos" title="Ocultar panel de acceso y avisos" data-testid="button-hide-side-panel">
            {layout === "wide" ? <PanelRightClose size={14} /> : <ChevronUp size={14} />}
          </button>
        </div>
        <AssistantSidePanel info={info} onOpenView={onOpenView} onPrefsDirty={setPrefsDirty} />
      </div>

      {layout !== "narrow" && showList && (
        <ResizeHandle className={s.resizer} offset={listW} value={listW} min={LIST_W.min} max={listMax}
          onChange={listPref.setWidth} onReset={listPref.reset} label="Ajustar ancho de la lista de conversaciones" testId="separator-assistant-list" />
      )}
      {layout === "wide" && sideOpen && (
        <ResizeHandle className={s.resizer} offset={W - sideW} value={sideW} min={SIDE_W.min} max={sideMax} direction={-1}
          onChange={sidePref.setWidth} onReset={sidePref.reset} label="Ajustar ancho del panel de acceso" testId="separator-assistant-side" />
      )}
    </div>
  );
}
