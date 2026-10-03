import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styles from "../../styles/onboarding.module.css";
import modal from "../../styles/confirmationDialog.module.css";

export default function ConfirmationDialog({ title, description, confirmLabel, pending = false, onConfirm, onClose }: {
  title: string; description: string; confirmLabel: string; pending?: boolean;
  onConfirm: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog ref={ref} className={modal.dialog} aria-labelledby="form-confirm-title"
      aria-describedby="form-confirm-description" data-testid="dialog-confirm-action"
      onCancel={e => { e.preventDefault(); if (!pending) onClose(); }}>
      <h2 id="form-confirm-title">{title}</h2>
      <p id="form-confirm-description">{description}</p>
      <div className={modal.actions}>
        <button type="button" autoFocus className={styles.btnGhost} disabled={pending} onClick={onClose} data-testid="button-cancel-action">Cancelar</button>
        <button type="button" className={styles.btn} disabled={pending} onClick={onConfirm} data-testid="button-confirm-action">{pending ? "Procesando..." : confirmLabel}</button>
      </div>
    </dialog>, document.body,
  );
}