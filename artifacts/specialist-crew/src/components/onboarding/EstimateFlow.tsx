import { useState } from "react";
import { useUser } from "@clerk/react";
import { useAccessClientEstimate, useSubmitClientEstimate, type ClientEstimateAccess } from "@workspace/api-client-react";
import { apiErrorMessage } from "../../lib/onboarding";
import EstimateEntry, { EstimateContent, EstimateResponseDetails } from "./EstimateEntry";
import styles from "../../styles/onboarding.module.css";

/** Signed-in estimate visitor: name entry -> access -> read content + questions -> explicit submit. */
export default function EstimateFlow({ token, kind = "estimate" }: { token: string; kind?: "estimate" | "questionnaire" }) {
  const q = kind === "questionnaire";
  const { user } = useUser();
  const access = useAccessClientEstimate();
  const submit = useSubmitClientEstimate();
  const [name, setName] = useState(user?.fullName ?? "");
  const [nameErr, setNameErr] = useState("");
  const [data, setData] = useState<ClientEstimateAccess | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const enter = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) { setNameErr("Escribe tu nombre para abrir el formulario."); return; }
    setNameErr("");
    access.mutate({ data: { token, name: n } }, { onSuccess: setData });
  };

  if (!data) {
    return (
      <form className={styles.card} onSubmit={enter} noValidate data-testid="form-estimate-name">
        <h2 className={styles.cardTitle}>Paso 2: tu nombre</h2>
        <p className={styles.note} style={{ marginBottom: 10 }}>{q ? "Registra tu nombre para abrir tus preguntas. Solo las veras tu y el Crew." : "Registra tu nombre para abrir tu estimado privado. Solo lo veras tu y el Crew."}</p>
        <label htmlFor="estimate-name" className={styles.note}>Nombre completo *</label>
        <input id="estimate-name" value={name} maxLength={150} autoComplete="name" onChange={e => setName(e.target.value)} aria-invalid={!!nameErr}
          style={{ width: "100%", boxSizing: "border-box", minHeight: 44, padding: 10, borderRadius: 6, font: "inherit", marginTop: 4 }} data-testid="input-estimate-name" />
        {nameErr && <p className={styles.err} role="alert" data-testid="error-estimate-name">{nameErr}</p>}
        {access.isError && <p className={styles.err} role="alert" data-testid="error-estimate-access">{apiErrorMessage(access.error, "No pudimos abrir este enlace. Si el enlace ya fue reclamado por otra cuenta, cambia de cuenta o pide uno nuevo al Crew.")}</p>}
        <button type="submit" className={styles.btn} disabled={access.isPending} style={{ width: "100%", marginTop: 12 }} data-testid="button-open-estimate">{access.isPending ? "Abriendo..." : q ? "Abrir formulario" : "Abrir estimado"}</button>
      </form>
    );
  }

  const r = data.response;
  if (r.submittedAt) {
    return (
      <div data-testid="section-estimate-done">
        <div className={styles.card} role="status">
          <h2 className={styles.cardTitle} data-testid="text-estimate-confirmation">Formulario enviado</h2>
          <p className={styles.note}>Recibimos tus respuestas el {new Date(r.submittedAt).toLocaleString()}. El Crew te contactara. Enviar este formulario no es una aceptacion de compra ni de pago.</p>
        </div>
        <h2 className={styles.h1}>{data.form.title}</h2>
        <EstimateContent sections={data.form.contentSections ?? []} />
        <div className={styles.card}><h3 className={styles.cardTitle}>Tus respuestas</h3><EstimateResponseDetails response={r} id="own-estimate" /></div>
      </div>
    );
  }

  return (
    <EstimateEntry
      definition={data.form} initialAnswers={r.answers} submitting={submit.isPending} error={err}
      onSubmit={answers => {
        setErr(null);
        submit.mutate({ data: { token, answers } }, {
          onSuccess: setData,
          onError: e => setErr(apiErrorMessage(e, "No pudimos enviar el formulario. Revisa tu conexion e intenta de nuevo.")),
        });
      }} />
  );
}
