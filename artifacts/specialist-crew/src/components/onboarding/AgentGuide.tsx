import { useState } from "react";
import styles from "../../styles/onboarding.module.css";
import b from "../../styles/formBuilder.module.css";

const FORM_JSON = `{
  "title": "Perfil de tu restaurante",
  "description": "Tres minutos para conocer tu negocio.",
  "submitLabel": "Enviar y entrar al portal",
  "coreFields": [
    { "key": "companyName", "label": "Nombre del restaurante", "enabled": true, "required": true },
    { "key": "contactName", "label": "Persona de contacto", "enabled": true, "required": true },
    { "key": "phone", "label": "Telefono", "enabled": true, "required": false }
  ],
  "customFields": [
    { "id": "horario", "label": "Horario de atencion", "type": "text", "required": false, "options": [] }
  ]
}`;
const SNIPPETS: [string, string, string][] = [
  ["rest", "REST: crear plantilla", `curl -X POST "$SITE/api/mcp/client-forms" \\\n  -H "X-MCP-Api-Key: YOUR_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${FORM_JSON.replace(/\n\s*/g, " ")}'\n# -> { "form": {...}, "previewUrl": "https://.../formularios/FORM_ID" }`],
  ["inv", "REST: crear invitacion", `curl -X POST "$SITE/api/mcp/client-invitations" \\\n  -H "X-MCP-Api-Key: YOUR_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"email":"dueno@negocio.com","companyName":"Casa Marisol","formId":"FORM_ID"}'\n# -> { "id": "...", "token": "...", "expiresAt": "...", "url": "https://.../bienvenida#invite=..." }`],
  ["json", "JSON de plantilla", FORM_JSON],
];

export default function AgentGuide() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (id: string, text: string) => { try { await navigator.clipboard.writeText(text); setCopied(id); } catch { setCopied(null); } };
  return (
    <details className={`${styles.card} ${styles.light}`} data-testid="section-agent-guide">
      <summary style={{ cursor: "pointer", fontWeight: 700, minHeight: 32 }} data-testid="button-toggle-agent-guide">Guia para agentes y API</summary>
      <div style={{ marginTop: 10 }}>
        <p className={`${styles.note} ${styles.noteLight}`}>
          Endpoints autenticados con el encabezado <code>X-MCP-Api-Key: YOUR_API_KEY</code> (reemplaza por tu clave; aqui nunca se muestra). Esa clave es privilegiada: usala solo con agentes de confianza.
        </p>
        <ul className={`${styles.note} ${styles.noteLight}`} style={{ paddingLeft: 18, margin: "8px 0" }}>
          <li><code>GET/POST /api/mcp/client-forms</code> y <code>GET/PUT/DELETE /api/mcp/client-forms/:id</code> (DELETE archiva).</li>
          <li><code>DELETE /api/mcp/client-forms/:id/permanent</code> elimina definitivamente la plantilla, sin borrar invitaciones ni respuestas existentes.</li>
          <li>MCP: <code>list_client_forms</code>, <code>get_client_form</code>, <code>create_client_form</code>, <code>update_client_form</code>, <code>archive_client_form</code> y <code>delete_client_form</code>. Usa el ID devuelto por la lista; solicita confirmación antes de eliminar.</li>
          <li><code>POST /api/mcp/client-invitations</code> con <code>{"{email, companyName, formId?}"}</code> devuelve <code>{"{id, token, expiresAt, url}"}</code>.</li>
          <li>MCP remoto en <code>/api/mcp-remote</code>: list_client_forms, create_client_form, update_client_form, archive_client_form, create_client_invitation.</li>
        </ul>
        <p className={`${styles.note} ${styles.noteLight}`} data-testid="text-agent-flow">
          Flujo: el agente guarda la plantilla y recibe <strong>previewUrl</strong> (solo admin, requiere sesion). Luego crea la invitacion atada al email y entrega la <strong>url</strong> al dueno. No se envian emails automaticamente.
        </p>
        {SNIPPETS.map(([id, title, code]) => (
          <div key={id}>
            <div className={b.row} style={{ justifyContent: "space-between", marginTop: 8 }}>
              <strong style={{ fontSize: ".85rem" }}>{title}</strong>
              <button type="button" className={styles.btnGhost} onClick={() => copy(id, code)} data-testid={`button-copy-agent-${id}`}>{copied === id ? "Copiado" : "Copiar"}</button>
            </div>
            <pre className={b.code} data-testid={`code-agent-${id}`}>{code}</pre>
          </div>
        ))}
      </div>
    </details>
  );
}
