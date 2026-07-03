import { useEffect, useRef, useState } from "react";
import { MessageSquare, Tag, StickyNote, Paperclip, CheckSquare, Phone, IdCard } from "lucide-react";
import styles from "../styles/pipeline.module.css";

type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  company: string | null;
  source: string;
  stage: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

const STAGES: { id: string; label: string }[] = [
  { id: "NEW", label: "Nuevos" },
  { id: "CONTACTED", label: "Contactados" },
  { id: "QUALIFIED", label: "Calificados" },
  { id: "WON", label: "Ganados" },
  { id: "LOST", label: "Perdidos" },
];

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
  } catch {
    return "";
  }
}

function SourceBadge({ source }: { source: string }) {
  return (
    <span className={`${styles.sourceBadge} ${source === "ADVERTISING" ? styles.sourceAds : styles.sourceManual}`}>
      {source === "ADVERTISING" ? "Publicidad" : "Manual"}
    </span>
  );
}

function ContactPopover({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  return (
    <div className={styles.contactPopover} ref={ref} onClick={(e) => e.stopPropagation()}>
      <div className={styles.contactPopoverTitle}>Campos de contacto</div>
      <div className={styles.contactField}>
        <span className={styles.contactFieldLabel}>Nombre</span>
        <span className={styles.contactFieldValue}>{lead.name}</span>
      </div>
      <div className={styles.contactField}>
        <span className={styles.contactFieldLabel}>Email</span>
        <span className={styles.contactFieldValue}>{lead.email || "—"}</span>
      </div>
      <div className={styles.contactField}>
        <span className={styles.contactFieldLabel}>Teléfono</span>
        <span className={styles.contactFieldValue}>{lead.phone || "—"}</span>
      </div>
      <div className={styles.contactField}>
        <span className={styles.contactFieldLabel}>Empresa</span>
        <span className={styles.contactFieldValue}>{lead.company || "—"}</span>
      </div>
      <div className={styles.contactField}>
        <span className={styles.contactFieldLabel}>Origen</span>
        <span className={styles.contactFieldValue}>{lead.source === "ADVERTISING" ? "Publicidad" : "Manual"}</span>
      </div>
    </div>
  );
}

function LeadCard({
  lead,
  onOpen,
  onDragStart,
}: {
  lead: Lead;
  onOpen: () => void;
  onDragStart: (e: React.DragEvent, id: string) => void;
}) {
  const [showContact, setShowContact] = useState(false);

  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <div
      className={styles.leadCard}
      draggable
      onDragStart={(e) => onDragStart(e, lead.id)}
      onClick={onOpen}
    >
      <div className={styles.leadCardHeader}>
        <span className={styles.leadName}>{lead.name}</span>
        <div className={styles.contactWrap}>
          <button
            type="button"
            className={styles.contactBtn}
            title="Campos de contacto"
            onClick={(e) => {
              stop(e);
              setShowContact((v) => !v);
            }}
          >
            <IdCard size={15} />
          </button>
          {showContact && <ContactPopover lead={lead} onClose={() => setShowContact(false)} />}
        </div>
      </div>

      {lead.company && <div className={styles.leadCompany}>{lead.company}</div>}

      <div className={styles.leadIconBar}>
        <button type="button" className={styles.iconBtn} title="Mensaje" onClick={stop}>
          <MessageSquare size={15} />
        </button>
        <button type="button" className={styles.iconBtn} title="Etiquetas" onClick={stop}>
          <Tag size={15} />
        </button>
        <button type="button" className={styles.iconBtn} title="Nota" onClick={stop}>
          <StickyNote size={15} />
        </button>
        <button type="button" className={styles.iconBtn} title="Archivo" onClick={stop}>
          <Paperclip size={15} />
        </button>
        <button type="button" className={styles.iconBtn} title="Checklist" onClick={stop}>
          <CheckSquare size={15} />
        </button>
        {lead.phone ? (
          <a
            className={styles.iconBtn}
            title="Llamar"
            href={`tel:${lead.phone}`}
            onClick={stop}
          >
            <Phone size={15} />
          </a>
        ) : (
          <button type="button" className={styles.iconBtn} title="Llamar" onClick={stop} disabled>
            <Phone size={15} />
          </button>
        )}
      </div>
    </div>
  );
}

function LeadDetailModal({
  lead,
  onClose,
  onSave,
  onDelete,
}: {
  lead: Lead;
  onClose: () => void;
  onSave: (updates: Partial<Lead>) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    name: lead.name,
    email: lead.email || "",
    phone: lead.phone || "",
    company: lead.company || "",
    notes: lead.notes || "",
    stage: lead.stage,
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSave(form);
    setSaving(false);
    onClose();
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>Detalle del cliente</h3>
          <button className={styles.modalClose} onClick={onClose}>×</button>
        </div>

        <div className={styles.modalBody}>
          <label className={styles.fieldLabel}>Nombre</label>
          <input
            className={styles.fieldInput}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />

          <label className={styles.fieldLabel}>Email</label>
          <input
            className={styles.fieldInput}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          <label className={styles.fieldLabel}>Teléfono</label>
          <input
            className={styles.fieldInput}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />

          <label className={styles.fieldLabel}>Empresa</label>
          <input
            className={styles.fieldInput}
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
          />

          <label className={styles.fieldLabel}>Etapa</label>
          <select
            className={styles.fieldInput}
            value={form.stage}
            onChange={(e) => setForm({ ...form, stage: e.target.value })}
          >
            {STAGES.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>

          <label className={styles.fieldLabel}>Notas</label>
          <textarea
            className={styles.fieldTextarea}
            rows={4}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />

          <div className={styles.modalMetaRow}>
            <span>Origen: <SourceBadge source={lead.source} /></span>
            <span className={styles.leadDate}>Creado {formatDate(lead.createdAt)}</span>
          </div>
        </div>

        <div className={styles.modalFooter}>
          <button className={styles.btnDanger} onClick={onDelete}>Eliminar</button>
          <div className={styles.modalFooterRight}>
            <button className={styles.btnSecondary} onClick={onClose}>Cancelar</button>
            <button className={styles.btnPrimary} onClick={handleSave} disabled={saving}>
              {saving ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddLeadModal({ onClose, onCreate }: { onClose: () => void; onCreate: (data: Partial<Lead>) => Promise<void> }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", company: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleCreate = async () => {
    if (!form.name.trim()) {
      setError("El nombre es requerido");
      return;
    }
    setSaving(true);
    await onCreate(form);
    setSaving(false);
    onClose();
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>Agregar cliente</h3>
          <button className={styles.modalClose} onClick={onClose}>×</button>
        </div>

        <div className={styles.modalBody}>
          <label className={styles.fieldLabel}>Nombre *</label>
          <input
            className={styles.fieldInput}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Nombre del cliente"
          />

          <label className={styles.fieldLabel}>Email</label>
          <input
            className={styles.fieldInput}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />

          <label className={styles.fieldLabel}>Teléfono</label>
          <input
            className={styles.fieldInput}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />

          <label className={styles.fieldLabel}>Empresa</label>
          <input
            className={styles.fieldInput}
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
          />

          <label className={styles.fieldLabel}>Notas</label>
          <textarea
            className={styles.fieldTextarea}
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />

          {error && <div className={styles.formError}>{error}</div>}
        </div>

        <div className={styles.modalFooter}>
          <div className={styles.modalFooterRight}>
            <button className={styles.btnSecondary} onClick={onClose}>Cancelar</button>
            <button className={styles.btnPrimary} onClick={handleCreate} disabled={saving}>
              {saving ? "Agregando..." : "Agregar cliente"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminPipeline() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);

  const fetchLeads = () => {
    fetch("/api/admin/leads", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setLeads(data.leads || []))
      .catch(() => setLeads([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const updateLead = async (id: string, updates: Partial<Lead>) => {
    await fetch(`/api/admin/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(updates),
    });
    fetchLeads();
  };

  const deleteLead = async (id: string) => {
    await fetch(`/api/admin/leads/${id}`, { method: "DELETE", credentials: "include" });
    fetchLeads();
    setSelectedLead(null);
  };

  const createLead = async (data: Partial<Lead>) => {
    await fetch("/api/admin/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(data),
    });
    fetchLeads();
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("text/plain", id);
  };

  const handleDrop = (e: React.DragEvent, stage: string) => {
    e.preventDefault();
    setDragOverStage(null);
    const id = e.dataTransfer.getData("text/plain");
    if (id) updateLead(id, { stage });
  };

  return (
    <>
      <header className={styles.topbar}>
        <h1>Pipeline de clientes</h1>
        <div className={styles.topbarActions}>
          <button className={styles.btnPrimary} onClick={() => setShowAddModal(true)}>+ Agregar cliente</button>
        </div>
      </header>

      <div className={styles.board}>
        {loading ? (
          <div className={styles.emptyState}>Cargando...</div>
        ) : (
          STAGES.map((stage) => {
            const stageLeads = leads.filter((l) => l.stage === stage.id);
            return (
              <div
                key={stage.id}
                className={`${styles.column} ${dragOverStage === stage.id ? styles.columnDragOver : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage.id);
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => handleDrop(e, stage.id)}
              >
                <div className={styles.columnHeader}>
                  <span className={styles.columnTitle}>{stage.label}</span>
                  <span className={styles.columnCount}>{stageLeads.length}</span>
                </div>
                <div className={styles.columnBody}>
                  {stageLeads.length === 0 ? (
                    <div className={styles.columnEmpty}>Sin clientes</div>
                  ) : (
                    stageLeads.map((lead) => (
                      <LeadCard
                        key={lead.id}
                        lead={lead}
                        onOpen={() => setSelectedLead(lead)}
                        onDragStart={handleDragStart}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {selectedLead && (
        <LeadDetailModal
          lead={selectedLead}
          onClose={() => setSelectedLead(null)}
          onSave={(updates) => updateLead(selectedLead.id, updates)}
          onDelete={() => deleteLead(selectedLead.id)}
        />
      )}

      {showAddModal && (
        <AddLeadModal onClose={() => setShowAddModal(false)} onCreate={createLead} />
      )}
    </>
  );
}
