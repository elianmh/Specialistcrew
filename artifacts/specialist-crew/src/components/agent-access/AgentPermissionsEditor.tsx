import type { AgentCardScope, AgentCrmPermission, AgentSection } from "@workspace/api-client-react";
import s from "./agentAccess.module.css";

export type PermDraft = {
  write: boolean;
  upload: boolean;
  ack: boolean;
  crm: Record<string, { read: boolean; propose: boolean }>;
};

export function draftFrom(scopes: readonly string[], crm: AgentCrmPermission[] | undefined): PermDraft {
  const map: PermDraft["crm"] = {};
  for (const p of crm ?? []) map[p.section] = { read: p.read || p.propose, propose: p.propose };
  return { write: scopes.includes("card:write"), upload: scopes.includes("card:upload"), ack: false, crm: map };
}

export function scopesOf(d: PermDraft): AgentCardScope[] {
  const out: AgentCardScope[] = ["card:read" as AgentCardScope];
  if (d.write) out.push("card:write" as AgentCardScope);
  if (d.write && d.upload) out.push("card:upload" as AgentCardScope);
  return out;
}

export function crmOf(d: PermDraft, sections: AgentSection[]): AgentCrmPermission[] {
  return sections
    .map(sec => {
      const v = d.crm[sec.section];
      const propose = !!v?.propose && sec.actions.length > 0;
      const read = !!v?.read || propose;
      return { section: sec.section, read, propose };
    })
    .filter(p => p.read || p.propose);
}

export default function AgentPermissionsEditor({
  draft, onChange, sections, canManageCrm, idPrefix,
}: {
  draft: PermDraft;
  onChange: (d: PermDraft) => void;
  sections: AgentSection[];
  canManageCrm: boolean;
  idPrefix: string;
}) {
  const setCrm = (section: string, next: { read: boolean; propose: boolean }) =>
    onChange({ ...draft, crm: { ...draft.crm, [section]: next } });

  return (
    <div className={s.scopes}>
      <div className={s.lbl}>Tarjeta digital</div>
      <label className={s.check}><input type="checkbox" checked disabled /> Leer tarjeta (siempre incluido)</label>
      <label className={s.check}>
        <input type="checkbox" checked={draft.write}
          onChange={e => onChange({ ...draft, write: e.target.checked, upload: e.target.checked ? draft.upload : false, ack: e.target.checked ? draft.ack : false })}
          data-testid={`${idPrefix}-scope-write`} />
        Permitir editar datos y links
      </label>
      <label className={`${s.check} ${!draft.write ? s.disabled : ""}`}>
        <input type="checkbox" checked={draft.upload} disabled={!draft.write}
          onChange={e => onChange({ ...draft, upload: e.target.checked })}
          data-testid={`${idPrefix}-scope-upload`} />
        Permitir subir foto y banner (requiere editar)
      </label>
      {draft.write && (
        <label className={`${s.check} ${s.ack}`}>
          <input type="checkbox" checked={draft.ack} onChange={e => onChange({ ...draft, ack: e.target.checked })} data-testid={`${idPrefix}-ack`} />
          Entiendo que los cambios del agente se publican en la tarjeta sin aprobacion por solicitud.
        </label>
      )}

      {canManageCrm && sections.length > 0 && (
        <div className={s.crmBlock} data-testid={`${idPrefix}-crm`}>
          <div className={s.lbl}>Secciones del CRM (solo propietario)</div>
          <p className={s.hint}>Leer permite consultar registros. Proponer crea solicitudes que tu debes confirmar; el agente nunca aplica cambios por si solo.</p>
          <div className={s.crmList}>
            {sections.map(sec => {
              const v = draft.crm[sec.section] ?? { read: false, propose: false };
              const canPropose = sec.actions.length > 0;
              return (
                <div key={sec.section} className={s.crmRow} data-testid={`${idPrefix}-crm-${sec.section}`}>
                  <div className={s.crmInfo}>
                    <strong>{sec.label}</strong>
                    <span className={s.hint}>
                      Recursos: {sec.resources.length ? sec.resources.join(", ") : "ninguno"}
                      {" · "}Acciones: {canPropose ? sec.actions.join(", ") : "solo lectura"}
                    </span>
                  </div>
                  <div className={s.crmToggles}>
                    <label className={s.check}>
                      <input type="checkbox" checked={v.read || v.propose} disabled={v.propose}
                        onChange={e => setCrm(sec.section, { read: e.target.checked, propose: false })}
                        data-testid={`${idPrefix}-crm-${sec.section}-read`} />
                      Leer
                    </label>
                    <label className={`${s.check} ${!canPropose ? s.disabled : ""}`}>
                      <input type="checkbox" checked={v.propose && canPropose} disabled={!canPropose}
                        onChange={e => setCrm(sec.section, { read: e.target.checked ? true : v.read, propose: e.target.checked })}
                        data-testid={`${idPrefix}-crm-${sec.section}-propose`} />
                      Proponer
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
