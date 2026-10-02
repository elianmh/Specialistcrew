import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useGetClientCompanyProfile, useUpdateClientCompanyProfile, getGetClientCompanyProfileQueryKey } from "@workspace/api-client-react";
import { SERVICES, apiErrorMessage } from "../../lib/onboarding";
import ProfileDetails from "./ProfileDetails";
import CompanyProfileForm from "./CompanyProfileForm";
import styles from "../../styles/onboarding.module.css";

export default function CompanyProfileView({ onRequest }: { onRequest: (type: string, title: string) => void }) {
  const qc = useQueryClient();
  const q = useGetClientCompanyProfile();
  const update = useUpdateClientCompanyProfile();
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const profile = q.data?.profile;

  return (
    <div data-testid="section-company-profile">
      {q.isLoading && <><div className={styles.skel} style={{ background: "#eee" }} /><div className={styles.skel} style={{ background: "#eee" }} /></>}
      {q.isError && (
        <div role="alert" data-testid="error-company-profile">
          <p className={`${styles.err} ${styles.errLight}`}>{apiErrorMessage(q.error, "No pudimos cargar el perfil de tu empresa.")}</p>
          <button className={styles.btnGhost} onClick={() => q.refetch()} data-testid="button-retry-profile">Reintentar</button>
        </div>
      )}
      {q.data && !profile && (
        <p className={`${styles.note} ${styles.noteLight}`} data-testid="empty-company-profile">
          Aun no hay perfil de empresa. Se crea al completar la invitacion que recibiste del Crew.
        </p>
      )}
      {profile && (
        <>
          {saved && !editing && <p className={styles.note} role="status" style={{ color: "#17653a", fontWeight: 600 }} data-testid="text-profile-saved">Cambios guardados. El Crew ya ve la informacion actualizada.</p>}
          {editing ? (
            <div className={styles.page} style={{ minHeight: 0, padding: 12, borderRadius: 8 }} data-testid="panel-edit-profile">
              <CompanyProfileForm
                key={profile.updatedAt ?? "p"}
                definition={profile.form}
                initialInformation={profile.information}
                initialAnswers={profile.answers}
                submitting={update.isPending}
                error={err}
                submitLabel="Guardar"
                onCancel={() => { setEditing(false); setErr(null); }}
                onSubmit={(information, answers) => {
                  setErr(null);
                  update.mutate({ data: { information, answers } }, {
                    onSuccess: (p) => {
                      qc.setQueryData(getGetClientCompanyProfileQueryKey(), { profile: p });
                      qc.invalidateQueries({ queryKey: getGetClientCompanyProfileQueryKey() });
                      setSaved(true); setEditing(false);
                    },
                    onError: (e) => setErr(apiErrorMessage(e, "No pudimos guardar los cambios. Tus datos siguen en pantalla.")),
                  });
                }}
              />
            </div>
          ) : (
            <div className={`${styles.card} ${styles.light}`}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <h3 className={styles.cardTitle} style={{ margin: 0 }}>Informacion de tu empresa</h3>
                <button className={styles.btn} onClick={() => { setSaved(false); setEditing(true); }} data-testid="button-edit-profile">Editar</button>
              </div>
              <ProfileDetails profile={profile} id="own" />
            </div>
          )}
          <p className={`${styles.note} ${styles.noteLight}`} style={{ marginTop: 10 }} data-testid="text-scope-note">
            Los intereses que marcaste no son servicios contratados. El Crew confirmara contigo el alcance de cada uno antes de empezar.
          </p>
        </>
      )}
      <div className={`${styles.card} ${styles.light}`} style={{ marginTop: 16 }}>
        <h3 className={styles.cardTitle}>Servicios que puedes solicitar</h3>
        <div className={styles.catalog}>
          {SERVICES.map(([v, l]) => (
            <div key={v} className={styles.catRow}>
              <span>{l}</span>
              <button className={styles.catBtn} onClick={() => onRequest(v, l)} data-testid={`button-request-service-${v}`}>Solicitar</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
