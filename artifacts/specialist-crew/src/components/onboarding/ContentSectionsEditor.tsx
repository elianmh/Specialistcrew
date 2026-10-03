import type { ClientContentSection } from "@workspace/api-client-react";
import { useState } from "react";
import ConfirmationDialog from "./ConfirmationDialog";
import { newSection, newTable } from "../../lib/clientForm";
import styles from "../../styles/onboarding.module.css";
import b from "../../styles/formBuilder.module.css";

function move<T>(arr: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

export default function ContentSectionsEditor({ value, onChange }: { value: ClientContentSection[]; onChange: (v: ClientContentSection[]) => void }) {
  const [removingTable, setRemovingTable] = useState<number | null>(null);
  const set = (i: number, p: Partial<ClientContentSection>) => onChange(value.map((s, k) => k === i ? { ...s, ...p } : s));
  return (
    <div data-testid="builder-content-sections">
      {removingTable !== null && <ConfirmationDialog title="Quitar tabla" description="Se quitarán esta tabla y sus filas del borrador. La plantilla guardada no cambia hasta que pulses Guardar plantilla."
        confirmLabel="Quitar tabla" onClose={() => setRemovingTable(null)} onConfirm={() => { set(removingTable, { columns: undefined, rows: undefined }); setRemovingTable(null); }} />}
      <h4 className={styles.cardTitle}>Contenido del estimado</h4>
      <p className={`${styles.note} ${styles.noteLight}`} style={{ marginBottom: 8 }}>Solo texto y tablas. No se interpreta HTML ni codigo. El prospecto lo ve despues de registrar su nombre.</p>
      {value.length === 0 && <p className={`${styles.note} ${styles.noteLight}`} data-testid="empty-content-sections">Sin secciones. Agrega la primera.</p>}
      {value.map((s, i) => {
        const cols = s.columns ?? [];
        const rows = s.rows ?? [];
        const setCols = (c: string[], r: string[][]) => set(i, { columns: c, rows: r });
        return (
          <div key={i} className={b.item} data-testid={`content-section-${i}`}>
            <label><span className={b.lbl}>Titulo de la seccion</span>
              <input className={b.input} maxLength={200} value={s.title} onChange={e => set(i, { title: e.target.value })} data-testid={`input-section-title-${i}`} /></label>
            <label style={{ display: "block", marginTop: 8 }}><span className={b.lbl}>Texto</span>
              <textarea className={b.input} rows={5} maxLength={12000} value={s.body} onChange={e => set(i, { body: e.target.value })} data-testid={`input-section-body-${i}`} /></label>
            {cols.length > 0 ? (
              <div style={{ marginTop: 8 }} data-testid={`section-table-${i}`}>
                <span className={b.lbl}>Tabla: encabezados</span>
                {cols.map((c, j) => (
                  <div key={j} className={b.row} style={{ marginBottom: 6 }}>
                    <input className={b.input} style={{ flex: 1, minWidth: 100, width: "auto" }} maxLength={150} value={c} onChange={e => setCols(cols.map((x, k) => k === j ? e.target.value : x), rows)} data-testid={`input-section-col-${i}-${j}`} />
                    <button type="button" className={b.mini} disabled={j === 0} onClick={() => setCols(move(cols, j, -1), rows.map(r => move(r, j, -1)))} data-testid={`button-section-col-${i}-${j}-up`}>Subir</button>
                    <button type="button" className={b.mini} disabled={j === cols.length - 1} onClick={() => setCols(move(cols, j, 1), rows.map(r => move(r, j, 1)))} data-testid={`button-section-col-${i}-${j}-down`}>Bajar</button>
                    <button type="button" className={b.mini} disabled={cols.length <= 1} onClick={() => setCols(cols.filter((_, k) => k !== j), rows.map(r => r.filter((_, k) => k !== j)))} data-testid={`button-section-col-remove-${i}-${j}`}>Quitar</button>
                  </div>
                ))}
                <button type="button" className={styles.btnGhost} disabled={cols.length >= 6} onClick={() => setCols([...cols, `Columna ${cols.length + 1}`], rows.map(r => [...r, ""]))} data-testid={`button-section-add-col-${i}`}>Agregar columna</button>
                <span className={b.lbl} style={{ marginTop: 10 }}>Filas</span>
                {rows.map((r, j) => (
                  <div key={j} className={b.item} data-testid={`section-row-${i}-${j}`}>
                    <div className={b.two}>
                      {r.map((cell, k) => (
                        <label key={k}><span className={b.lbl}>{cols[k] || `Columna ${k + 1}`}</span>
                          <textarea className={b.input} rows={2} maxLength={1500} value={cell} data-testid={`input-section-cell-${i}-${j}-${k}`}
                            onChange={e => set(i, { rows: rows.map((rr, a) => a === j ? rr.map((x, c) => c === k ? e.target.value : x) : rr) })} /></label>
                      ))}
                    </div>
                    <div className={b.row}>
                      <button type="button" className={b.mini} disabled={j === 0} onClick={() => set(i, { rows: move(rows, j, -1) })} data-testid={`button-section-row-${i}-${j}-up`}>Subir</button>
                      <button type="button" className={b.mini} disabled={j === rows.length - 1} onClick={() => set(i, { rows: move(rows, j, 1) })} data-testid={`button-section-row-${i}-${j}-down`}>Bajar</button>
                      <button type="button" className={b.mini} onClick={() => set(i, { rows: rows.filter((_, a) => a !== j) })} data-testid={`button-section-row-remove-${i}-${j}`}>Quitar</button>
                    </div>
                  </div>
                ))}
                <div className={b.row}>
                  <button type="button" className={styles.btnGhost} disabled={rows.length >= 50} onClick={() => set(i, { rows: [...rows, cols.map(() => "")] })} data-testid={`button-section-add-row-${i}`}>Agregar fila</button>
                  <button type="button" className={`${styles.btnGhost} ${styles.btnDanger}`} onClick={() => { if (!rows.length) set(i, { columns: undefined, rows: undefined }); else setRemovingTable(i); }} data-testid={`button-section-remove-table-${i}`}>Quitar tabla</button>
                </div>
              </div>
            ) : (
              <button type="button" className={styles.btnGhost} style={{ marginTop: 8 }} onClick={() => set(i, newTable())} data-testid={`button-section-add-table-${i}`}>Agregar tabla</button>
            )}
            <div className={b.row} style={{ marginTop: 8 }}>
              <button type="button" className={b.mini} disabled={i === 0} onClick={() => onChange(move(value, i, -1))} data-testid={`button-section-${i}-up`}>Subir</button>
              <button type="button" className={b.mini} disabled={i === value.length - 1} onClick={() => onChange(move(value, i, 1))} data-testid={`button-section-${i}-down`}>Bajar</button>
              <button type="button" className={`${styles.btnGhost} ${styles.btnDanger}`} onClick={() => onChange(value.filter((_, k) => k !== i))} data-testid={`button-section-remove-${i}`}>Eliminar seccion</button>
            </div>
          </div>
        );
      })}
      <button type="button" className={styles.btnGhost} disabled={value.length >= 30} onClick={() => onChange([...value, newSection()])} data-testid="button-add-section">Agregar seccion</button>
    </div>
  );
}
