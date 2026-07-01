import type { Metadata } from "next";
import LoginForm from "./LoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: "Sign In | Specialist Crew",
  description: "Secure access to the Specialist Crew client portal and command center.",
};

export default function LoginPage() {
  return (
    <main className={styles.loginMain}>
      <LoginForm />
    </main>
  );
}
