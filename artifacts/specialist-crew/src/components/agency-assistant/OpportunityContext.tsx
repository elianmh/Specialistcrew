import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useAnchorAssistantOpportunity,
  useListAssistantGuides,
  useSaveAssistantCallNote,
  useSearchCallTargets,
  getListLeadCallsQueryKey,
  getListContactCallsQueryKey,
  type AssistantThread,
} from "@workspace/api-client-react";
import { BookOpen, FileText, Link2, Loader2, Save, Unlink, X } from "lucide-react";
import s from "./assistant.module.css";
import { errText, fmtWhen } from "./parts";
import { useAssistantKeys } from "./queryKeys";

const uuid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() :
    "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = Math.floor(Math.random() * 16);
      return (c === "x" ? r : (r & 3) | 8).toString(16);
    });

type Kind = "lead" | "contact";
const KIND_LABEL: Record<Kind, string> = { lead: "Oportunidad", contact: "Contacto" };
const KIND_DEST: Record<Kind, string> = { lead: "el lead", contact: "el contacto" };

type CtxProps = {
  conversationId: string;
  thread: AssistantThread | undefined;
  locked: boolean;
  canLeads: boolean;
  canContacts: boolean;
  onDirty: (dirty: boolean) => void;
  onBusy: (busy: boolean) => void;
};

type Bound = { kind: Kind; id: string; name: string; sub: string } | null;

/** Anchors a private conversation to one CRM opportunity OR contact and saves a reviewed call note. Mount keyed by conversation id. */
export function OpportunityContext({ conversationId, thread, locked, canLeads, canContacts, onDirty, onBusy }: CtxProps) {
  const qc = useQueryClient();
  const keys = useAssistantKeys();
  const anchorM = useAnchorAssistantOpportunity();
  const saveM = useSaveAssistantCallNote();

  const [picking, setPicking] = useState(false);
  const [kind, setKind] = useState<Kind>(canLeads ? "lead" : "contact");
  const [q, setQ] = useState("");
  const [debQ, setDebQ] = useState("");
  const [ctxErr, setCtxErr] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [noteErr, setNoteErr] = useState("");
  const [notice, setNotice] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const reqRef = useRef<{ text: string; kind: Kind; id: string; requestId: string } | null>(null);

  useEffect(() => { const t = setTimeout(() => setDebQ(q.trim()), 300); return () => clearTimeout(t); }, [q]);

  const kindAllowed = (kind === "lead" && canLeads) || (kind === "contact" && canContacts);
  const searchQ = useSearchCallTargets({ kind, q: debQ || undefined }, {
    query: { queryKey: keys.getSearchCallTargetsQueryKey(conversationId, kind, debQ), enabled: picking && kindAllowed, staleTime: 15_000 },
  });

  const opp = thread?.opportunity ?? null;
  const contact = thread?.contact ?? null;
  const bound: Bound = opp
    ? { kind: "lead", id: opp.id, name: opp.name, sub: [opp.company, opp.opportunityName].filter(Boolean).join(" · ") || "Lead del CRM" }
    : contact
      ? { kind: "contact", id: contact.id, name: contact.name, sub: [contact.company, contact.email].filter(Boolean).join(" · ") || "Contacto del CRM" }
      : null;
  const notes = [...(thread?.callNotes ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const busy = anchorM.isPending || saveM.isPending;
  const dirty = note !== null && note.trim().length > 0;
  const disabled = locked || busy || !thread;

  const dirtyRef = useRef(onDirty); dirtyRef.current = onDirty;
  const busyRef = useRef(onBusy); busyRef.current = onBusy;
  useEffect(() => { dirtyRef.current(dirty); }, [dirty]);
  useEffect(() => { busyRef.current(busy); }, [busy]);
  useEffect(() => () => { dirtyRef.current(false); busyRef.current(false); }, []);

  const threadKey = keys.getGetAssistantConversationQueryKey(conversationId);

  const anchor = (target: { kind: Kind; id: string } | null) => {
    if (disabled) return;
    if (dirty && !window.confirm("Tienes una nota de llamada sin guardar. Cambiar el destino la descartará. ¿Continuar?")) return;
    setCtxErr(""); setNotice("");
    const data = target
      ? (target.kind === "lead" ? { leadId: target.id, contactId: null } : { leadId: null, contactId: target.id })
      : { leadId: null, contactId: null };
    anchorM.mutate({ id: conversationId, data }, {
      onSuccess: t => {
        qc.setQueryData(threadKey, t);
        setNote(null); setNoteErr(""); reqRef.current = null;
        setPicking(false); setQ("");
      },
      onError: e => { setCtxErr(errText(e)); void qc.invalidateQueries({ queryKey: threadKey }); },
    });
  };

  const prepare = () => {
    const last = [...(thread?.messages ?? [])].reverse().find(m => m.role === "assistant" && !m.error);
    if (dirty && !window.confirm("Ya hay un borrador de nota. ¿Reemplazarlo con la última respuesta del asistente?")) return;
    setNote((last?.body ?? "").slice(0, 8000));
    setNoteErr(""); setNotice("");
  };

  const save = () => {
    if (disabled || !bound || note === null) return;
    const text = note.trim();
    if (!text) return;
    if (!window.confirm(`Esta nota se guardará en ${KIND_DEST[bound.kind]} "${bound.name}" y será visible para el equipo del CRM. El chat privado no se comparte. ¿Guardar?`)) return;
    const target = bound;
    const prev = reqRef.current;
    const requestId = prev && prev.text === text && prev.kind === target.kind && prev.id === target.id ? prev.requestId : uuid();
    reqRef.current = { text, kind: target.kind, id: target.id, requestId };
    setNoteErr("");
    const data = target.kind === "lead"
      ? { leadId: target.id, contactId: null, text, requestId }
      : { leadId: null, contactId: target.id, text, requestId };
    saveM.mutate({ id: conversationId, data }, {
      onSuccess: saved => {
        qc.setQueryData<AssistantThread>(threadKey, old => old ? { ...old, callNotes: [saved, ...old.callNotes.filter(n => n.id !== saved.id)] } : old);
        void qc.invalidateQueries({ queryKey: threadKey });
        if (target.kind === "lead") {
          void qc.invalidateQueries({ queryKey: getListLeadCallsQueryKey(target.id) });
          void qc.invalidateQueries({ predicate: qq => typeof qq.queryKey[0] === "string" && (qq.queryKey[0] as string).startsWith("/api/admin/leads") });
        } else {
          void qc.invalidateQueries({ queryKey: getListContactCallsQueryKey(target.id) });
          void qc.invalidateQueries({ predicate: qq => typeof qq.queryKey[0] === "string" && (qq.queryKey[0] as string).startsWith("/api/admin/contacts") });
        }
        reqRef.current = null; setNote(null); setShowHistory(true);
        setNotice(`Nota guardada en ${KIND_DEST[target.kind]} ${target.name}.`);
      },
      onError: e => {
        const status = (e as { status?: number })?.status;
        if (status === 409) {
          reqRef.current = null;
          setNoteErr("El destino vinculado cambió en otra pestaña. Revisa el destino antes de guardar; tu texto sigue aquí.");
          void qc.invalidateQueries({ queryKey: threadKey });
        } else setNoteErr(`${errText(e)}. Tu nota sigue aquí; reintentar no la duplicará.`);
      },
    });
  };

  const noteLabel = (n: AssistantThread["callNotes"][number]) => {
    const k: Kind | null = n.leadId ? "lead" : n.contactId ? "contact" : null;
    const id = n.leadId ?? n.contactId ?? "";
    const name = n.targetName || (bound && bound.id === id ? bound.name : id ? `${id.slice(0, 8)}` : "Destino eliminado");
    return k ? `${KIND_LABEL[k]}: ${name}` : name;
  };

  return (
    <div className={s.ctx} data-testid="panel-opportunity-context">
      <div className={s.ctxRow}>
        <div className={s.ctxTarget}>
          <Link2 size={14} style={{ flex: "0 0 auto", color: bound ? "#c2462b" : "#a8958b" }} />
          <div style={{ minWidth: 0 }}>
            <div className={s.ctxName} data-testid="text-anchored-opportunity">
              {bound ? <><span className={s.muted} data-testid="text-anchored-kind">{KIND_LABEL[bound.kind]}: </span>{bound.name}</> : "Sin oportunidad ni contacto vinculado"}
            </div>
            <div className={s.ctxSub}>{bound ? bound.sub : "Vincula una oportunidad o un contacto para guardar la nota de la llamada."}</div>
          </div>
        </div>
        <button className={`${s.btn} ${s.ghost} ${s.sm}`} disabled={disabled} onClick={() => { setPicking(p => !p); setCtxErr(""); }} data-testid="button-pick-opportunity">
          {picking ? <X size={13} /> : <Link2 size={13} />} {picking ? "Cerrar" : bound ? "Cambiar" : "Vincular"}
        </button>
        {bound && <button className={`${s.btn} ${s.ghost} ${s.sm}`} disabled={disabled} onClick={() => anchor(null)} data-testid="button-unlink-opportunity">
          {anchorM.isPending ? <Loader2 size={13} className={s.spin} /> : <Unlink size={13} />} Desvincular
        </button>}
        {bound && <button className={`${s.btn} ${s.dark} ${s.sm}`} disabled={disabled} onClick={prepare} data-testid="button-prepare-note">
          <FileText size={13} /> Preparar nota de llamada
        </button>}
        {notes.length > 0 && <button className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => setShowHistory(h => !h)} data-testid="button-toggle-notes">
          Notas guardadas ({notes.length})
        </button>}
      </div>

      {ctxErr && <div className={`${s.alert} ${s.alertError}`} style={{ marginTop: 8, marginBottom: 0 }}>{ctxErr}</div>}
      {notice && <div className={`${s.alert} ${s.alertInfo}`} style={{ marginTop: 8, marginBottom: 0 }} data-testid="status-note-saved">{notice}</div>}

      {picking && (
        <div className={s.ctxPanel}>
          <div className={`${s.alert} ${s.alertWarn}`} style={{ marginBottom: 0 }}>
            Vincular no guarda nada en el CRM. Si esta conversación ya mencionó a otras personas, revisa a mano el resumen antes de guardarlo.
          </div>
          {canLeads && canContacts && (
            <div role="tablist" aria-label="Tipo de destino" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(["lead", "contact"] as Kind[]).map(k => (
                <button key={k} role="tab" aria-selected={kind === k} className={`${s.btn} ${s.sm} ${kind === k ? s.dark : s.ghost}`}
                  onClick={() => { setKind(k); setQ(""); setDebQ(""); }} data-testid={`tab-anchor-${k}`}>
                  {k === "lead" ? "Oportunidades" : "Contactos"}
                </button>
              ))}
            </div>
          )}
          <input className={s.ctxInput} value={q} maxLength={200} autoFocus
            placeholder={kind === "contact" ? "Buscar contacto por nombre, empresa o correo" : "Buscar oportunidad por nombre o empresa"}
            onChange={e => setQ(e.target.value)} data-testid="input-search-opportunity" />
          <div className={s.oppList}>
            {searchQ.isLoading && [0, 1].map(i => <div key={i} className={s.skeleton} style={{ height: 38 }} />)}
            {searchQ.isError && <div className={`${s.alert} ${s.alertError}`} style={{ marginBottom: 0 }}>{errText(searchQ.error)} <button className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => void searchQ.refetch()}>Reintentar</button></div>}
            {searchQ.data && searchQ.data.length === 0 && <div className={s.muted}>Sin coincidencias{debQ ? ` para "${debQ}"` : ""}.</div>}
            {searchQ.data?.map(o => {
              const current = bound?.id === o.id && bound.kind === o.kind;
              return (
                <button key={`${o.kind}:${o.id}`} className={s.opp} disabled={disabled || current} onClick={() => anchor({ kind: o.kind as Kind, id: o.id })} data-testid={`button-opportunity-${o.id}`}>
                  <span className={s.ctxName}>{o.name}{current ? " (actual)" : ""}</span>
                  <span className={s.ctxSub}>{KIND_LABEL[o.kind as Kind]} · {[o.company, o.opportunityName, o.email].filter(Boolean).join(" · ") || "Sin empresa"}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {note !== null && bound && (
        <div className={`${s.ctxPanel} ${s.noteBox}`}>
          <div className={s.muted}>Destino ({KIND_LABEL[bound.kind]}): <b data-testid="text-note-target">{bound.name}</b></div>
          <textarea className={s.textarea} style={{ minHeight: 120 }} value={note} maxLength={8000} disabled={busy} onChange={e => setNote(e.target.value)} data-testid="input-call-note" />
          <div className={`${s.alert} ${s.alertWarn}`} style={{ marginBottom: 0 }}>
            Solo este texto revisado se añadirá a las notas de {KIND_DEST[bound.kind]}, visible para el equipo del CRM. El chat privado no se guarda. Quita datos de otras personas.
          </div>
          {noteErr && <div className={`${s.alert} ${s.alertError}`} style={{ marginBottom: 0 }} data-testid="text-note-error">{noteErr}</div>}
          <div className={s.ctxRow}>
            <span className={s.muted}>{note.length}/8000</span>
            <span style={{ flex: 1 }} />
            <button className={`${s.btn} ${s.ghost} ${s.sm}`} disabled={busy} onClick={() => { if (!dirty || window.confirm("¿Descartar la nota sin guardar?")) { setNote(null); setNoteErr(""); reqRef.current = null; } }} data-testid="button-discard-note">Descartar</button>
            <button className={`${s.btn} ${s.primary} ${s.sm}`} disabled={disabled || !note.trim()} onClick={save} data-testid="button-save-note">
              {saveM.isPending ? <Loader2 size={13} className={s.spin} /> : <Save size={13} />} {noteErr ? "Reintentar" : bound.kind === "lead" ? "Guardar en el lead" : "Guardar en el contacto"}
            </button>
          </div>
        </div>
      )}

      {showHistory && notes.length > 0 && (
        <div className={`${s.ctxPanel} ${s.history}`} data-testid="list-call-notes">
          {notes.map(n => (
            <div key={n.id} className={s.histItem} data-testid={`card-call-note-${n.id}`}>
              <div className={s.histMeta}>{noteLabel(n)} · {n.actorName || "Equipo"} · {fmtWhen(n.createdAt)}</div>
              <div className={s.histText}>{n.text}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type GuideProps = { disabled: boolean; draft: string; onApply: (text: string) => void; onManage?: () => void };

/** Reusable call guides: copies the prompt into the composer, never sends. */
export function GuideCatalog({ disabled, draft, onApply, onManage }: GuideProps) {
  const { getListAssistantGuidesQueryKey } = useAssistantKeys();
  const [guideError, setGuideError] = useState("");
  const guidesQ = useListAssistantGuides({ query: { queryKey: getListAssistantGuidesQueryKey(), staleTime: 30_000, refetchOnMount: "always", refetchInterval: 30_000 } });
  if (guidesQ.isError) return <div className={s.muted} style={{ paddingBottom: 6 }}>Guías no disponibles. <button className={`${s.btn} ${s.ghost} ${s.sm}`} onClick={() => void guidesQ.refetch()}>Reintentar</button></div>;
  if (!guidesQ.data?.length) return null;
  const pick = (prompt: string) => {
    setGuideError("");
    const combined = draft.trim() ? `${draft.trimEnd()}\n\n${prompt}` : prompt;
    if (combined.length > 8000) {
      setGuideError("La guía y el borrador superan 8.000 caracteres. Reduce el texto o usa la guía desde Flujo de llamadas. Tu borrador no se modificó.");
      return;
    }
    if (!draft.trim() || window.confirm("Ya tienes texto escrito. Aceptar lo añade al final; Cancelar mantiene tu borrador sin cambios.")) onApply(combined);
  };
  return (
    <div className={s.guides} data-testid="list-call-guides">
      {guideError && <div role="alert" className={`${s.alert} ${s.alertWarn}`}>{guideError}</div>}
      <span className={s.muted} style={{ display: "inline-flex", alignItems: "center", gap: 4, flex: "0 0 auto" }}><BookOpen size={12} /> Guías</span>
      {guidesQ.data.map(g => (
        <button key={g.id} className={s.guide} disabled={disabled} onClick={() => pick(g.prompt)} title={g.prompt} data-testid={`button-guide-${g.id}`}>
          <span className={s.guideSvc}>{g.service}</span>
          <span className={s.guideTitle}>{g.title}</span>
        </button>
      ))}
      {onManage && <button className={`${s.btn} ${s.ghost} ${s.sm}`} style={{ flex: "0 0 auto" }} disabled={disabled} onClick={onManage} data-testid="button-manage-guides">Guías de llamadas</button>}
    </div>
  );
}
