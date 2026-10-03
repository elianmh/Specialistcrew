import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { SignIn, SignUp, useUser, useClerk } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCheckClientInvitation, useCompleteClientOnboarding, useStartClientOnboarding, getGetClientCompanyProfileQueryKey,
  type ClientInvitationPreview, type ClientCustomAnswers,
} from "@workspace/api-client-react";
import Seo from "../components/Seo";
import EstimateFlow from "../components/onboarding/EstimateFlow";
import CompanyProfileForm from "../components/onboarding/CompanyProfileForm";
import { apiErrorMessage } from "../lib/onboarding";
import styles from "../styles/onboarding.module.css";

function readToken(): string | null {
  const m = /(?:^#|&)invite=([^&]*)/.exec(window.location.hash);
  if (m) {
    let token: string;
    try { token = decodeURIComponent(m[1]); } catch { token = "invalid"; }
    if (!/^[a-f0-9]{64}$/.test(token)) {
      try { sessionStorage.removeItem("sc_client_invitation"); } catch {}
      return token || "invalid";
    }
    // Clerk's supported hash router needs the fragment for its own auth steps.
    // Keep the invitation only for this browser tab during sign-up/OAuth.
    try { sessionStorage.setItem("sc_client_invitation", token); } catch {}
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return token;
  }
  try { return sessionStorage.getItem("sc_client_invitation"); } catch { return null; }
}

export default function Bienvenida() {
  const [token] = useState(readToken);
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  const check = useCheckClientInvitation();
  const complete = useCompleteClientOnboarding();
  const start = useStartClientOnboarding({ mutation: {
    retry: (count, error) => {
      const status = (error as { status?: number } | null)?.status;
      return count < 2 && (status === undefined || status >= 500);
    },
  } });
  const [preview, setPreview] = useState<ClientInvitationPreview | null>(null);
  const [mode, setMode] = useState<"signup" | "signin">(() => new URLSearchParams(window.location.search).get("auth") === "signin" ? "signin" : "signup");
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [privateFormOwner, setPrivateFormOwner] = useState<string | null>(null);
  const started = useRef(false);
  const accountTracked = useRef<string | null>(null);
  const base = import.meta.env.BASE_URL;
  const returnUrl = `${base}bienvenida#invite=${token ?? ""}`;

  useEffect(() => {
    let m = document.head.querySelector<HTMLMetaElement>('meta[name="referrer"]');
    if (!m) { m = document.createElement("meta"); m.name = "referrer"; document.head.appendChild(m); }
    m.content = "no-referrer";
  }, []);

  useEffect(() => {
    if (!token || !/^[a-f0-9]{64}$/.test(token) || started.current) return;
    started.current = true;
    check.mutate({ data: { token } }, { onSuccess: setPreview });
  }, [token, check]);

  const generic = preview?.kind === "estimate" || preview?.kind === "questionnaire";
  useEffect(() => {
    if (!token || !preview || generic || !isSignedIn || !user || accountTracked.current === user.id) return;
    accountTracked.current = user.id;
    start.mutate({ data: { token } }, { onSuccess: () => setPrivateFormOwner(user.id) });
  }, [token, preview, isSignedIn, user, start]);

  const submit = (information: Parameters<typeof complete.mutate>[0]["data"]["information"], answers: ClientCustomAnswers) => {
    if (!token) return;
    setSubmitErr(null);
    complete.mutate({ data: { token, information, answers } }, {
      onSuccess: async () => {
        try { sessionStorage.removeItem("sc_client_invitation"); } catch {}
        await qc.invalidateQueries({ queryKey: getGetClientCompanyProfileQueryKey() });
        setLocation("/portal");
      },
      onError: (e) => setSubmitErr(apiErrorMessage(e, "No pudimos guardar tu perfil. Revisa los datos e intenta de nuevo.")),
    });
  };

  const isEstimate = generic;
  const isQuestions = preview?.kind === "questionnaire";
  const sharedLink = isEstimate && (preview?.shared ?? preview?.emailHint === "tu correo verificado");
  let body;
  if (!token) {
    body = <Notice title="Falta tu invitacion" text="Abre el enlace completo que te envio Specialist Crew. Si lo perdiste, pide uno nuevo." id="missing" />;
  } else if (!/^[a-f0-9]{64}$/.test(token)) {
    body = <Notice title="Invitación no válida" text="Este enlace está incompleto o mal formado. Abre el enlace completo que te envió Specialist Crew o solicita uno nuevo." id="invalid" />;
  } else if (check.isPending || (!preview && !check.isError)) {
    body = <div data-testid="state-checking"><div className={styles.skel} /><div className={styles.skel} /></div>;
  } else if (check.isError) {
    body = <Notice title="Invitacion no valida" text={apiErrorMessage(check.error, "Esta invitacion es invalida, vencio o fue revocada. Pide una nueva al Crew.")} id="invalid" />;
  } else if (preview) {
    body = (
      <>
        <h1 className={styles.h1} data-testid="text-welcome-company">{isQuestions ? `Preguntas para ${preview.companyName}` : isEstimate ? `Estimado para ${preview.companyName}` : `Bienvenido, ${preview.companyName}`}</h1>
        <p className={styles.lead}>
          {isEstimate
            ? (sharedLink
              ? `Enlace vigente hasta ${new Date(preview.expiresAt).toLocaleDateString()}. Sin email previo: se asocia a la primera cuenta verificada que lo abra y, despues, solo esa cuenta podra acceder.`
              : `Enlace privado para ${preview.emailHint}, vigente hasta ${new Date(preview.expiresAt).toLocaleDateString()}. Inicia sesion con el correo invitado para abrirlo.`)
            : (sharedLink
              ? `Invitacion vigente hasta ${new Date(preview.expiresAt).toLocaleDateString()}. Sin email previo: se asocia a la primera cuenta verificada que la abra; despues solo esa cuenta podra acceder.`
              : `Invitacion para ${preview.emailHint}, vigente hasta ${new Date(preview.expiresAt).toLocaleDateString()}. Cuentanos de tu negocio para que el Crew coordine marketing, web e IA contigo.`)}
        </p>
        {!isEstimate && isSignedIn && start.isError && (
          <div role="alert" data-testid="error-start-onboarding">
            <p className={styles.err}>{apiErrorMessage(start.error, "No pudimos confirmar tu acceso a esta invitación.")}</p>
            <button type="button" className={styles.btnGhost}
              onClick={() => start.mutate({ data: { token: token! } }, { onSuccess: () => setPrivateFormOwner(user!.id) })} data-testid="button-retry-start">Reintentar verificación</button>
          </div>
        )}
        {!isLoaded ? <div className={styles.skel} /> : !isSignedIn ? (
          <div className={styles.card} data-testid="section-auth">
            <h2 className={styles.cardTitle}>Paso 1: tu cuenta</h2>
            <p className={styles.note} style={{ marginBottom: 12 }}>{sharedLink ? "Registra tu email verificado: este enlace quedara asociado a tu cuenta." : "Usa el email al que llego la invitacion."}</p>
            <div style={{ display: "flex", justifyContent: "center", overflowX: "auto" }}>
              {mode === "signup"
                ? <SignUp routing="hash" forceRedirectUrl={returnUrl} signInUrl={`${base}bienvenida?auth=signin#invite=${token}`} />
                : <SignIn routing="hash" forceRedirectUrl={returnUrl} signUpUrl={`${base}bienvenida?auth=signup#invite=${token}`} />}
            </div>
            <button className={styles.btnGhost} style={{ marginTop: 12 }}
              onClick={() => {
                window.history.replaceState(null, "", window.location.pathname);
                setMode(mode === "signup" ? "signin" : "signup");
              }} data-testid="button-toggle-auth">
              {mode === "signup" ? "Ya tengo cuenta, iniciar sesion" : "Crear cuenta nueva"}
            </button>
          </div>
        ) : (
          <>
            <div className={styles.card} style={{ marginBottom: 12 }}>
              <p className={styles.note} data-testid="text-signed-in-email">Sesión: {user?.primaryEmailAddress?.emailAddress}. {sharedLink ? "Este enlace se asociara a esta cuenta y, despues, solo ella podra abrirlo." : "Usa el correo invitado para completar el registro."}</p>
              <button type="button" className={styles.btnGhost} style={{ marginTop: 8 }}
                data-testid="button-change-account" onClick={() => signOut({ redirectUrl: returnUrl })}>Cambiar de cuenta</button>
            </div>
            {isEstimate ? <EstimateFlow key={user?.id} token={token!} kind={preview.kind === "questionnaire" ? "questionnaire" : "estimate"} /> : <>
            {start.isPending && <div className={styles.skel} data-testid="state-starting" />}
            {start.isSuccess && start.data?.form && privateFormOwner === user?.id && <>
              <p className={styles.note} style={{ marginBottom: 12 }} data-testid="text-step-profile">Paso 2: perfil de tu empresa. Se guarda al enviar todo el formulario.</p>
              <CompanyProfileForm definition={start.data.form} defaultCompany={preview.companyName} submitting={complete.isPending} error={submitErr} onSubmit={submit} />
            </>}
            </>}
          </>
        )}
      </>
    );
  }

  return (
    <div className={`${styles.page} ${styles.corporatePage}`}>
      <Seo title="Bienvenida | Specialist Crew" description="Invitacion privada de Specialist Crew." path="/bienvenida" noIndex />
      <div className={styles.wrap}>
        <div className={styles.brand}>Specialist Crew</div>
        {body}
      </div>
    </div>
  );
}

function Notice({ title, text, id }: { title: string; text: string; id: string }) {
  return (
    <div className={styles.card} role="alert" data-testid={`state-${id}`}>
      <h1 className={styles.h1}>{title}</h1>
      <p className={styles.lead} style={{ margin: 0 }}>{text}</p>
    </div>
  );
}
