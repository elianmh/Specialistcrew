import { useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/react";
import {
  useListCallGuides,
  getListCallGuidesQueryKey,
  useSearchCallTargets,
  getSearchCallTargetsQueryKey,
  type CallTarget,
} from "@workspace/api-client-react";
import { Building2, Phone, Search, Settings2, Unlink, UserRound, Users } from "lucide-react";
import s from "./callGuides.module.css";
import c from "./callCenter.module.css";
import CallWorkspace from "./CallWorkspace";
import GuideManager from "./GuideManager";
import { errorText } from "./utils";

type Kind = "lead" | "contact";
const KIND_LABEL: Record<Kind, string> = { lead: "Oportunidad", contact: "Contacto" };
const DISCARD = "Hay respuestas de la llamada sin guardar. Cambiar de destino las descartará. ¿Continuar?";

type Props = { onDirtyChange?: (dirty: boolean) => void };

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join("") || "?";

/** Flujo de llamadas: pick an opportunity or contact, then run a structured guide on it. */
export default function CallCenter({ onDirtyChange }: Props) {
  const { user } = useUser();
  const uid = user?.id ?? "signed-out";
  const guidesQ = useListCallGuides({ query: { queryKey: [...getListCallGuidesQueryKey(), "user", user?.id ?? "signed-out"], refetchOnMount: "always" } });
  const canLeads = guidesQ.data?.canCallLeads ?? false;
  const canContacts = guidesQ.data?.canCallContacts ?? false;
  const canManage = guidesQ.data?.canManage ?? false;

  const [kind, setKind] = useState<Kind | null>(null);
  const [q, setQ] = useState("");
  const [debQ, setDebQ] = useState("");
  const [target, setTarget] = useState<CallTarget | null>(null);
  const [picking, setPicking] = useState(true);
  const [managing, setManaging] = useState(false);
  const [wsDirty, setWsDirty] = useState(false);
  const [mgrDirty, setMgrDirty] = useState(false);
  const wsDirtyRef = useRef(false);
  wsDirtyRef.current = wsDirty;

  useEffect(() => {
    if (!guidesQ.data) return;
    setKind(k => (k === "lead" && canLeads) || (k === "contact" && canContacts) ? k : canLeads ? "lead" : canContacts ? "contact" : null);
  }, [guidesQ.data, canLeads, canContacts]);

  useEffect(() => { const t = setTimeout(() => setDebQ(q.trim()), 300); return () => clearTimeout(t); }, [q]);

  const allowedKind = kind && ((kind === "lead" && canLeads) || (kind === "contact" && canContacts)) ? kind : null;
  const searchQ = useSearchCallTargets({ kind: allowedKind ?? "lead", q: debQ || undefined }, {
    query: {
      enabled: !!allowedKind && picking && !managing,
      queryKey: [...getSearchCallTargetsQueryKey({ kind: allowedKind ?? "lead", q: debQ }), "user", uid, "perm", allowedKind ?? "none"],
      staleTime: 15_000,
    },
  });

  const onDirtyRef = useRef(onDirtyChange);
  onDirtyRef.current = onDirtyChange;
  const dirty = wsDirty || mgrDirty;
  useEffect(() => { onDirtyRef.current?.(dirty); }, [dirty]);
  useEffect(() => () => { onDirtyRef.current?.(false); }, []);

  const confirmDrop = () => !wsDirtyRef.current || window.confirm(DISCARD);

  const choose = (t: CallTarget) => {
    if (target && target.kind === t.kind && target.id === t.id) { setPicking(false); return; }
    if (!confirmDrop()) return;
    setWsDirty(false);
    setTarget(t); setPicking(false); setQ("");
  };
  const unlink = () => {
    if (!confirmDrop()) return;
    setWsDirty(false);
    setTarget(null); setPicking(true);
  };
  const switchKind = (k: Kind) => { if (k === kind) return; setKind(k); setQ(""); setDebQ(""); };
  const openManager = () => { if (!confirmDrop()) return; setWsDirty(false); setManaging(true); };

  if (managing) {
    return (
      <GuideManager embedded onDirtyChange={setMgrDirty}
        onClose={() => { setMgrDirty(false); setManaging(false); void guidesQ.refetch(); }} />
    );
  }

  const noAccess = guidesQ.data && !canLeads && !canContacts;

  return (
    <div className={c.hub} data-testid="call-center">
      <div className={c.bar}>
        <div className={c.barText}>
          <div className={s.eyebrow}>CRM · Flujo de llamadas</div>
          <div className={s.title}>Llamada guiada</div>
          <div className={s.muted}>Elige a quién llamas y sigue una guía estructurada. No requiere IA.</div>
        </div>
        <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={openManager} disabled={!guidesQ.data} data-testid="button-open-guide-manager">
          <Settings2 size={14} /> {canManage ? "Administrar guías" : "Ver guías"}
        </button>
      </div>

      {guidesQ.isLoading && <div className={s.skeleton} style={{ height: 120 }} />}
      {guidesQ.isError && (
        <div className={`${s.alert} ${s.alertError}`}>
          <div>No se cargó el flujo de llamadas. {errorText(guidesQ.error)}
            <div className={s.alertActions}><button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={() => void guidesQ.refetch()}>Reintentar</button></div>
          </div>
        </div>
      )}
      {noAccess && <div className={`${s.alert} ${s.alertWarn}`}>Tu perfil no tiene acceso a oportunidades ni a contactos, así que no puedes iniciar llamadas guiadas.</div>}

      {target && (
        <div className={c.target} data-testid="panel-call-target">
          <div className={c.targetMark} aria-hidden>{initials(target.name)}</div>
          <div className={c.targetBody}>
            <div className={c.targetKind} data-testid="text-call-target-kind">{KIND_LABEL[target.kind as Kind]}</div>
            <div className={c.targetName} data-testid="text-call-target-name">{target.name}</div>
            <div className={c.targetSub}>
              {[target.company, target.opportunityName].filter(Boolean).join(" · ")}
              {target.phone
                ? <> {target.company || target.opportunityName ? " · " : ""}<a href={`tel:${target.phone}`} data-testid="link-target-phone"><Phone size={11} /> {target.phone}</a></>
                : <> {target.company || target.opportunityName ? " · " : ""}Sin teléfono registrado</>}
            </div>
          </div>
          <div className={c.targetActions}>
            <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={() => setPicking(p => !p)} data-testid="button-change-target">
              <Search size={14} /> {picking ? "Ocultar búsqueda" : "Cambiar"}
            </button>
            <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={unlink} data-testid="button-unlink-target">
              <Unlink size={14} /> Quitar
            </button>
          </div>
        </div>
      )}

      {picking && (canLeads || canContacts) && (
        <div className={c.picker} data-testid="panel-target-picker">
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <div className={c.tabs} role="tablist" aria-label="Tipo de destino">
              {canLeads && <button role="tab" aria-selected={kind === "lead"} className={c.tab} onClick={() => switchKind("lead")} data-testid="tab-target-lead"><Building2 size={12} /> Oportunidades</button>}
              {canContacts && <button role="tab" aria-selected={kind === "contact"} className={c.tab} onClick={() => switchKind("contact")} data-testid="tab-target-contact"><Users size={12} /> Contactos</button>}
            </div>
            <input className={s.input} style={{ flex: "1 1 200px", width: "auto" }} value={q} maxLength={200}
              placeholder={kind === "contact" ? "Buscar contacto por nombre, empresa o correo" : "Buscar oportunidad por nombre o empresa"}
              onChange={e => setQ(e.target.value)} data-testid="input-search-target" />
          </div>
          <div className={c.results}>
            {searchQ.isLoading && [0, 1, 2].map(i => <div key={i} className={s.skeleton} />)}
            {searchQ.isError && (
              <div className={`${s.alert} ${s.alertError}`}>{errorText(searchQ.error)}
                <button className={`${s.btn} ${s.btnGhost} ${s.btnSm}`} onClick={() => void searchQ.refetch()}>Reintentar</button>
              </div>
            )}
            {searchQ.data && searchQ.data.length === 0 && <div className={s.muted}>Sin coincidencias{debQ ? ` para "${debQ}"` : ""}.</div>}
            {searchQ.data?.map(t => {
              const current = target?.id === t.id && target.kind === t.kind;
              return (
                <button key={`${t.kind}:${t.id}`} className={`${s.listItem} ${current ? s.listItemActive : ""}`} onClick={() => choose(t)} data-testid={`button-target-${t.kind}-${t.id}`}>
                  <span className={s.listTitle} style={{ overflowWrap: "anywhere" }}>{t.name}{current ? " (actual)" : ""}</span>
                  <span className={s.listMeta}>
                    <span className={s.chip}>{t.kind === "contact" ? <UserRound size={10} /> : <Building2 size={10} />} {KIND_LABEL[t.kind as Kind]}</span>
                    {[t.company, t.opportunityName].filter(Boolean).join(" · ") || "Sin empresa"}
                  </span>
                  <span className={s.listMeta}>{t.phone || "Sin teléfono"}{t.email ? ` · ${t.email}` : ""}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {target ? (
        target.kind === "contact" ? (
          <CallWorkspace key={`contact:${target.id}`} contactId={target.id} contactName={target.name} phone={target.phone} onDirtyChange={setWsDirty} />
        ) : (
          <CallWorkspace key={`lead:${target.id}`} leadId={target.id} leadName={target.name} phone={target.phone} onDirtyChange={setWsDirty} />
        )
      ) : guidesQ.data && (canLeads || canContacts) && (
        <div className={s.empty}>
          <div className={s.emptyMark}><Phone size={22} /></div>
          <strong>Elige a quién vas a llamar</strong>
          <div>Busca {canLeads && canContacts ? "una oportunidad o un contacto" : canLeads ? "una oportunidad" : "un contacto"} para ver su historial y comenzar una guía.</div>
        </div>
      )}
    </div>
  );
}
