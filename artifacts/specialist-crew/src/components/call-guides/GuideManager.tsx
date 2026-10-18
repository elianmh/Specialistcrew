import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "@clerk/react";
import {
  useListCallGuides,
  useCreateCallGuide,
  useUpdateCallGuide,
  getListCallGuidesQueryKey,
  type CallGuide,
  type CallGuideInput,
  type CallPrice,
  type CallQuestion,
  type CallStep,
  type CallQuestionType,
  type CallPriceCadence,
} from "@workspace/api-client-react";
import {
  AlertTriangle, Archive, ArchiveRestore, BookOpen, ChevronDown, ChevronUp, Loader2, Plus, RefreshCw, Save, Trash2, X,
} from "lucide-react";
import s from "./callGuides.module.css";
import {
  CADENCE_LABELS, CADENCE_SUFFIX, QUESTION_TYPE_LABELS, STARTER_LABELS, blankPrice, blankQuestion, blankStep, cleanGuide,
  errorStatus, errorText, fmtDate, fmtMoney, guideToInput, starterGuide, validateGuide, type StarterKind,
} from "./utils";

type Props = {
  embedded?: boolean;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
};

const NEW = "__new__";
const DISCARD_MSG = "Tienes cambios sin guardar en la guía. ¿Descartarlos?";

function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const a = [...arr];
  [a[i], a[j]] = [a[j], a[i]];
  return a;
}

export default function GuideManager({ embedded, onClose, onDirtyChange }: Props) {
  const qc = useQueryClient();
  const { user } = useUser();
  const guidesQ = useListCallGuides({ query: { queryKey: [...getListCallGuidesQueryKey(), "user", user?.id ?? "signed-out"], refetchOnMount: "always" } });
  const createM = useCreateCallGuide();
  const updateM = useUpdateCallGuide();

  const canManage = guidesQ.data?.canManage ?? false;
  const guides = useMemo(() => guidesQ.data?.guides ?? [], [guidesQ.data]);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<CallGuideInput | null>(null);
  const [baseline, setBaseline] = useState("");
  const [revision, setRevision] = useState(0);
  const [starter, setStarter] = useState<StarterKind>("meta_ads");
  const [errors, setErrors] = useState<string[]>([]);
  const [saveError, setSaveError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  const editorTopRef = useRef<HTMLDivElement>(null);

  const dirty = draft !== null && JSON.stringify(draft) !== baseline;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const onDirtyRef = useRef(onDirtyChange);
  onDirtyRef.current = onDirtyChange;
  useEffect(() => { onDirtyRef.current?.(dirty); }, [dirty]);
  useEffect(() => () => { onDirtyRef.current?.(false); }, []);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const guardedClose = useCallback(() => {
    if (dirtyRef.current && !window.confirm(DISCARD_MSG)) return;
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (embedded) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") guardedClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [embedded, guardedClose]);

  const load = (g: CallGuide) => {
    const input = guideToInput(g);
    setSelectedId(g.id);
    setDraft(input);
    setBaseline(JSON.stringify(input));
    setRevision(g.revision);
    setErrors([]); setSaveError(""); setConflict(false);
  };

  const select = (g: CallGuide) => {
    if (g.id === selectedId) return;
    if (dirty && !window.confirm(DISCARD_MSG)) return;
    setNotice("");
    load(g);
  };

  const startNew = () => {
    if (dirty && !window.confirm(DISCARD_MSG)) return;
    const input = starterGuide(starter);
    setSelectedId(NEW);
    setDraft(input);
    setBaseline("");
    setRevision(0);
    setErrors([]); setSaveError(""); setConflict(false); setNotice("");
  };

  const patch = (p: Partial<CallGuideInput>) => setDraft(d => (d ? { ...d, ...p } : d));
  const patchStep = (i: number, p: Partial<CallStep>) =>
    setDraft(d => (d ? { ...d, steps: d.steps.map((st, k) => (k === i ? { ...st, ...p } : st)) } : d));
  const patchQ = (si: number, qi: number, p: Partial<CallQuestion>) =>
    setDraft(d => (d ? { ...d, steps: d.steps.map((st, k) => (k === si ? { ...st, questions: st.questions.map((q, j) => (j === qi ? { ...q, ...p } : q)) } : st)) } : d));
  const patchPrice = (i: number, p: Partial<CallPrice>) =>
    setDraft(d => (d ? { ...d, priceOptions: d.priceOptions.map((pr, k) => (k === i ? { ...pr, ...p } : pr)) } : d));

  const focusTop = () => setTimeout(() => editorTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);

  const save = (override?: Partial<CallGuideInput>, successMsg = "Guía guardada.") => {
    if (!draft) return;
    const next = { ...draft, ...override };
    const v = validateGuide(next);
    setErrors(v);
    if (v.length) { focusTop(); return; }
    const data = cleanGuide(next);
    setSaveError(""); setConflict(false); setNotice("");
    const onError = (e: unknown) => {
      if (errorStatus(e) === 409) setConflict(true);
      else setSaveError(errorText(e));
      focusTop();
    };
    const onSuccess = (g: CallGuide) => {
      load(g);
      setNotice(successMsg);
      setShowArchived(g.archived ? true : showArchived);
      void qc.invalidateQueries({ queryKey: getListCallGuidesQueryKey() });
      focusTop();
    };
    if (selectedId === NEW || !selectedId) createM.mutate({ data }, { onSuccess, onError });
    else updateM.mutate({ id: selectedId, data: { ...data, revision } }, { onSuccess, onError });
  };

  const archiveToggle = () => {
    if (!draft || selectedId === NEW) return;
    if (dirty) { window.alert("Guarda o descarta tus cambios antes de archivar o restaurar."); return; }
    if (!draft.archived && !window.confirm("¿Archivar esta guía? No se borra: las llamadas existentes conservan su versión y podrás restaurarla.")) return;
    save({ archived: !draft.archived }, draft.archived ? "Guía restaurada." : "Guía archivada.");
  };

  const reloadFromServer = async () => {
    if (dirty && !window.confirm("Recargar descartará tus cambios no guardados en esta guía. ¿Continuar?")) return;
    const res = await guidesQ.refetch();
    const fresh = res.data?.guides.find(g => g.id === selectedId);
    if (fresh) load(fresh);
    else { setSelectedId(null); setDraft(null); setBaseline(""); setConflict(false); }
  };

  const refreshList = async () => {
    await guidesQ.refetch();
  };

  const saving = createM.isPending || updateM.isPending;
  const visible = guides.filter(g => (showArchived ? g.archived : !g.archived));
  const archivedCount = guides.filter(g => g.archived).length;
  const readOnly = !canManage;

  const content = (
    <>
      <div className={s.head}>
        <div>
          <div className={s.eyebrow}>CRM · Guías de llamada</div>
          <div className={s.title}>{canManage ? "Administrar guías" : "Guías de llamada"}</div>
        </div>
        {draft && canManage && (
          <span className={`${s.status} ${dirty ? s.statusDirty : s.statusSaved}`} data-testid="status-guide-dirty">
            <span className={s.statusDot} />{dirty ? "Cambios sin guardar" : "Guardado"}
          </span>
        )}
        <div className={s.spacer} />
        <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={refreshList} disabled={guidesQ.isFetching} data-testid="button-refresh-guides">
          <RefreshCw size={14} className={guidesQ.isFetching ? s.spin : undefined} /> Actualizar lista
        </button>
        <button className={s.iconBtn} onClick={guardedClose} aria-label="Cerrar" data-testid="button-close-guides"><X size={16} /></button>
      </div>

      <fieldset className={s.saveBoundary} disabled={saving}>
      <div className={s.body}>
        <aside className={s.side}>
          {canManage && (
            <div className={s.card} style={{ marginBottom: 4, padding: 12 }}>
              <div className={s.cardTitle} style={{ marginBottom: 8 }}>Nueva guía</div>
              <select className={s.select} value={starter} onChange={e => setStarter(e.target.value as StarterKind)} data-testid="select-starter">
                {(Object.keys(STARTER_LABELS) as StarterKind[]).map(k => <option key={k} value={k}>{STARTER_LABELS[k]}</option>)}
              </select>
              <button className={`${s.btn} ${s.btnPrimary} ${s.btnSm}`} style={{ marginTop: 8, width: "100%" }} onClick={startNew} data-testid="button-new-guide">
                <Plus size={14} /> Crear desde plantilla
              </button>
              <div className={s.muted} style={{ marginTop: 6 }}>Se crea un borrador editable. Nada se guarda hasta que pulses Guardar.</div>
            </div>
          )}
          {canManage && (
            <div style={{ display: "flex", gap: 6 }}>
              <button className={`${s.btn} ${s.btnSm} ${!showArchived ? s.btnDark : s.btnGhost}`} onClick={() => setShowArchived(false)}>Activas</button>
              <button className={`${s.btn} ${s.btnSm} ${showArchived ? s.btnDark : s.btnGhost}`} onClick={() => setShowArchived(true)} data-testid="button-show-archived">
                Archivadas ({archivedCount})
              </button>
            </div>
          )}
          <div className={s.sideLabel}>{showArchived ? "Archivadas" : "Guías activas"}</div>
          {guidesQ.isLoading && [0, 1, 2].map(i => <div key={i} className={s.skeleton} />)}
          {guidesQ.isError && (
            <div className={`${s.alert} ${s.alertError}`}>
              <div>No se pudieron cargar las guías. {errorText(guidesQ.error)}
                <div className={s.alertActions}><button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={refreshList}>Reintentar</button></div>
              </div>
            </div>
          )}
          {selectedId === NEW && draft && (
            <div className={`${s.listItem} ${s.listItemActive}`}>
              <span className={s.listTitle}>{draft.title || "Guía sin título"}</span>
              <span className={s.listMeta}><span className={`${s.chip} ${s.chipDraft}`}>Sin guardar</span></span>
            </div>
          )}
          {!guidesQ.isLoading && !guidesQ.isError && visible.length === 0 && selectedId !== NEW && (
            <div className={s.muted}>{showArchived ? "No hay guías archivadas." : canManage ? "Aún no hay guías. Crea la primera desde una plantilla." : "El administrador aún no ha publicado guías."}</div>
          )}
          {visible.map(g => (
            <button key={g.id} className={`${s.listItem} ${selectedId === g.id ? s.listItemActive : ""}`} onClick={() => select(g)} data-testid={`card-guide-${g.id}`}>
              <span className={s.listTitle}>{g.title}</span>
              <span className={s.listMeta}>
                <span className={s.chip}>{g.service}</span>
                {g.steps.length} pasos · {g.priceOptions.length} precios
                {g.archived && <span className={`${s.chip} ${s.chipArchived}`}>Archivada</span>}
              </span>
            </button>
          ))}
        </aside>

        <main className={s.main}>
          <div ref={editorTopRef} />
          {!draft && (
            <div className={s.empty}>
              <div className={s.emptyMark}><BookOpen size={22} /></div>
              <div><strong>Selecciona una guía</strong></div>
              <div>{canManage ? "Edita pasos, preguntas y precios, o crea una nueva por servicio." : "Consulta los pasos y precios aprobados."}</div>
            </div>
          )}

          {draft && (
            <>
              {notice && !dirty && <div className={`${s.alert} ${s.alertInfo}`} role="status">{notice}</div>}
              {conflict && (
                <div className={`${s.alert} ${s.alertWarn}`} role="alert">
                  <AlertTriangle size={16} />
                  <div>
                    Otra persona guardó esta guía mientras la editabas. Tu borrador sigue aquí y no se sobrescribió nada.
                    Recarga para trabajar sobre la versión actual (perderás tus cambios locales).
                    <div className={s.alertActions}>
                      <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={reloadFromServer} data-testid="button-reload-guide">Recargar versión actual</button>
                    </div>
                  </div>
                </div>
              )}
              {saveError && (
                <div className={`${s.alert} ${s.alertError}`} role="alert">
                  <AlertTriangle size={16} />
                  <div>No se guardó: {saveError}. Tu borrador se conserva.
                    <div className={s.alertActions}><button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={() => save()} disabled={saving}>Reintentar</button></div>
                  </div>
                </div>
              )}
              {errors.length > 0 && (
                <div className={`${s.alert} ${s.alertError}`} role="alert">
                  <AlertTriangle size={16} />
                  <div>{errors.map((e, i) => <div key={i}>{e}</div>)}</div>
                </div>
              )}
              {draft.archived && <div className={`${s.alert} ${s.alertWarn}`}>Esta guía está archivada: no aparece para nuevas llamadas.</div>}

              <div className={s.card}>
                <div className={s.cardTitle}>Datos de la guía</div>
                <div className={s.grid2}>
                  <div className={s.field}>
                    <label className={s.label}>Título<span className={s.req}>*</span></label>
                    <input className={s.input} value={draft.title} disabled={readOnly} onChange={e => patch({ title: e.target.value })} data-testid="input-guide-title" />
                  </div>
                  <div className={s.field}>
                    <label className={s.label}>Servicio<span className={s.req}>*</span></label>
                    <input className={s.input} value={draft.service} disabled={readOnly} onChange={e => patch({ service: e.target.value })} data-testid="input-guide-service" />
                  </div>
                  <div className={`${s.field} ${s.full}`}>
                    <label className={s.label}>Descripción</label>
                    <textarea className={s.textarea} value={draft.description} disabled={readOnly} onChange={e => patch({ description: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className={s.cardTitle}>Pasos ({draft.steps.length})</div>
              {draft.steps.map((st, si) => (
                <div key={st.id} className={s.stepRow}>
                  <div className={s.stepHead}>
                    <span className={s.stepNum}>{si + 1}</span>
                    <input className={s.input} value={st.title} disabled={readOnly} onChange={e => patchStep(si, { title: e.target.value })} placeholder="Título del paso" data-testid={`input-step-title-${st.id}`} />
                    {!readOnly && (
                      <>
                        <button className={s.iconBtn} disabled={si === 0} onClick={() => patch({ steps: move(draft.steps, si, -1) })} aria-label="Subir paso"><ChevronUp size={15} /></button>
                        <button className={s.iconBtn} disabled={si === draft.steps.length - 1} onClick={() => patch({ steps: move(draft.steps, si, 1) })} aria-label="Bajar paso"><ChevronDown size={15} /></button>
                        <button className={s.iconBtn} onClick={() => { if (window.confirm(`¿Quitar el paso "${st.title || si + 1}" del borrador?`)) patch({ steps: draft.steps.filter((_, k) => k !== si) }); }} aria-label="Quitar paso"><Trash2 size={15} /></button>
                      </>
                    )}
                  </div>
                  <div className={s.stepBody}>
                    <div className={s.field}>
                      <label className={s.label}>Instrucciones para el agente</label>
                      <textarea className={s.textarea} value={st.instructions} disabled={readOnly} onChange={e => patchStep(si, { instructions: e.target.value })} placeholder="Qué decir o cómo guiar esta parte de la llamada" />
                    </div>
                    {st.questions.map((q, qi) => (
                      <div key={q.id} className={s.qRow}>
                        <div className={s.field}>
                          <label className={s.label}>Pregunta {qi + 1}</label>
                          <input className={s.input} value={q.label} disabled={readOnly} onChange={e => patchQ(si, qi, { label: e.target.value })} />
                        </div>
                        <div className={s.field}>
                          <label className={s.label}>Tipo</label>
                          <select className={s.select} value={q.type} disabled={readOnly} onChange={e => patchQ(si, qi, { type: e.target.value as CallQuestionType })}>
                            {(Object.keys(QUESTION_TYPE_LABELS) as CallQuestionType[]).map(t => <option key={t} value={t}>{QUESTION_TYPE_LABELS[t]}</option>)}
                          </select>
                        </div>
                        <div style={{ display: "flex", gap: 6, alignItems: "center", paddingTop: 20, flexWrap: "wrap" }}>
                          <label className={s.checkLabel}>
                            <input type="checkbox" checked={q.required} disabled={readOnly} onChange={e => patchQ(si, qi, { required: e.target.checked })} /> Obligatoria
                          </label>
                          {!readOnly && (
                            <>
                              <button className={s.iconBtn} disabled={qi === 0} onClick={() => patchStep(si, { questions: move(st.questions, qi, -1) })} aria-label="Subir pregunta"><ChevronUp size={14} /></button>
                              <button className={s.iconBtn} disabled={qi === st.questions.length - 1} onClick={() => patchStep(si, { questions: move(st.questions, qi, 1) })} aria-label="Bajar pregunta"><ChevronDown size={14} /></button>
                              <button className={s.iconBtn} onClick={() => patchStep(si, { questions: st.questions.filter((_, j) => j !== qi) })} aria-label="Quitar pregunta"><Trash2 size={14} /></button>
                            </>
                          )}
                        </div>
                        {q.type === "select" && (
                          <div className={`${s.field} ${s.qRowFull}`}>
                            <label className={s.label}>Opciones (una por línea)</label>
                            <textarea className={s.textarea} value={q.options.join("\n")} disabled={readOnly} onChange={e => patchQ(si, qi, { options: e.target.value.split("\n") })} />
                          </div>
                        )}
                      </div>
                    ))}
                    {!readOnly && (
                      <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} style={{ alignSelf: "flex-start" }} onClick={() => patchStep(si, { questions: [...st.questions, blankQuestion()] })}>
                        <Plus size={14} /> Agregar pregunta
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {!readOnly && (
                <button className={`${s.btn} ${s.btnGhost}`} onClick={() => patch({ steps: [...draft.steps, blankStep()] })} data-testid="button-add-step">
                  <Plus size={14} /> Agregar paso
                </button>
              )}

              <div className={s.card} style={{ marginTop: 18 }}>
                <div className={s.cardTitle}>Opciones de precio aprobadas ({draft.priceOptions.length})</div>
                {draft.priceOptions.length === 0 && <div className={s.muted} style={{ marginBottom: 10 }}>Sin precios definidos. Los agentes no verán opciones para cotizar.</div>}
                {readOnly ? draft.priceOptions.map(p => (
                  <div key={p.id} className={s.readAnswer}>
                    <strong>{p.label}</strong> · <span className={s.priceAmount}>{fmtMoney(p.amount)}{CADENCE_SUFFIX[p.cadence]}</span> · {CADENCE_LABELS[p.cadence]}
                    {p.notes && <div className={s.muted}>{p.notes}</div>}
                  </div>
                )) : draft.priceOptions.map((p, pi) => (
                  <div key={p.id} className={s.priceRow}>
                    <div className={s.field}><label className={s.label}>Nombre</label><input className={s.input} value={p.label} onChange={e => patchPrice(pi, { label: e.target.value })} /></div>
                    <div className={s.field}><label className={s.label}>Monto (USD)</label><input className={s.input} type="number" min="0" step="0.01" value={String(p.amount)} onChange={e => patchPrice(pi, { amount: e.target.value === "" ? 0 : Math.max(0, Number(e.target.value)) })} /></div>
                    <div className={s.field}><label className={s.label}>Frecuencia</label>
                      <select className={s.select} value={p.cadence} onChange={e => patchPrice(pi, { cadence: e.target.value as CallPriceCadence })}>
                        {(Object.keys(CADENCE_LABELS) as CallPriceCadence[]).map(c => <option key={c} value={c}>{CADENCE_LABELS[c]}</option>)}
                      </select>
                    </div>
                    <div className={s.field}><label className={s.label}>Notas</label><input className={s.input} value={p.notes} onChange={e => patchPrice(pi, { notes: e.target.value })} /></div>
                    <button className={s.iconBtn} onClick={() => patch({ priceOptions: draft.priceOptions.filter((_, k) => k !== pi) })} aria-label="Quitar precio"><Trash2 size={14} /></button>
                  </div>
                ))}
                {!readOnly && (
                  <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={() => patch({ priceOptions: [...draft.priceOptions, blankPrice()] })} data-testid="button-add-price">
                    <Plus size={14} /> Agregar precio
                  </button>
                )}
              </div>

              {selectedId !== NEW && (
                <div className={s.muted}>
                  Versión {revision}
                  {(() => { const g = guides.find(x => x.id === selectedId); return g ? ` · Actualizada ${fmtDate(g.updatedAt)}` : ""; })()}
                </div>
              )}

              {canManage && (
                <div className={s.actions}>
                  {selectedId !== NEW && (
                    <button className={`${s.btn} ${draft.archived ? s.btnGhost : s.btnDanger}`} onClick={archiveToggle} disabled={saving} data-testid="button-archive-guide">
                      {draft.archived ? <><ArchiveRestore size={14} /> Restaurar</> : <><Archive size={14} /> Archivar</>}
                    </button>
                  )}
                  {dirty && selectedId !== NEW && (
                    <button className={`${s.btn} ${s.btnGhost}`} disabled={saving} onClick={() => { if (window.confirm(DISCARD_MSG)) { const g = guides.find(x => x.id === selectedId); if (g) load(g); } }}>
                      Descartar cambios
                    </button>
                  )}
                  <button className={`${s.btn} ${s.btnPrimary}`} onClick={() => save()} disabled={saving || (!dirty && selectedId !== NEW)} data-testid="button-save-guide">
                    {saving ? <Loader2 size={14} className={s.spin} /> : <Save size={14} />}
                    {saving ? "Guardando…" : selectedId === NEW ? "Crear guía" : "Guardar guía"}
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>
      </fieldset>
    </>
  );

  if (embedded) return <div className={s.embedded}>{content}</div>;
  return (
    <div className={s.overlay} onClick={e => { if (e.target === e.currentTarget) guardedClose(); }}>
      <div className={s.sheet} role="dialog" aria-modal="true" aria-label="Guías de llamada">{content}</div>
    </div>
  );
}
