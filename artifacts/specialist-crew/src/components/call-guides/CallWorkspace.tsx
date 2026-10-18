import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "@clerk/react";
import {
  useListCallGuides,
  useListLeadCalls,
  useStartLeadCall,
  useSaveLeadCall,
  getListLeadCallsQueryKey,
  getListCallGuidesQueryKey,
  useListContactCalls,
  useStartContactCall,
  useSaveContactCall,
  getListContactCallsQueryKey,
  type ContactCallSession,
  type CallSessionUpdate,
  type CallProgress,
  type CallProgressOutcome,
  type CallSession,
  type CallSessionUpdateStatus,
} from "@workspace/api-client-react";
import {
  AlertTriangle, ArrowRight, Check, CheckCircle2, History, Loader2, Phone, PhoneCall, RefreshCw, Save, Settings2,
} from "lucide-react";
import s from "./callGuides.module.css";
import GuideManager from "./GuideManager";
import {
  CADENCE_LABELS, CADENCE_SUFFIX, OUTCOME_LABELS, errorStatus, errorText, fmtDate, fmtMoney, isoToLocalInput,
  localInputToIso, summarizePrices,
} from "./utils";

type Common = {
  phone?: string | null;
  onDirtyChange?: (dirty: boolean) => void;
  onSaved?: () => void;
};
type LeadTarget = { leadId: string; leadName: string; contactId?: undefined; contactName?: undefined };
type ContactTarget = { contactId: string; contactName: string; leadId?: undefined; leadName?: undefined };
type Props = Common & (LeadTarget | ContactTarget);
type Session = CallSession | ContactCallSession;
type MutCb = { onSuccess: (c: Session) => void; onError: (e: unknown) => void };

const DISCARD = "Hay cambios de la llamada sin guardar. ¿Descartarlos?";

export default function CallWorkspace(props: Props) {
  const { phone, onDirtyChange, onSaved } = props;
  const kind: "lead" | "contact" = props.contactId ? "contact" : "lead";
  const targetId = (props.contactId ?? props.leadId ?? "").trim();
  const leadName = (kind === "contact" ? props.contactName : props.leadName) || "Contacto";
  const { user } = useUser();
  const uid = user?.id ?? "signed-out";
  const qc = useQueryClient();
  const leadCallsQ = useListLeadCalls(kind === "lead" ? targetId : "", {
    query: { enabled: kind === "lead" && !!targetId, queryKey: [...getListLeadCallsQueryKey(targetId), "user", uid, "lead"] },
  });
  const contactCallsQ = useListContactCalls(kind === "contact" ? targetId : "", {
    query: { enabled: kind === "contact" && !!targetId, queryKey: [...getListContactCallsQueryKey(targetId), "user", uid, "contact"] },
  });
  const callsQ = kind === "lead" ? leadCallsQ : contactCallsQ;
  const callsData: Session[] | undefined = kind === "lead" ? leadCallsQ.data : contactCallsQ.data;
  const refetchCalls = async (): Promise<Session[] | undefined> =>
    kind === "lead" ? (await leadCallsQ.refetch()).data : (await contactCallsQ.refetch()).data;
  const listKey = kind === "lead" ? getListLeadCallsQueryKey(targetId) : getListContactCallsQueryKey(targetId);
  const guidesQ = useListCallGuides({ query: { queryKey: [...getListCallGuidesQueryKey(), "user", uid], refetchOnMount: "always" } });
  const startLeadM = useStartLeadCall();
  const saveLeadM = useSaveLeadCall();
  const startContactM = useStartContactCall();
  const saveContactM = useSaveContactCall();
  const startM = { isPending: startLeadM.isPending || startContactM.isPending };
  const saveM = { isPending: saveLeadM.isPending || saveContactM.isPending };
  const doStart = (guideId: string, cb: MutCb) => {
    if (kind === "lead") startLeadM.mutate({ leadId: targetId, data: { guideId } }, cb);
    else startContactM.mutate({ contactId: targetId, data: { guideId } }, cb);
  };
  const doSave = (id: string, data: CallSessionUpdate, cb: MutCb) => {
    if (kind === "lead") saveLeadM.mutate({ leadId: targetId, id, data }, cb);
    else saveContactM.mutate({ contactId: targetId, id, data }, cb);
  };

  const [mode, setMode] = useState<"call" | "manage">("call");
  const [managerDirty, setManagerDirty] = useState(false);
  const [active, setActive] = useState<Session | null>(null);
  const [draft, setDraft] = useState<CallProgress | null>(null);
  const [baseline, setBaseline] = useState("");
  const [viewStepId, setViewStepId] = useState<string | null>(null);
  const [guideChoice, setGuideChoice] = useState("");
  const [err, setErr] = useState("");
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  const [fuInput, setFuInput] = useState("");
  const topRef = useRef<HTMLDivElement>(null);

  const callDirty = draft !== null && JSON.stringify(draft) !== baseline;
  const dirty = callDirty || managerDirty;
  const onDirtyRef = useRef(onDirtyChange);
  onDirtyRef.current = onDirtyChange;
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;
  useEffect(() => { onDirtyRef.current?.(dirty); }, [dirty]);
  useEffect(() => () => { onDirtyRef.current?.(false); }, []);
  useEffect(() => {
    if (!callDirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [callDirty]);

  const calls = useMemo(
    () => [...(callsData ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [callsData],
  );
  const activeGuides = useMemo(() => (guidesQ.data?.guides ?? []).filter(g => !g.archived), [guidesQ.data]);
  const canManage = guidesQ.data?.canManage ?? false;

  const focusTop = () => setTimeout(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);

  const open = (c: Session) => {
    setActive(c);
    setDraft(c.data);
    setBaseline(JSON.stringify(c.data));
    setFuInput(isoToLocalInput(c.data.nextFollowUp));
    setViewStepId(c.data.currentStepId ?? c.snapshot.steps[0]?.id ?? null);
    setErr(""); setConflict(false);
  };

  const pick = (c: Session) => {
    if (active?.id === c.id) return;
    if (callDirty && !window.confirm(DISCARD)) return;
    setNotice("");
    open(c);
    focusTop();
  };

  const refresh = async () => {
    if (callDirty && !window.confirm("Actualizar descartará los cambios no guardados de la llamada abierta. ¿Continuar?")) return;
    const [list] = await Promise.all([refetchCalls(), guidesQ.refetch()]);
    if (active) {
      const fresh = list?.find(c => c.id === active.id);
      if (fresh) open(fresh);
    }
  };

  const start = () => {
    if (!guideChoice) return;
    if (callDirty && !window.confirm(DISCARD)) return;
    setErr(""); setNotice("");
    if (!targetId) return;
    doStart(guideChoice, {
      onSuccess: c => {
        open(c);
        setNotice("Llamada iniciada y registrada. Guarda tu avance en cada paso.");
        void qc.invalidateQueries({ queryKey: listKey });
        onSavedRef.current?.();
        focusTop();
      },
      onError: e => { setErr(`No se pudo iniciar la llamada: ${errorText(e)}`); focusTop(); },
    });
  };

  const persist = (data: CallProgress, status: CallSessionUpdateStatus, msg: string) => {
    if (!active) return;
    setErr(""); setConflict(false); setNotice("");
    doSave(active.id, { revision: active.revision, status, data }, {
      onSuccess: c => {
        open(c);
        setNotice(msg);
        void qc.invalidateQueries({ queryKey: listKey });
        onSavedRef.current?.();
        focusTop();
      },
      onError: e => {
        if (errorStatus(e) === 409) setConflict(true);
        else setErr(`No se guardó: ${errorText(e)}. Tus cambios siguen en pantalla.`);
        focusTop();
      },
    });
  };

  const set = (p: Partial<CallProgress>) => setDraft(d => (d ? { ...d, ...p } : d));

  if (mode === "manage") {
    return (
      <GuideManager
        embedded
        onDirtyChange={setManagerDirty}
        onClose={() => { setManagerDirty(false); setMode("call"); void guidesQ.refetch(); }}
      />
    );
  }

  const snap = active?.snapshot;
  const readOnly = active?.status === "COMPLETED";
  const steps = snap?.steps ?? [];
  const stepIdx = Math.max(0, steps.findIndex(st => st.id === viewStepId));
  const step = steps[stepIdx];
  const completed = new Set(draft?.completedStepIds ?? []);
  const remaining = steps.filter(st => !completed.has(st.id));
  const selectedPrices = (snap?.priceOptions ?? []).filter(p => draft?.selectedPriceIds.includes(p.id));

  const saveAndContinue = () => {
    if (!draft || !step) return;
    const missing = step.questions.filter(q => q.required && !(draft.answers[q.id] ?? "").trim());
    if (missing.length) {
      setErr(`Para marcar este paso como completo responde: ${missing.map(q => q.label).join(", ")}. Puedes usar Guardar avance sin completarlo.`);
      focusTop();
      return;
    }
    const done = Array.from(new Set([...draft.completedStepIds, step.id]));
    const next = steps.slice(stepIdx + 1).find(st => !done.includes(st.id)) ?? steps.find(st => !done.includes(st.id)) ?? null;
    persist({ ...draft, completedStepIds: done, currentStepId: next?.id ?? null }, "DRAFT",
      next ? `Paso "${step.title}" completado. Sigue: ${next.title}.` : "Todos los pasos completados. Registra el resultado para finalizar.");
  };

  const finish = () => {
    if (!draft) return;
    if (draft.outcome === "pending") { setErr("Elige un resultado distinto de Pendiente para finalizar."); focusTop(); return; }
    if (draft.outcome === "follow_up" && !draft.nextFollowUp) { setErr("Para Dar seguimiento indica la fecha del próximo seguimiento."); focusTop(); return; }
    const warn = remaining.length
      ? `Quedan ${remaining.length} paso(s) sin completar (${remaining.map(r => r.title).join(", ")}). `
      : "";
    if (!window.confirm(`${warn}Al finalizar, la llamada queda cerrada y no se podrá editar. ¿Finalizar?`)) return;
    persist(draft, "COMPLETED", "Llamada finalizada y guardada en el historial.");
  };

  return (
    <div className={s.embedded} data-testid="call-workspace" data-target-kind={kind}>
      <div className={s.head}>
        <div style={{ minWidth: 0 }}>
          <div className={s.eyebrow}>Guía de llamada · {kind === "contact" ? "Contacto" : "Oportunidad"}</div>
          <div className={s.title}>{leadName}</div>
          {phone && <a className={s.telLink} href={`tel:${phone}`} data-testid="link-call-phone"><Phone size={13} /> {phone}</a>}
        </div>
        {active && (
          <span className={`${s.status} ${readOnly ? s.statusSaved : callDirty ? s.statusDirty : s.statusSaved}`} data-testid="status-call-dirty">
            <span className={s.statusDot} />{readOnly ? "Finalizada" : callDirty ? "Cambios sin guardar" : "Guardado"}
          </span>
        )}
        <div className={s.spacer} />
        <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={refresh} disabled={callsQ.isFetching || saveM.isPending || startM.isPending} data-testid="button-refresh-calls">
          <RefreshCw size={14} className={callsQ.isFetching ? s.spin : undefined} /> Actualizar
        </button>
        <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} disabled={saveM.isPending || startM.isPending} onClick={() => { if (callDirty && !window.confirm(DISCARD)) return; if (active) open(active); setMode("manage"); }} data-testid="button-open-guides">
          <Settings2 size={14} /> {canManage ? "Administrar guías" : "Ver guías"}
        </button>
      </div>

      <fieldset className={s.saveBoundary} disabled={saveM.isPending || startM.isPending}>
      <div className={s.body}>
        <aside className={s.side}>
          <div className={s.card} style={{ padding: 12, marginBottom: 4 }}>
            <div className={s.cardTitle} style={{ marginBottom: 8 }}><PhoneCall size={13} /> Nueva llamada</div>
            {guidesQ.isLoading ? <div className={s.skeleton} /> : guidesQ.isError ? (
              <div className={`${s.alert} ${s.alertError}`}>No se cargaron las guías. {errorText(guidesQ.error)}</div>
            ) : activeGuides.length === 0 ? (
              <div className={s.muted}>
                No hay guías activas.{" "}
                {canManage ? <button className={`${s.btn} ${s.btnPrimary} ${s.btnSm}`} style={{ marginTop: 8 }} onClick={() => setMode("manage")} data-testid="button-create-first-guide">Nuevo: crear guía</button> : "Pide al administrador que cree una."}
              </div>
            ) : (
              <>
                <select className={s.select} value={guideChoice} onChange={e => setGuideChoice(e.target.value)} data-testid="select-call-guide">
                  <option value="">Elige una guía…</option>
                  {activeGuides.map(g => <option key={g.id} value={g.id}>{g.title} ({g.service})</option>)}
                </select>
                <button className={`${s.btn} ${s.btnPrimary} ${s.btnSm}`} style={{ width: "100%", marginTop: 8 }} disabled={!guideChoice || startM.isPending} onClick={start} data-testid="button-start-call">
                  {startM.isPending ? <Loader2 size={14} className={s.spin} /> : <PhoneCall size={14} />}
                  {startM.isPending ? "Iniciando…" : "Iniciar llamada"}
                </button>
              </>
            )}
          </div>

          <div className={s.sideLabel}><History size={11} /> Historial ({calls.length})</div>
          {callsQ.isLoading && [0, 1].map(i => <div key={i} className={s.skeleton} />)}
          {callsQ.isError && (
            <div className={`${s.alert} ${s.alertError}`}>
              <div>No se cargó el historial. {errorText(callsQ.error)}
                <div className={s.alertActions}><button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={() => void callsQ.refetch()}>Reintentar</button></div>
              </div>
            </div>
          )}
          {!callsQ.isLoading && !callsQ.isError && calls.length === 0 && <div className={s.muted}>Sin llamadas registradas para este registro.</div>}
          {calls.map(c => (
            <button key={c.id} className={`${s.listItem} ${active?.id === c.id ? s.listItemActive : ""}`} onClick={() => pick(c)} data-testid={`card-call-${c.id}`}>
              <span className={s.listTitle}>{c.snapshot.title}</span>
              <span className={s.listMeta}>
                <span className={`${s.chip} ${c.status === "COMPLETED" ? s.chipDone : s.chipDraft}`}>{c.status === "COMPLETED" ? "Finalizada" : "Borrador"}</span>
                {OUTCOME_LABELS[c.data.outcome]}
              </span>
              <span className={s.listMeta}>{fmtDate(c.updatedAt)}{c.actorName ? ` · Última edición: ${c.actorName}` : ""}</span>
            </button>
          ))}
        </aside>

        <main className={s.main}>
          <div ref={topRef} />
          {notice && !callDirty && <div className={`${s.alert} ${s.alertInfo}`} role="status" data-testid="text-call-notice"><Check size={16} /> {notice}</div>}
          {err && <div className={`${s.alert} ${s.alertError}`} role="alert" data-testid="text-call-error"><AlertTriangle size={16} /> <div>{err}</div></div>}
          {conflict && (
            <div className={`${s.alert} ${s.alertWarn}`} role="alert">
              <AlertTriangle size={16} />
              <div>Esta llamada fue guardada desde otra sesión. No se sobrescribió nada y tus cambios siguen en pantalla.
                <div className={s.alertActions}><button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={refresh}>Recargar versión actual</button></div>
              </div>
            </div>
          )}

          {!active || !draft || !snap ? (
            <div className={s.empty}>
              <div className={s.emptyMark}><PhoneCall size={22} /></div>
              <strong>Elige una guía e inicia la llamada</strong>
              <div>O abre una llamada del historial para continuar un borrador o revisar una finalizada.</div>
            </div>
          ) : (
            <>
              <div className={s.muted} style={{ marginBottom: 8 }}>
                {snap.title} · versión {snap.revision} usada en esta llamada{snap.archived ? " (archivada)" : ""} · {completed.size}/{steps.length} pasos completos
              </div>
              {readOnly && <div className={`${s.alert} ${s.alertInfo}`}>Llamada finalizada: solo lectura. Para dar seguimiento inicia una nueva llamada.</div>}

              <div className={s.rail}>
                {steps.map((st, i) => (
                  <button key={st.id}
                    className={`${s.railItem} ${completed.has(st.id) ? s.railItemDone : ""} ${st.id === step?.id ? s.railItemActive : ""}`}
                    onClick={() => setViewStepId(st.id)} data-testid={`button-step-${st.id}`}>
                    {completed.has(st.id) ? <CheckCircle2 size={13} /> : <span>{i + 1}</span>} {st.title}
                  </button>
                ))}
              </div>

              {step && (
                <div className={s.card}>
                  <div className={s.cardTitle}>Paso {stepIdx + 1} de {steps.length} · {step.title}</div>
                  {step.instructions && <div className={s.instructions}><span className={s.instructionsLabel}>Guion</span>{step.instructions}</div>}
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {step.questions.map(q => {
                      const v = draft.answers[q.id] ?? "";
                      const upd = (val: string) => set({ answers: { ...draft.answers, [q.id]: val } });
                      return (
                        <div key={q.id} className={s.field}>
                          <label className={s.label}>{q.label}{q.required && <span className={s.req}>*</span>}</label>
                          {readOnly ? <div className={s.readAnswer}>{v || "Sin respuesta"}</div>
                            : q.type === "textarea" ? <textarea className={s.textarea} value={v} onChange={e => upd(e.target.value)} data-testid={`input-answer-${q.id}`} />
                            : q.type === "select" ? (
                              <select className={s.select} value={v} onChange={e => upd(e.target.value)} data-testid={`select-answer-${q.id}`}>
                                <option value="">Selecciona…</option>
                                {q.options.map(o => <option key={o} value={o}>{o}</option>)}
                              </select>
                            ) : <input className={s.input} value={v} onChange={e => upd(e.target.value)} data-testid={`input-answer-${q.id}`} />}
                        </div>
                      );
                    })}
                    <div className={s.field}>
                      <label className={s.label}>Notas del paso (opcional)</label>
                      {readOnly ? <div className={s.readAnswer}>{draft.stepNotes[step.id] || "Sin notas"}</div> : (
                        <textarea className={s.textarea} value={draft.stepNotes[step.id] ?? ""} onChange={e => set({ stepNotes: { ...draft.stepNotes, [step.id]: e.target.value } })} data-testid="input-step-notes" />
                      )}
                    </div>
                  </div>
                  {!readOnly && (
                    <div className={s.actions}>
                      <button className={`${s.btn} ${s.btnGhost}`} disabled={saveM.isPending || !callDirty} onClick={() => persist({ ...draft, currentStepId: step.id }, "DRAFT", "Avance guardado.")} data-testid="button-save-progress">
                        {saveM.isPending ? <Loader2 size={14} className={s.spin} /> : <Save size={14} />} Guardar avance
                      </button>
                      <button className={`${s.btn} ${s.btnPrimary}`} disabled={saveM.isPending} onClick={saveAndContinue} data-testid="button-save-continue">
                        {saveM.isPending ? <Loader2 size={14} className={s.spin} /> : <ArrowRight size={14} />} Guardar y continuar
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className={s.card}>
                <div className={s.cardTitle}>Precios cotizados</div>
                {snap.priceOptions.length === 0 && <div className={s.muted}>Esta versión de la guía no tiene precios aprobados.</div>}
                {snap.priceOptions.map(p => {
                  const on = draft.selectedPriceIds.includes(p.id);
                  return (
                    <label key={p.id} className={`${s.priceOpt} ${on ? s.priceOptOn : ""}`}>
                      <input type="checkbox" checked={on} disabled={readOnly}
                        onChange={() => set({ selectedPriceIds: on ? draft.selectedPriceIds.filter(x => x !== p.id) : [...draft.selectedPriceIds, p.id] })}
                        data-testid={`checkbox-price-${p.id}`} />
                      <div style={{ flex: 1 }}>
                        <div><strong>{p.label}</strong> · <span className={s.priceAmount}>{fmtMoney(p.amount)}{CADENCE_SUFFIX[p.cadence]}</span></div>
                        <div className={s.muted}>{CADENCE_LABELS[p.cadence]}{p.notes ? ` · ${p.notes}` : ""}</div>
                      </div>
                    </label>
                  );
                })}
                {selectedPrices.length > 0 && (
                  <>
                    <div className={s.summary} data-testid="text-quote-summary">
                      {summarizePrices(selectedPrices).map(x => (
                        <div key={x.cadence} className={s.summaryItem}><span>{CADENCE_LABELS[x.cadence]}</span>{fmtMoney(x.total)}{CADENCE_SUFFIX[x.cadence]}</div>
                      ))}
                    </div>
                    <div className={s.muted} style={{ marginTop: 6 }}>Totales separados por frecuencia. Es solo una referencia de la cotización; no genera factura.</div>
                  </>
                )}
              </div>

              <div className={s.card}>
                <div className={s.cardTitle}>Cierre de la llamada</div>
                <div className={s.grid2}>
                  <div className={s.field}>
                    <label className={s.label}>Resultado</label>
                    <select className={s.select} value={draft.outcome} disabled={readOnly} onChange={e => set({ outcome: e.target.value as CallProgressOutcome })} data-testid="select-outcome">
                      {(Object.keys(OUTCOME_LABELS) as CallProgressOutcome[]).map(o => <option key={o} value={o}>{OUTCOME_LABELS[o]}</option>)}
                    </select>
                  </div>
                  <div className={s.field}>
                    <label className={s.label}>Próximo seguimiento{draft.outcome === "follow_up" && <span className={s.req}>*</span>}</label>
                    {readOnly ? <div className={s.readAnswer}>{fmtDate(draft.nextFollowUp) || "Sin fecha"}</div> : (
                      <input className={s.input} type="datetime-local" value={fuInput}
                        onChange={e => { setFuInput(e.target.value); set({ nextFollowUp: localInputToIso(e.target.value) }); }} data-testid="input-next-followup" />
                    )}
                    <span className={s.muted}>Solo registra la fecha. No se envían llamadas, correos ni recordatorios automáticos.</span>
                  </div>
                  <div className={`${s.field} ${s.full}`}>
                    <label className={s.label}>Notas generales (opcional)</label>
                    {readOnly ? <div className={s.readAnswer}>{draft.notes || "Sin notas"}</div> : (
                      <textarea className={s.textarea} value={draft.notes} onChange={e => set({ notes: e.target.value })} data-testid="input-call-notes" />
                    )}
                  </div>
                </div>
                {!readOnly && (
                  <>
                    {remaining.length > 0 && (
                      <div className={s.muted} style={{ marginTop: 10 }}>
                        Pasos pendientes: {remaining.map(r => r.title).join(", ")}. Puedes finalizar antes (por ejemplo si no contestó).
                      </div>
                    )}
                    <div className={s.actions}>
                      <button className={`${s.btn} ${s.btnGhost}`} disabled={saveM.isPending || !callDirty} onClick={() => persist(draft, "DRAFT", "Avance guardado.")}>
                        <Save size={14} /> Guardar avance
                      </button>
                      <button className={`${s.btn} ${s.btnDark}`} disabled={saveM.isPending} onClick={finish} data-testid="button-finish-call">
                        {saveM.isPending ? <Loader2 size={14} className={s.spin} /> : <CheckCircle2 size={14} />} Finalizar llamada
                      </button>
                    </div>
                  </>
                )}
                <div className={s.muted} style={{ marginTop: 10 }}>
                  Iniciada {fmtDate(active.createdAt)} · Última actualización {fmtDate(active.updatedAt)}{active.actorName ? ` por ${active.actorName}` : ""}
                </div>
              </div>
            </>
          )}
        </main>
      </div>
      </fieldset>
    </div>
  );
}
