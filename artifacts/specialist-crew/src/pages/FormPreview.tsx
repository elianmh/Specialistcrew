import { useEffect } from "react";
import { useParams } from "wouter";
import { useUser } from "@clerk/react";
import { useGetClientForm, getGetClientFormQueryKey } from "@workspace/api-client-react";
import Seo from "../components/Seo";
import CompanyProfileForm from "../components/onboarding/CompanyProfileForm";
import { apiErrorMessage } from "../lib/onboarding";
import styles from "../styles/onboarding.module.css";
import b from "../styles/formBuilder.module.css";

export default function FormPreview() {
  const { id = "" } = useParams<{ id: string }>();
  const { isLoaded, isSignedIn } = useUser();
  const q = useGetClientForm(id, { query: { enabled: !!id && !!isSignedIn, queryKey: getGetClientFormQueryKey(id), retry: false } });

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      const dest = window.location.pathname + window.location.search;
      window.location.replace(`${import.meta.env.BASE_URL}sign-in?redirect_url=${encodeURIComponent(dest)}`);
    }
  }, [isLoaded, isSignedIn]);

  return (
    <div className={styles.page}>
      <Seo title="Vista previa de formulario | Specialist Crew" description="Vista previa privada para administradores." path={`/formularios/${id}`} noIndex />
      <div className={styles.wrap}>
        <div className={styles.brand}>Specialist Crew</div>
        <div className={b.banner} data-testid="banner-form-preview">Vista previa de administrador. No es el formulario real del cliente: no guarda datos ni crea cuentas.</div>
        {(!isLoaded || !isSignedIn || q.isLoading) && <div data-testid="state-loading-preview"><div className={styles.skel} /><div className={styles.skel} /></div>}
        {q.isError && (
          <div className={styles.card} role="alert" data-testid="error-form-preview">
            <p className={styles.err}>{apiErrorMessage(q.error, "No pudimos cargar la plantilla. Necesitas permiso de administrador de clientes.")}</p>
            <button className={styles.btnGhost} style={{ color: "#f4f1ee" }} onClick={() => q.refetch()} data-testid="button-retry-preview">Reintentar</button>
          </div>
        )}
        {q.data && (
          <div data-testid="section-form-preview">
            <h1 className={styles.h1} data-testid="text-preview-title">{q.data.form.definition.title}</h1>
            {q.data.form.archived && <p className={styles.note} data-testid="text-preview-archived">Plantilla archivada: no aparece al crear invitaciones nuevas.</p>}
            <CompanyProfileForm key={q.data.form.updatedAt} definition={q.data.form.definition} defaultCompany="Empresa de ejemplo" preview onSubmit={() => undefined} />
          </div>
        )}
      </div>
    </div>
  );
}
