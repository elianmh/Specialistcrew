import type { ClientContentSection, ClientCustomAnswers, ClientEstimateResponse, ClientFormDefinition } from "@workspace/api-client-react";
import CompanyProfileForm from "./CompanyProfileForm";
import styles from "../../styles/onboarding.module.css";

export function EstimateContent({ sections }: { sections: ClientContentSection[] }) {
  return (
    <div data-testid="estimate-content">
      {sections.map((s, i) => (
        <section key={i} className={`${styles.card} ${styles.estSec}`} data-testid={`estimate-section-${i}`}>
          {s.title && <h3>{s.title}</h3>}
          {s.body && <p className={styles.estBody}>{s.body}</p>}
          {s.columns && s.columns.length > 0 && (
            <>
            {s.columns.length > 2 && <p className={styles.estHint}>Desliza la tabla horizontalmente para ver todas las columnas.</p>}
            <div className={styles.estTableWrap} tabIndex={0} role="region" aria-label={s.title || `Tabla ${i + 1}`}>
              <table className={styles.estTable}>
                <thead><tr>{s.columns.map((c, j) => <th key={j} scope="col">{c}</th>)}</tr></thead>
                <tbody>{(s.rows ?? []).map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
            </>
          )}
        </section>
      ))}
    </div>
  );
}

export function formatAnswer(v: unknown): string {
  if (typeof v === "boolean") return v ? "Si" : "No";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "Sin respuesta";
  if (v === undefined || v === null || v === "") return "Sin respuesta";
  return String(v);
}

export function EstimateResponseDetails({ response, id }: { response: ClientEstimateResponse; id: string }) {
  const known = new Set(response.form.customFields.map(f => f.id));
  const extra = Object.keys(response.answers).filter(k => !known.has(k));
  return (
    <dl className={styles.dl} data-testid={`estimate-response-${id}`}>
      <div><dt>Nombre registrado</dt><dd data-testid={`text-estimate-name-${id}`}>{response.name}</dd></div>
      {response.email && <div><dt>Email verificado</dt><dd data-testid={`text-estimate-email-${id}`}>{response.email}</dd></div>}
      <div><dt>Registro</dt><dd>{new Date(response.registeredAt).toLocaleString()}</dd></div>
      <div><dt>Formulario enviado</dt><dd data-testid={`text-estimate-submitted-${id}`}>{response.submittedAt ? new Date(response.submittedAt).toLocaleString() : "Aun no lo envia"}</dd></div>
      {response.form.customFields.map(f => <div key={f.id} data-testid={`detail-estimate-${id}-${f.id}`}><dt>{f.label}</dt><dd>{formatAnswer(response.answers[f.id])}</dd></div>)}
      {extra.map(k => <div key={k}><dt>{k}</dt><dd>{formatAnswer(response.answers[k])}</dd></div>)}
    </dl>
  );
}

type Props = {
  definition: ClientFormDefinition;
  initialAnswers?: ClientCustomAnswers;
  submitting?: boolean;
  error?: string | null;
  preview?: boolean;
  hideHeading?: boolean;
  onSubmit?: (answers: ClientCustomAnswers) => void;
};

/** Estimate body (read-only text + tables) followed by the custom questions. */
export default function EstimateEntry({ definition, initialAnswers, submitting, error, preview, hideHeading, onSubmit }: Props) {
  return (
    <div data-testid="estimate-entry" style={{ minWidth: 0 }}>
      {!hideHeading && <h2 className={styles.h1} data-testid="text-estimate-title">{definition.title}</h2>}
      {definition.description.trim() && <p className={styles.lead} data-testid="text-form-description">{definition.description}</p>}
      <EstimateContent sections={definition.contentSections ?? []} />
      <CompanyProfileForm
        definition={definition} initialAnswers={initialAnswers} submitting={submitting} error={error} preview={preview}
        submitLabel={definition.submitLabel.trim() || "Enviar formulario"} hideTitle
        onSubmit={(_i, a) => onSubmit?.(a)} />
    </div>
  );
}

/** Admin previews: picks the right renderer for the template kind. */
export function DefinitionPreview({ definition, hideHeading }: { definition: ClientFormDefinition; hideHeading?: boolean }) {
  if (definition.kind === "estimate" || definition.kind === "questionnaire") return <div className={styles.corporateSheet}><EstimateEntry definition={definition} preview hideHeading={hideHeading} /></div>;
  return <div className={styles.corporateSheet}><CompanyProfileForm definition={definition} defaultCompany="Empresa de ejemplo" preview onSubmit={() => undefined} /></div>;
}
