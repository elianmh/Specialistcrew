import { useGetClientCompanyProfile } from "@workspace/api-client-react";
import { SERVICES, apiErrorMessage } from "../../lib/onboarding";
import ProfileDetails from "./ProfileDetails";
import styles from "../../styles/onboarding.module.css";

export default function CompanyProfileView({ onRequest }: { onRequest: (type: string, title: string) => void }) {
  const q = useGetClientCompanyProfile();
  return (
    <div data-testid="section-company-profile">
      {q.isLoading && <><div className={styles.skel} style={{ background: "#eee" }} /><div className={styles.skel} style={{ background: "#eee" }} /></>}
      {q.isError && (
        <div role="alert" data-testid="error-company-profile">
          <p className={`${styles.err} ${styles.errLight}`}>{apiErrorMessage(q.error, "No pudimos cargar el perfil de tu empresa.")}</p>
          <button className={styles.btnGhost} onClick={() => q.refetch()} data-testid="button-retry-profile">Reintentar</button>
        </div>
      )}
      {q.data && !q.data.profile && (
        <p className={`${styles.note} ${styles.noteLight}`} data-testid="empty-company-profile">
          Aun no hay perfil de empresa. Se crea al completar la invitacion que recibiste del Crew.
        </p>
      )}
      {q.data?.profile && (
        <>
          <div className={`${styles.card} ${styles.light}`}>
            <h3 className={styles.cardTitle}>Informacion de tu empresa</h3>
            <ProfileDetails profile={q.data.profile} id="own" />
          </div>
          <p className={`${styles.note} ${styles.noteLight}`} data-testid="text-scope-note">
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
