import FormTemplateManager from "./FormTemplateManager";
import InvitationManager from "./InvitationManager";
import styles from "../../styles/onboarding.module.css";

export default function FormsAdminView({ onProfilesChanged }: { onProfilesChanged?: () => void }) {
  return (
    <div style={{ minWidth: 0, maxWidth: 960 }} data-testid="view-forms">
      <div className={`${styles.card} ${styles.light}`}>
        <h2 className={styles.cardTitle} style={{ margin: 0 }}>Formularios</h2>
        <p className={`${styles.note} ${styles.noteLight}`} style={{ marginTop: 6 }}>
          Crea plantillas, invita a negocios y sigue cada formulario: si fue enviado, abierto, iniciado o completado. Las invitaciones creadas por agentes aparecen aqui tambien.
        </p>
      </div>
      <InvitationManager onProfilesChanged={onProfilesChanged} />
      <FormTemplateManager />
    </div>
  );
}
