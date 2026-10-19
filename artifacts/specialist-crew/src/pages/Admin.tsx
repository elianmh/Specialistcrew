import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useUpload } from "@workspace/object-storage-web";
import { CardPreview, type CardPreviewData } from "../components/CardPreview";
import AgentAccessManager from "../components/agent-access/AgentAccessManager";
import { useLocation } from "wouter";
import { useUser, useClerk } from "@clerk/react";
import { ResizeHandle, usePaneWidth } from "@/components/admin-layout/ResizeHandle";

const NAV_W_DEFAULT = 190;
const NAV_W_MIN = 64;
const NAV_W_MAX = 320;
const NAV_ICON_ONLY_BELOW = 132;
import {
  Activity,
  BarChart3,
  BriefcaseBusiness,
  BookOpen,
  Bot,
  CircleHelp,
  Contact,
  CreditCard,
  FileText,
  FolderKanban,
  LogOut,
  Megaphone,
  PanelLeftClose,
  PanelRightClose,
  PanelRightOpen,
  PhoneCall,
  Receipt,
  RefreshCw,
  UserCog,
} from "lucide-react";
import styles from "../styles/admin.module.css";
import FormsAdminView from "../components/onboarding/FormsAdminView";
import CallWorkspace from "../components/call-guides/CallWorkspace";
import GuideManager from "../components/call-guides/GuideManager";
import CallCenter from "../components/call-guides/CallCenter";
import AgencyAssistant from "../components/agency-assistant/AgencyAssistant";
import { AssistantUnreadBadge } from "../components/agency-assistant/parts";
import cgStyles from "../components/call-guides/callGuides.module.css";

/* ── Types ─────────────────────────────────────── */
type Task = { id: string; title: string; completed: boolean };
type Project = { id: string; title: string; tasks: Task[] };
type UserRecord = {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  chats: { id: string }[];
  projects: Project[];
};
type Lead = {
  id: string; name: string; email: string | null; phone: string | null;
  company: string | null; opportunityName: string | null;
  service: string | null; notes: string | null; budget: string | null;
  timeframe: string | null; value: string; status: string;
  stage: string; source: string; tags: string; customFields: string;
  createdAt: string; updatedAt: string;
};
type LeadActivity = {
  id: string; leadId: string; event: string;
  field: string | null; oldValue: string | null; newValue: string | null;
  actorId: string | null; actorName: string | null;
  createdAt: string;
};
type GlobalLeadActivity = LeadActivity & { leadName: string | null };
type Invoice = {
  id: string; clientName: string; clientEmail: string | null;
  title: string; amount: string; currency: string; status: string;
  dueDate: string | null; notes: string | null; userId: string | null; createdAt: string;
};
type PortfolioItem = {
  id: string; title: string; description: string; url: string; imageUrl: string;
  videoUrl: string; category: string; tags: string; featured: boolean; active: boolean;
  status: string; sortOrder: string;
};

type MetaAdsResult = {
  id: string; sector: string; reach: string; impressions: string;
  clicks: string; ctr: string; conversions: string; spend: string;
  imageUrl: string; sortOrder: number; createdAt: string;
};

type AdminProfile = { id: string; email: string; name: string; role: string; active: boolean; permissions: string[] };
type TeamUser = { id: string; clerkId: string; email: string; name: string; role: string; active: boolean; permissions: string[]; isOwner: boolean; createdAt: string };
type AuditEntry = { id: string; actorId: string | null; actorName: string | null; actorEmail: string | null; action: string; method: string; path: string; details: string | null; createdAt: string };

const STAGES = ["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"] as const;
const STAGE_LABELS: Record<string, string> = {
  NEW: "New", CONTACTED: "Contacted", QUALIFIED: "Qualified", WON: "Won", LOST: "Lost",
};
const STAGE_PILL: Record<string, string> = {
  NEW: styles.pillNew, CONTACTED: styles.pillContacted,
  QUALIFIED: styles.pillQualified, WON: styles.pillWon, LOST: styles.pillLost,
};
const STAGE_SELECT: Record<string, string> = {
  NEW: styles.stageSelectNEW, CONTACTED: styles.stageSelectCONTACTED,
  QUALIFIED: styles.stageSelectQUALIFIED, WON: styles.stageSelectWON, LOST: styles.stageSelectLOST,
};
const TF_LABELS: Record<string, string> = {
  ASAP: "ASAP", "1_MONTH": "1 mo", "3_MONTHS": "1–3 mo",
  "6_MONTHS": "3–6 mo", FLEXIBLE: "Flexible",
};

/* ── Card customization ─────────────────────────── */
type CardLayout = "default" | "compact" | "unlabeled";
type CardPrefs  = { layout: CardLayout; visible: string[] };

const CARD_FIELDS: { id: string; label: string; group: "contact"|"opportunity"|"other"; defaultOn: boolean }[] = [
  { id: "opportunityName", label: "Opportunity name", group: "opportunity", defaultOn: true  },
  { id: "company",         label: "Business name",    group: "contact",     defaultOn: true  },
  { id: "source",          label: "Source",           group: "opportunity", defaultOn: true  },
  { id: "value",           label: "Value",            group: "opportunity", defaultOn: true  },
  { id: "service",         label: "Service",          group: "opportunity", defaultOn: false },
  { id: "tags",            label: "Tags",             group: "opportunity", defaultOn: true  },
  { id: "email",           label: "Email",            group: "contact",     defaultOn: true  },
  { id: "phone",           label: "Phone",            group: "contact",     defaultOn: false },
  { id: "budget",          label: "Budget",           group: "other",       defaultOn: false },
  { id: "notes",           label: "Notes (preview)",  group: "other",       defaultOn: false },
  { id: "date",            label: "Date added",       group: "other",       defaultOn: true  },
  { id: "updatedAt",       label: "Last updated",     group: "other",       defaultOn: true  },
];

const DEFAULT_CARD_PREFS: CardPrefs = {
  layout:  "default",
  visible: CARD_FIELDS.filter(f => f.defaultOn).map(f => f.id),
};

function loadCardPrefs(): CardPrefs {
  try {
    const raw = localStorage.getItem("sc_card_prefs");
    if (raw) return { ...DEFAULT_CARD_PREFS, ...JSON.parse(raw) };
  } catch {}
  return DEFAULT_CARD_PREFS;
}

function saveCardPrefs(p: CardPrefs) {
  localStorage.setItem("sc_card_prefs", JSON.stringify(p));
}

/* ── Card preview (live preview in customize panel) ─ */
function LeadCardPreview({ prefs }: { prefs: CardPrefs }) {
  const demo = {
    name: "John Doe", opportunityName: "AI Chatbot + Landing Page",
    company: "Tech Innovators Inc.", source: "FORM", value: "5000",
    service: "AI Development", tags: "ai, urgent", email: "john@example.com",
    phone: "+1 555-1234", budget: "$5,000", notes: "Looking for fast turnaround.",
  };
  const src = SOURCE_META["FORM"];
  const vis = (id: string) => prefs.visible.includes(id);
  const compact = prefs.layout === "compact";
  const unlabeled = prefs.layout === "unlabeled";

  return (
    <div className={`${styles.cardPreview} ${compact ? styles.cardPreviewCompact : ""}`}>
      {/* Always-visible top row */}
      <div className={styles.kanbanCardTop} style={{ marginBottom: compact ? 3 : 6 }}>
        <div className={styles.kanbanCardAvatar} style={{ width: compact ? 22 : 26, height: compact ? 22 : 26, fontSize: compact ? "0.6rem" : "0.7rem" }}>J</div>
        {vis("source") && (
          <span className={styles.kanbanCardSrc} style={{ background: src.color + "22", color: src.color, fontSize: compact ? "0.55rem" : "0.62rem" }}>
            {src.label}
          </span>
        )}
      </div>
      <div className={styles.kanbanCardName} style={{ fontSize: compact ? "0.76rem" : "0.84rem", marginBottom: compact ? 2 : 4 }}>
        {demo.name}
      </div>
      {vis("opportunityName") && (
        <div className={`${styles.kanbanCardOppty} ${unlabeled ? "" : ""}`} style={{ fontSize: compact ? "0.68rem" : "0.76rem" }}>
          {!unlabeled && <span style={{ color: "#9ca3af", fontSize: "0.6rem", display: "block" }}>Opportunity</span>}
          {demo.opportunityName}
        </div>
      )}
      {vis("company") && (
        <div style={{ fontSize: compact ? "0.68rem" : "0.72rem", color: "#6b7280" }}>
          {!unlabeled && <span style={{ fontSize: "0.6rem", color: "#d1d5db" }}>Business: </span>}
          {demo.company}
        </div>
      )}
      {vis("value") && (
        <div style={{ fontSize: compact ? "0.75rem" : "0.82rem", fontWeight: 700, color: "#16a34a" }}>
          {!unlabeled && <span style={{ fontSize: "0.6rem", color: "#9ca3af", fontWeight: 400 }}>Value: </span>}
          ${Number(demo.value).toLocaleString()}
        </div>
      )}
      {vis("service") && (
        <div style={{ fontSize: compact ? "0.64rem" : "0.72rem", color: "#9ca3af" }}>
          {!unlabeled && <span style={{ fontSize: "0.6rem", color: "#d1d5db" }}>Service: </span>}
          {demo.service}
        </div>
      )}
      {vis("tags") && (
        <div className={styles.kanbanCardTags} style={{ gap: compact ? 2 : 4 }}>
          {["ai", "urgent"].map(t => <span key={t} className={styles.kanbanCardTag} style={{ fontSize: compact ? "0.55rem" : "0.62rem" }}>{t}</span>)}
        </div>
      )}
      {vis("budget") && (
        <div style={{ fontSize: "0.68rem", color: "#9ca3af" }}>
          {!unlabeled && <span style={{ fontSize: "0.6rem", color: "#d1d5db" }}>Budget: </span>}
          {demo.budget}
        </div>
      )}
      {vis("notes") && (
        <div style={{ fontSize: "0.65rem", color: "#9ca3af", fontStyle: "italic" }}>
          {demo.notes}
        </div>
      )}
      {(vis("date") || vis("email") || vis("phone")) && (
        <div className={styles.kanbanCardFooter} style={{ marginTop: compact ? 3 : 5, gap: compact ? 4 : 6 }}>
          {vis("date") && <span className={styles.kanbanCardDate} style={{ fontSize: compact ? "0.6rem" : "0.68rem" }}>Jul 29</span>}
          {vis("email") && <span className={styles.kanbanCardEmail} style={{ fontSize: compact ? "0.6rem" : "0.68rem" }}>{demo.email}</span>}
          {vis("phone") && <span style={{ fontSize: compact ? "0.6rem" : "0.68rem", color: "#9ca3af" }}>{demo.phone}</span>}
        </div>
      )}
    </div>
  );
}

/* ── Customize panel (slide-in from right) ──────── */
function CardCustomizePanel({
  prefs, onChange, onClose,
}: { prefs: CardPrefs; onChange: (p: CardPrefs) => void; onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  const toggle = (id: string) => {
    const next = prefs.visible.includes(id)
      ? prefs.visible.filter(v => v !== id)
      : [...prefs.visible, id];
    onChange({ ...prefs, visible: next });
  };

  const filtered = CARD_FIELDS.filter(f =>
    !search || f.label.toLowerCase().includes(search.toLowerCase())
  );

  const groups = [
    { key: "opportunity", label: "Opportunity details" },
    { key: "contact",     label: "Contact details" },
    { key: "other",       label: "Other details" },
  ];

  // Visible (active) fields come first; hidden fields in "Add fields" section
  const activeFields  = filtered.filter(f => prefs.visible.includes(f.id));
  const inactiveByGroup = (g: string) => filtered.filter(f => !prefs.visible.includes(f.id) && f.group === g);

  return (
    <div className={styles.customizeOverlay} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.customizePanel}>
        {/* Header */}
        <div className={styles.customizePanelHeader}>
          <span className={styles.customizePanelTitle}>Customize card</span>
          <button className={styles.modalClose} onClick={onClose}>✕</button>
        </div>

        <div className={styles.customizePanelBody}>
          {/* Live card preview */}
          <div className={styles.customizeSectionTitle}>Card preview</div>
          <LeadCardPreview prefs={prefs} />

          {/* Layout toggle */}
          <div className={styles.customizeSectionTitle} style={{ marginTop: 16 }}>Card layout</div>
          <div className={styles.layoutToggle}>
            {(["default", "compact", "unlabeled"] as CardLayout[]).map(l => (
              <label key={l} className={`${styles.layoutOption} ${prefs.layout === l ? styles.layoutOptionActive : ""}`}>
                <input
                  type="radio"
                  name="cardLayout"
                  value={l}
                  checked={prefs.layout === l}
                  onChange={() => onChange({ ...prefs, layout: l })}
                  style={{ display: "none" }}
                />
                {l.charAt(0).toUpperCase() + l.slice(1)}
              </label>
            ))}
          </div>

          {/* Field search */}
          <div className={styles.customizeSectionTitle} style={{ marginTop: 16 }}>
            Fields ({prefs.visible.length} of {CARD_FIELDS.length})
          </div>
          <input
            className={styles.searchBar}
            placeholder="Search fields…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ marginBottom: 10 }}
          />

          {/* Active fields */}
          <div className={styles.fieldList}>
            {activeFields.map(f => (
              <div key={f.id} className={`${styles.fieldItem} ${styles.fieldItemActive}`}>
                <span className={styles.fieldItemDrag}>⠿</span>
                <label className={styles.fieldItemLabel}>
                  <input
                    type="checkbox"
                    checked
                    onChange={() => toggle(f.id)}
                    className={styles.fieldItemCheck}
                  />
                  {f.label}
                </label>
              </div>
            ))}
          </div>

          {/* Inactive fields by group */}
          {groups.map(g => {
            const items = inactiveByGroup(g.key);
            if (items.length === 0) return null;
            const open = expandedGroup === g.key;
            return (
              <div key={g.key} className={styles.fieldGroup}>
                <button
                  className={styles.fieldGroupHeader}
                  onClick={() => setExpandedGroup(open ? null : g.key)}
                >
                  <span>› {g.label}</span>
                  <span style={{ fontSize: "0.7rem", color: "#9ca3af" }}>{items.length} hidden</span>
                </button>
                {open && (
                  <div className={styles.fieldList}>
                    {items.map(f => (
                      <div key={f.id} className={styles.fieldItem}>
                        <span className={styles.fieldItemDrag} style={{ opacity: 0.2 }}>⠿</span>
                        <label className={styles.fieldItemLabel}>
                          <input
                            type="checkbox"
                            checked={false}
                            onChange={() => toggle(f.id)}
                            className={styles.fieldItemCheck}
                          />
                          {f.label}
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className={styles.customizePanelFooter}>
          <button
            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
            onClick={() => onChange(DEFAULT_CARD_PREFS)}
          >
            Reset to default
          </button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Pipeline stages (user-customizable) ─────────── */
type PipelineStage = { id: string; label: string; color: string };

const STAGE_COLOR_PALETTE = [
  "#22c55e", "#16a34a", "#3b82f6", "#1d4ed8", "#8b5cf6", "#7c3aed",
  "#ec4899", "#db2777", "#f59e0b", "#d97706", "#ef4444", "#dc2626",
  "#06b6d4", "#0891b2", "#14b8a6", "#0f766e", "#f97316", "#6b7280",
];

const DEFAULT_PIPELINE_STAGES: PipelineStage[] = [
  { id: "NEW",       label: "New Lead",  color: "#22c55e" },
  { id: "CONTACTED", label: "Contacted", color: "#3b82f6" },
  { id: "QUALIFIED", label: "Qualified", color: "#f59e0b" },
  { id: "WON",       label: "Won",       color: "#ef4444" },
  { id: "LOST",      label: "Lost",      color: "#6b7280" },
];

function loadPipelineStages(): PipelineStage[] {
  try {
    const raw = localStorage.getItem("sc_pipeline_stages");
    if (raw) return JSON.parse(raw);
  } catch {}
  return DEFAULT_PIPELINE_STAGES;
}

function savePipelineStages(s: PipelineStage[]) {
  localStorage.setItem("sc_pipeline_stages", JSON.stringify(s));
}

/* ── Relative time formatter ──────────────────── */
function fmtRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7)  return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en", { month: "short", day: "2-digit" });
}

/* ── Manage Pipeline panel ──────────────────────── */
function ManagePipelinePanel({
  stages, onChange, onClose,
}: { stages: PipelineStage[]; onChange: (s: PipelineStage[]) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<PipelineStage[]>(stages);
  const [colorPop, setColorPop] = useState<number | null>(null);

  const upd = (idx: number, partial: Partial<PipelineStage>) =>
    setDraft(d => d.map((s, i) => i === idx ? { ...s, ...partial } : s));

  const moveUp   = (idx: number) => setDraft(d => {
    if (idx === 0) return d; const a = [...d]; [a[idx-1], a[idx]] = [a[idx], a[idx-1]]; return a;
  });
  const moveDown = (idx: number) => setDraft(d => {
    if (idx >= d.length - 1) return d; const a = [...d]; [a[idx], a[idx+1]] = [a[idx+1], a[idx]]; return a;
  });

  const addStage = () => {
    const id = `STAGE_${Date.now()}`;
    setDraft(d => [...d, { id, label: "New Stage", color: STAGE_COLOR_PALETTE[d.length % STAGE_COLOR_PALETTE.length] }]);
  };

  const save = () => { onChange(draft); onClose(); };

  return (
    <div className={styles.customizeOverlay} onClick={e => { if (e.target === e.currentTarget) save(); }}>
      <div className={styles.customizePanel} onClick={() => setColorPop(null)}>
        <div className={styles.customizePanelHeader}>
          <span className={styles.customizePanelTitle}>Manage Pipeline</span>
          <button className={styles.modalClose} onClick={save}>✕</button>
        </div>

        <div className={styles.customizePanelBody}>
          <div className={styles.customizeSectionTitle}>Stages ({draft.length})</div>
          <div className={styles.pipelineStageList}>
            {draft.map((stage, idx) => (
              <div key={stage.id} className={styles.pipelineStageRow}>
                {/* Up/Down */}
                <div className={styles.stageMoveGroup}>
                  <button className={styles.stageMoveBtn} onClick={() => moveUp(idx)}   disabled={idx === 0}              title="Move up">▲</button>
                  <button className={styles.stageMoveBtn} onClick={() => moveDown(idx)} disabled={idx === draft.length-1} title="Move down">▼</button>
                </div>

                {/* Color dot */}
                <div style={{ position: "relative", flexShrink: 0 }}>
                  <button
                    className={styles.stageColorDot}
                    style={{ background: stage.color }}
                    onClick={e => { e.stopPropagation(); setColorPop(colorPop === idx ? null : idx); }}
                    title="Change color"
                  />
                  {colorPop === idx && (
                    <div className={styles.colorPickerPop} onClick={e => e.stopPropagation()}>
                      <div className={styles.colorSwatches}>
                        {STAGE_COLOR_PALETTE.map(c => (
                          <button
                            key={c}
                            className={`${styles.colorSwatch} ${stage.color === c ? styles.colorSwatchActive : ""}`}
                            style={{ background: c }}
                            onClick={() => { upd(idx, { color: c }); setColorPop(null); }}
                          />
                        ))}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 8 }}>
                        <input type="color" value={stage.color}
                          onChange={e => upd(idx, { color: e.target.value })}
                          style={{ width: 28, height: 28, border: "none", background: "none", cursor: "pointer", padding: 0 }}
                          title="Custom color"
                        />
                        <input
                          className={styles.fieldInput}
                          value={stage.color}
                          onChange={e => upd(idx, { color: e.target.value })}
                          style={{ flex: 1, fontFamily: "monospace", fontSize: "0.76rem" }}
                          placeholder="#000000"
                          maxLength={7}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Name */}
                <input
                  className={`${styles.fieldInput} ${styles.stageNameInput}`}
                  value={stage.label}
                  onChange={e => upd(idx, { label: e.target.value })}
                  placeholder="Stage name"
                  maxLength={40}
                />

                {/* Delete */}
                <button
                  className={styles.stageDeleteBtn}
                  onClick={() => { if (draft.length > 1) setDraft(d => d.filter((_, i) => i !== idx)); }}
                  disabled={draft.length <= 1}
                  title="Remove stage"
                >✕</button>
              </div>
            ))}
          </div>

          <button
            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
            style={{ marginTop: 10, width: "100%" }}
            onClick={addStage}
          >
            + Add Stage
          </button>
        </div>

        <div className={styles.customizePanelFooter}>
          <button
            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
            onClick={() => setDraft(DEFAULT_PIPELINE_STAGES)}
          >
            Reset to default
          </button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={save}>Save</button>
        </div>
      </div>
    </div>
  );
}

const SOURCE_META: Record<string, { label: string; color: string }> = {
  MANUAL:          { label: "Manual",   color: "#6b7280" },
  ADVERTISING:     { label: "Ads",      color: "#f59e0b" },
  FORM:            { label: "Web Form", color: "#3b82f6" },
  PROJECT_REQUEST: { label: "Portal",   color: "#8b5cf6" },
  REFERRAL:        { label: "Referral", color: "#22c55e" },
  OTHER:           { label: "Other",    color: "#9ca3af" },
};

type CField = { key: string; value: string };

function parseCF(raw: string): CField[] {
  try { return Object.entries(JSON.parse(raw || "{}")).map(([key, value]) => ({ key, value: String(value) })); }
  catch { return []; }
}

function emptyCF(): CField[] { return []; }

/* ── Activity helpers ─────────────────────────── */
const ACTIVITY_FIELD_LABELS: Record<string, string> = {
  name: "Contact name", email: "Email", phone: "Phone", company: "Business name",
  opportunityName: "Opportunity name", value: "Deal value", status: "Status",
  stage: "Stage", source: "Source", service: "Service", budget: "Budget",
  timeframe: "Timeline", tags: "Tags", notes: "Notes", customFields: "Custom fields",
};

function activityLabel(a: LeadActivity): string {
  if (a.event === "created")      return "Lead created";
  if (a.event === "stage_changed") return "Stage changed";
  if (a.event === "note_added")   return "Notes updated";
  const fl = a.field ? (ACTIVITY_FIELD_LABELS[a.field] ?? a.field) : "Field";
  return `${fl} updated`;
}

function activityDotClass(event: string, styles: Record<string, string>): string {
  if (event === "created")       return `${styles.activityDot} ${styles.activityDotCreated}`;
  if (event === "stage_changed") return `${styles.activityDot} ${styles.activityDotStage}`;
  if (event === "note_added")    return `${styles.activityDot} ${styles.activityDotNote}`;
  return `${styles.activityDot} ${styles.activityDotField}`;
}

/* ── Lead modal (New + Edit) ──────────────────── */
function LeadModal({
  lead, onClose, onSave, onDelete, stages, initialTab,
}: {
  lead: Partial<Lead> | null;
  onClose: () => void;
  onSave: (data: Record<string, unknown>) => Promise<void>;
  onDelete?: () => void;
  stages?: PipelineStage[];
  initialTab?: "details" | "activity";
}) {
  const [callDirty, setCallDirty] = useState(false);
  const [actTick, setActTick] = useState(0);
  const guardedClose = () => {
    if (callDirty && !window.confirm("Hay cambios de la llamada sin guardar. ¿Cerrar de todos modos?")) return;
    onClose();
  };
  const switchTab = (t: "details" | "activity" | "calls") => {
    if (modalTab === "calls" && t !== "calls" && callDirty && !window.confirm("Hay cambios de la llamada sin guardar. ¿Descartarlos?")) return;
    if (t !== "calls") setCallDirty(false);
    setModalTab(t);
  };

  const isNew = !lead?.id;
  const [form, setForm] = useState({
    name:            lead?.name            || "",
    email:           lead?.email           || "",
    phone:           lead?.phone           || "",
    company:         lead?.company         || "",
    opportunityName: lead?.opportunityName || "",
    value:           lead?.value           || "0",
    status:          lead?.status          || "OPEN",
    stage:           lead?.stage           || "NEW",
    source:          lead?.source          || "MANUAL",
    service:         lead?.service         || "",
    budget:          lead?.budget          || "",
    notes:           lead?.notes           || "",
    tags:            lead?.tags            || "",
    cf:              lead?.customFields ? parseCF(lead.customFields) : emptyCF(),
  });
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [modalTab, setModalTab] = useState<"details" | "activity" | "calls">(initialTab ?? "details");
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [actLoading, setActLoading] = useState(false);

  useEffect(() => {
    if (!lead?.id) return;
    setActLoading(true);
    fetch(`/api/admin/leads/${lead.id}/activities`, { credentials: "include" })
      .then(r => r.json())
      .then(d => { setActivities(d.activities || []); setActLoading(false); })
      .catch(() => setActLoading(false));
  }, [lead?.id, actTick]);

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));
  const addCF = () => set("cf", [...form.cf, { key: "", value: "" }]);
  const setCF = (i: number, k: "key"|"value", v: string) =>
    set("cf", form.cf.map((c, j) => j === i ? { ...c, [k]: v } : c));
  const delCF = (i: number) => set("cf", form.cf.filter((_, j) => j !== i));

  const save = async () => {
    if (!form.name.trim()) { setErr("Contact name is required."); return; }
    setSaving(true); setErr("");
    const cfObj = Object.fromEntries(form.cf.filter(c => c.key.trim()).map(c => [c.key.trim(), c.value]));
    await onSave({
      name: form.name.trim(), email: form.email || null, phone: form.phone || null,
      company: form.company || null, opportunityName: form.opportunityName.trim(),
      value: form.value || "0", status: form.status, stage: form.stage, source: form.source,
      service: form.service, budget: form.budget, notes: form.notes, tags: form.tags,
      customFields: JSON.stringify(cfObj),
    });
    setSaving(false);
  };

  const inp = (k: string, label: string, opts?: { type?: string; placeholder?: string; full?: boolean }) => (
    <div className={`${styles.field} ${opts?.full ? styles.fieldFull : ""}`}>
      <label className={styles.fieldLabel}>{label}</label>
      <input
        className={styles.fieldInput}
        type={opts?.type || "text"}
        placeholder={opts?.placeholder || ""}
        value={(form as unknown as Record<string, string>)[k] || ""}
        onChange={e => set(k, e.target.value)}
      />
    </div>
  );

  return (
    <div className={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) guardedClose(); }}>
      <div className={styles.modalBox} style={modalTab === "calls" ? { maxWidth: 1120 } : undefined}>
        <div className={styles.modalHeader}>
          <span className={styles.modalTitle}>{isNew ? "New Opportunity" : "Edit Opportunity"}</span>
          <button className={styles.modalClose} onClick={guardedClose}>✕</button>
        </div>

        {/* Tab row — only for existing leads */}
        {!isNew && (
          <div className={styles.modalTabs}>
            <button
              className={`${styles.modalTab} ${modalTab === "details" ? styles.modalTabActive : ""}`}
              onClick={() => switchTab("details")}
            >Details</button>
            <button
              className={`${styles.modalTab} ${modalTab === "activity" ? styles.modalTabActive : ""}`}
              onClick={() => switchTab("activity")}
            >
              Activity{activities.length > 0 ? ` (${activities.length})` : ""}
            </button>
            <button
              className={`${styles.modalTab} ${modalTab === "calls" ? styles.modalTabActive : ""}`}
              onClick={() => switchTab("calls")}
              data-testid="tab-call-guide"
            >Guía de llamada</button>
          </div>
        )}

        <div className={styles.modalBody}>
          {modalTab === "details" && (
            <>
              {err && <div className={styles.formPanelError} style={{ marginBottom: 12 }}>{err}</div>}

              {/* Contact */}
              <div className={styles.modalSection}>
                <div className={styles.modalSectionTitle}>Contact Details</div>
                <div className={styles.formRow}>
                  {inp("name",    "Primary contact name *", { placeholder: "Full name" })}
                  {inp("email",   "Primary email",          { type: "email", placeholder: "email@example.com" })}
                  {inp("phone",   "Primary phone",          { placeholder: "+1 (555) 000-0000" })}
                  {inp("company", "Business / Company",     { placeholder: "Company name" })}
                </div>
              </div>

              {/* Opportunity */}
              <div className={styles.modalSection}>
                <div className={styles.modalSectionTitle}>Opportunity Details</div>
                <div className={styles.formRow}>
                  {inp("opportunityName", "Opportunity name *", { full: true, placeholder: "e.g. AI Chatbot + Landing Page" })}
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Stage</label>
                    <select className={styles.fieldSelect} value={form.stage} onChange={e => set("stage", e.target.value)}>
                      {(stages ?? DEFAULT_PIPELINE_STAGES).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Status</label>
                    <select className={styles.fieldSelect} value={form.status} onChange={e => set("status", e.target.value)}>
                      <option value="OPEN">Open</option>
                      <option value="WON">Won</option>
                      <option value="LOST">Lost</option>
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Value ($)</label>
                    <input className={styles.fieldInput} type="number" min="0" value={form.value}
                      onChange={e => set("value", e.target.value)} placeholder="0" />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.fieldLabel}>Source</label>
                    <select className={styles.fieldSelect} value={form.source} onChange={e => set("source", e.target.value)}>
                      {Object.entries(SOURCE_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  </div>
                  {inp("service", "Service / Product",  { placeholder: "e.g. AI Development" })}
                  {inp("budget",  "Budget",             { placeholder: "e.g. $5,000" })}
                  {inp("tags",    "Tags (comma-sep.)",  { placeholder: "ai, urgent, retargeting" })}
                  <div className={`${styles.field} ${styles.fieldFull}`}>
                    <label className={styles.fieldLabel}>Notes</label>
                    <textarea className={styles.fieldTextarea} value={form.notes || ""}
                      onChange={e => set("notes", e.target.value)}
                      placeholder="Internal notes…" rows={3} />
                  </div>
                </div>
              </div>

              {/* Custom fields */}
              <div className={styles.modalSection}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <div className={styles.modalSectionTitle} style={{ margin: 0 }}>Custom Fields</div>
                  <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={addCF}>+ Add Field</button>
                </div>
                {form.cf.length === 0 && (
                  <p style={{ fontSize: "0.8rem", color: "#9ca3af", margin: 0 }}>
                    No custom fields. Click "Add Field" to add one.
                  </p>
                )}
                {form.cf.map((c, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, alignItems: "center" }}>
                    <input className={styles.fieldInput} value={c.key} onChange={e => setCF(i, "key", e.target.value)}
                      placeholder="Field name" style={{ flex: "0 0 38%" }} />
                    <input className={styles.fieldInput} value={c.value} onChange={e => setCF(i, "value", e.target.value)}
                      placeholder="Value" style={{ flex: 1 }} />
                    <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={() => delCF(i)}>✕</button>
                  </div>
                ))}
              </div>
            </>
          )}

          {modalTab === "calls" && lead?.id && (
            <CallWorkspace
              leadId={lead.id}
              leadName={lead.name || "Contacto"}
              phone={lead.phone}
              onDirtyChange={setCallDirty}
              onSaved={() => setActTick(n => n + 1)}
            />
          )}

          {modalTab === "activity" && (
            <div className={styles.activityFeed}>
              {actLoading && (
                <div className={styles.activityEmpty}>Loading…</div>
              )}
              {!actLoading && activities.length === 0 && (
                <div className={styles.activityEmpty}>No activity recorded yet.</div>
              )}
              {!actLoading && activities.map(a => {
                const showChange = (a.event === "stage_changed" || a.event === "field_updated") &&
                  (a.oldValue !== null || a.newValue !== null);
                return (
                  <div key={a.id} className={styles.activityItem}>
                    <div className={activityDotClass(a.event, styles)} />
                    <div className={styles.activityContent}>
                      <div className={styles.activityLabel}>{activityLabel(a)}</div>
                      <div className={styles.activityMeta}>
                        {showChange && (
                          <div className={styles.activityChange}>
                            {a.oldValue && <span className={styles.activityOld}>{a.oldValue}</span>}
                            {a.oldValue && a.newValue && <span className={styles.activityArrow}>→</span>}
                            {a.newValue && <span className={styles.activityNew}>{a.newValue}</span>}
                          </div>
                        )}
                        {a.actorName && (
                          <span className={styles.activityActor}>by {a.actorName}</span>
                        )}
                      </div>
                    </div>
                    <span className={styles.activityTime}>{fmtRelative(a.createdAt)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className={styles.modalFooter}>
          {!isNew && onDelete && (
            <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={onDelete} disabled={saving}>
              Delete
            </button>
          )}
          <div style={{ flex: 1 }} />
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={guardedClose} disabled={saving}>Cancel</button>
          {modalTab === "details" && (
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={save} disabled={saving}>
              {saving ? "Saving…" : isNew ? "Create" : "Save Changes"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Toast ──────────────────────────────────────── */
function useToast() {
  const [msg, setMsg] = useState("");
  const show = useCallback((m: string) => {
    setMsg(m);
    setTimeout(() => setMsg(""), 3000);
  }, []);
  return { msg, show };
}

/* ── Analytics types ─────────────────────────────── */
type AnalyticsStats = {
  uniqueVisitors: number; visitorsLast7: number; visitorsLast30: number;
  visitorsToday: number; totalPageViews: number; totalEvents: number; identified: number;
};
type TopPage    = { page: string; count: number };
type TopSource  = { source: string; count: number };
type TopEvent   = { event: string; count: number };
type TopUtm     = { campaign: string; count: number };
type FeedEvent  = { event: string; page: string; visitorId: string; createdAt: string };
type VisitorRow = {
  id: string; visitorId: string; ip: string | null; userAgent: string | null;
  device: string | null; referrer: string | null; utmSource: string | null;
  utmMedium: string | null; utmCampaign: string | null; userEmail: string | null;
  userName: string | null; firstSeen: string; lastSeen: string;
  pageViews: number; totalEvents: number;
};
type VisitorEvent = {
  id: string; visitorId: string; event: string; page: string;
  props: string; createdAt: string;
};

function shortVid(vid: string) { return vid.slice(0, 8) + "…"; }
function fmtDate(d: string)    { return new Date(d).toLocaleString("en", { month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" }); }
function fmtDay(d: string)     { return new Date(d).toLocaleDateString("en", { month: "short", day: "2-digit" }); }

function BarList({ rows, max, labelKey, valueKey, accent }: {
  rows: Record<string, unknown>[];
  max: number; labelKey: string; valueKey: string; accent?: string;
}) {
  return (
    <div className={styles.pipelineBars}>
      {rows.map((r, i) => {
        const label = String(r[labelKey] || "—");
        const val   = Number(r[valueKey] || 0);
        return (
          <div key={i} className={styles.pipelineRow}>
            <span className={styles.pipelineLabel} title={label} style={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {label}
            </span>
            <div className={styles.pipelineBarWrap}>
              <div className={styles.pipelineBar} style={{ width: `${Math.round(val / max * 100)}%`, background: accent }} />
            </div>
            <span className={styles.pipelineCount}>{val}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ── Analytics View ─────────────────────────────── */
function AnalyticsView() {
  const [tab, setTab] = useState<"overview" | "visitors">("overview");

  /* overview data */
  const [stats,    setStats]    = useState<AnalyticsStats | null>(null);
  const [topPages, setTopPages] = useState<TopPage[]>([]);
  const [topSrcs,  setTopSrcs]  = useState<TopSource[]>([]);
  const [topEvts,  setTopEvts]  = useState<TopEvent[]>([]);
  const [topUtm,   setTopUtm]   = useState<TopUtm[]>([]);
  const [devBkt,   setDevBkt]   = useState<Record<string, number>>({});
  const [feed,     setFeed]     = useState<FeedEvent[]>([]);
  const [oLoading, setOLoading] = useState(true);

  /* lead CRM data (kept from old overview) */
  const [leads,    setLeads]    = useState<Lead[]>([]);
  const [users,    setUsers]    = useState<UserRecord[]>([]);

  /* visitors tab */
  const [visitors,  setVisitors]  = useState<VisitorRow[]>([]);
  const [vSearch,   setVSearch]   = useState("");
  const [vLoading,  setVLoading]  = useState(false);
  const [vFilter,   setVFilter]   = useState<"all" | "identified" | "mobile" | "desktop">("all");

  /* visitor detail */
  const [detail,    setDetail]    = useState<VisitorRow | null>(null);
  const [detEvents, setDetEvents] = useState<VisitorEvent[]>([]);
  const [detLoading,setDetLoading]= useState(false);

  const fetchOverview = useCallback(() => {
    setOLoading(true);
    Promise.all([
      fetch("/api/admin/analytics", { credentials: "include" }).then(r => r.json()).catch(() => ({})),
      fetch("/api/admin/leads",     { credentials: "include" }).then(r => r.json()).catch(() => ({ leads: [] })),
      fetch("/api/admin/users",     { credentials: "include" }).then(r => r.json()).catch(() => ({ users: [] })),
    ]).then(([a, l, u]) => {
      setStats(a.stats    || null);
      setTopPages(a.topPages  || []);
      setTopSrcs(a.topSources || []);
      setTopEvts(a.topEvents  || []);
      setTopUtm(a.topUtm     || []);
      setDevBkt(a.deviceBucket || {});
      setFeed(a.recentFeed   || []);
      setLeads(l.leads  || []);
      setUsers(u.users  || []);
      setOLoading(false);
    });
  }, []);

  const fetchVisitors = useCallback(() => {
    setVLoading(true);
    fetch("/api/admin/analytics/visitors", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setVisitors(d.visitors || []); setVLoading(false); })
      .catch(() => setVLoading(false));
  }, []);

  const openDetail = (v: VisitorRow) => {
    setDetail(v);
    setDetLoading(true);
    fetch(`/api/admin/analytics/visitor/${encodeURIComponent(v.visitorId)}`, { credentials: "include" })
      .then(r => r.json())
      .then(d => { setDetEvents(d.events || []); setDetLoading(false); })
      .catch(() => setDetLoading(false));
  };

  useEffect(() => { fetchOverview(); }, [fetchOverview]);
  useEffect(() => { if (tab === "visitors" && visitors.length === 0) fetchVisitors(); }, [tab]);

  /* derived */
  const stageCounts = STAGES.reduce((acc, s) => ({ ...acc, [s]: leads.filter(l => l.stage === s).length }), {} as Record<string, number>);
  const maxStage    = Math.max(...Object.values(stageCounts), 1);
  const recentLeads = [...leads].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6);

  const maxPage = Math.max(...topPages.map(p => p.count), 1);
  const maxSrc  = Math.max(...topSrcs.map(s => s.count), 1);
  const maxEvt  = Math.max(...topEvts.map(e => e.count), 1);

  const filteredV = visitors.filter(v => {
    const q = vSearch.toLowerCase();
    const matchSearch = !q || [v.visitorId, v.userEmail, v.userName, v.device, v.referrer]
      .some(x => x?.toLowerCase().includes(q));
    const matchFilter =
      vFilter === "all"        ? true :
      vFilter === "identified" ? !!v.userEmail :
      vFilter === "mobile"     ? v.device === "mobile" :
      vFilter === "desktop"    ? v.device === "desktop" : true;
    return matchSearch && matchFilter;
  });

  const devTotal = Object.values(devBkt).reduce((a, b) => a + b, 0) || 1;

  const EVENT_COLORS: Record<string, string> = {
    page_view:          "#6366f1",
    cta_click:          "#f84125",
    form_submit:        "#22c55e",
    faq_question_submit:"#f59e0b",
    service_select:     "#8b5cf6",
  };

  /* ─ Detail view ─ */
  if (detail) {
    return (
      <>
        <div style={{ marginBottom: 16 }}>
          <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setDetail(null)}>
            ← Back to visitors
          </button>
        </div>

        {/* Visitor info card */}
        <div className={styles.tableWrap} style={{ marginBottom: 16 }}>
          <div className={styles.tableHeader}>
            <span className={styles.tableTitle}>
              Visitor {shortVid(detail.visitorId)}
              {detail.userEmail && <span className={`${styles.pill} ${styles.pillActive}`} style={{ marginLeft: 8, fontSize: "0.65rem" }}>Identified</span>}
            </span>
            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => openDetail(detail)}>↻ Refresh</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 12, padding: "12px 16px" }}>
            {[
              { label: "Visitor ID",   value: detail.visitorId.slice(0, 16) + "…" },
              { label: "Device",       value: detail.device || "unknown" },
              { label: "IP",           value: detail.ip || "—" },
              { label: "Identified as",value: detail.userEmail ? `${detail.userName || ""} <${detail.userEmail}>` : "Anonymous" },
              { label: "First seen",   value: fmtDate(detail.firstSeen) },
              { label: "Last seen",    value: fmtDate(detail.lastSeen) },
              { label: "Page views",   value: String(detail.pageViews) },
              { label: "Total events", value: String(detail.totalEvents) },
              { label: "Referrer",     value: detail.referrer || "Direct" },
              { label: "UTM source",   value: detail.utmSource || "—" },
              { label: "UTM medium",   value: detail.utmMedium || "—" },
              { label: "UTM campaign", value: detail.utmCampaign || "—" },
            ].map(({ label, value }) => (
              <div key={label} style={{ background: "#111", borderRadius: 8, padding: "10px 12px" }}>
                <div style={{ fontSize: "0.65rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "rgba(255,255,255,0.4)", marginBottom: 4 }}>{label}</div>
                <div style={{ fontSize: "0.82rem", color: "#e5e7eb", wordBreak: "break-all" }}>{value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Event timeline */}
        <div className={styles.tableWrap}>
          <div className={styles.tableHeader}>
            <span className={styles.tableTitle}>Event Timeline ({detEvents.length})</span>
          </div>
          {detLoading ? <div className={styles.empty}>Loading…</div> : detEvents.length === 0 ? (
            <div className={styles.empty}>No events recorded yet.</div>
          ) : (
            <div style={{ padding: "8px 16px 16px" }}>
              {detEvents.map(ev => {
                let propsObj: Record<string, unknown> = {};
                try { propsObj = JSON.parse(ev.props || "{}"); } catch {}
                const color = EVENT_COLORS[ev.event] || "#6b7280";
                return (
                  <div key={ev.id} style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <div style={{ width: 8, height: 8, borderRadius: "50%", background: color, marginTop: 6, flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: "0.78rem", fontWeight: 600, color, fontFamily: "monospace" }}>{ev.event}</span>
                        <span style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.5)" }}>{ev.page}</span>
                        <span style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.3)", marginLeft: "auto" }}>{fmtDate(ev.createdAt)}</span>
                      </div>
                      {Object.keys(propsObj).length > 0 && (
                        <div style={{ fontSize: "0.72rem", color: "rgba(255,255,255,0.4)", marginTop: 2, fontFamily: "monospace" }}>
                          {JSON.stringify(propsObj)}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </>
    );
  }

  /* ─ Tab bar ─ */
  const TabBar = (
    <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
      {(["overview", "visitors"] as const).map(t => (
        <button key={t} className={`${styles.btn} ${tab === t ? styles.btnPrimary : styles.btnSecondary} ${styles.btnSm}`}
          onClick={() => setTab(t)}>
          {t === "overview" ? "Overview" : `Visitors${visitors.length ? ` (${visitors.length})` : ""}`}
        </button>
      ))}
      <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
        onClick={() => { fetchOverview(); if (tab === "visitors") fetchVisitors(); }}
        style={{ marginLeft: "auto" }}>↻ Refresh</button>
    </div>
  );

  /* ─ Overview tab ─ */
  if (tab === "overview") {
    if (oLoading) return <>{TabBar}<div className={styles.empty}>Loading analytics…</div></>;
    return (
      <>
        {TabBar}

        {/* Visitor stats */}
        <div style={{ marginBottom: 8, fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(255,255,255,0.35)" }}>
          Visitor Tracking
        </div>
        <div className={styles.statsGrid} style={{ marginBottom: 24 }}>
          {[
            { label: "Unique Visitors",  val: stats?.uniqueVisitors  ?? 0, accent: true },
            { label: "Today",            val: stats?.visitorsToday   ?? 0 },
            { label: "Last 7 days",      val: stats?.visitorsLast7   ?? 0 },
            { label: "Page Views",       val: stats?.totalPageViews  ?? 0 },
            { label: "Total Events",     val: stats?.totalEvents     ?? 0 },
            { label: "Identified",       val: stats?.identified      ?? 0 },
          ].map(({ label, val, accent }) => (
            <div key={label} className={styles.statCard}>
              <div className={styles.statLabel}>{label}</div>
              <div className={`${styles.statValue} ${accent ? styles.statAccent : ""}`}>{val}</div>
            </div>
          ))}
        </div>

        {/* Charts row */}
        <div className={styles.analyticsGrid} style={{ marginBottom: 24 }}>
          {/* Top Pages */}
          <div className={styles.tableWrap}>
            <div className={styles.tableHeader}><span className={styles.tableTitle}>Top Pages</span></div>
            {topPages.length === 0
              ? <div className={styles.empty}>No page views yet.</div>
              : <BarList rows={topPages as Record<string, unknown>[]} max={maxPage} labelKey="page" valueKey="count" accent="#6366f1" />}
          </div>
          {/* Traffic Sources */}
          <div className={styles.tableWrap}>
            <div className={styles.tableHeader}><span className={styles.tableTitle}>Traffic Sources</span></div>
            {topSrcs.length === 0
              ? <div className={styles.empty}>No referrer data yet.</div>
              : <BarList rows={topSrcs as Record<string, unknown>[]} max={maxSrc} labelKey="source" valueKey="count" accent="#f84125" />}
          </div>
        </div>

        <div className={styles.analyticsGrid} style={{ marginBottom: 24 }}>
          {/* Event breakdown */}
          <div className={styles.tableWrap}>
            <div className={styles.tableHeader}><span className={styles.tableTitle}>Events by Type</span></div>
            {topEvts.length === 0
              ? <div className={styles.empty}>No events yet.</div>
              : <BarList rows={topEvts as Record<string, unknown>[]} max={maxEvt} labelKey="event" valueKey="count" accent="#8b5cf6" />}
          </div>
          {/* Device + UTM */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className={styles.tableWrap}>
              <div className={styles.tableHeader}><span className={styles.tableTitle}>Devices</span></div>
              <div style={{ padding: "10px 16px", display: "flex", gap: 16, flexWrap: "wrap" }}>
                {Object.entries(devBkt).map(([d, n]) => (
                  <div key={d} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: d === "mobile" ? "#f84125" : d === "tablet" ? "#f59e0b" : "#6366f1", display: "inline-block" }} />
                    <span style={{ fontSize: "0.8rem", color: "#e5e7eb", textTransform: "capitalize" }}>{d}</span>
                    <span style={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.4)" }}>{n} ({Math.round(n / devTotal * 100)}%)</span>
                  </div>
                ))}
                {Object.keys(devBkt).length === 0 && <span className={styles.muted} style={{ fontSize: "0.8rem" }}>No data yet.</span>}
              </div>
            </div>
            {topUtm.length > 0 && (
              <div className={styles.tableWrap}>
                <div className={styles.tableHeader}><span className={styles.tableTitle}>UTM Campaigns</span></div>
                {topUtm.map(u => (
                  <div key={u.campaign} style={{ display: "flex", justifyContent: "space-between", padding: "6px 16px", borderBottom: "1px solid rgba(255,255,255,0.05)", fontSize: "0.8rem" }}>
                    <span style={{ color: "#e5e7eb" }}>{u.campaign}</span>
                    <span className={styles.muted}>{u.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent events feed */}
        <div className={styles.tableWrap} style={{ marginBottom: 24 }}>
          <div className={styles.tableHeader}><span className={styles.tableTitle}>Recent Events</span></div>
          {feed.length === 0 ? <div className={styles.empty}>No events yet. Start browsing the site to populate this.</div> : (
            <table>
              <thead><tr><th>Event</th><th>Page</th><th>Visitor</th><th>Time</th></tr></thead>
              <tbody>
                {feed.map((ev, i) => (
                  <tr key={i}>
                    <td><span style={{ fontFamily: "monospace", fontSize: "0.78rem", color: EVENT_COLORS[ev.event] || "#6b7280" }}>{ev.event}</span></td>
                    <td className={styles.muted} style={{ fontSize: "0.78rem" }}>{ev.page}</td>
                    <td>
                      <button className={styles.muted} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "0.75rem", padding: 0, textDecoration: "underline" }}
                        onClick={() => { const v = visitors.find(x => x.visitorId === ev.visitorId); if (v) { openDetail(v); } else { fetchVisitors(); } }}>
                        {shortVid(ev.visitorId)}
                      </button>
                    </td>
                    <td className={styles.muted} style={{ fontSize: "0.75rem" }}>{fmtDate(ev.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Lead CRM section */}
        <div style={{ marginBottom: 8, fontSize: "0.7rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(255,255,255,0.35)" }}>
          CRM Summary
        </div>
        <div className={styles.statsGrid} style={{ marginBottom: 24 }}>
          {[
            { label: "Total Leads", val: leads.length, accent: true },
            { label: "New Leads",   val: stageCounts.NEW || 0 },
            { label: "Won Clients", val: stageCounts.WON || 0 },
            { label: "Portal Users",val: users.length },
          ].map(({ label, val, accent }) => (
            <div key={label} className={styles.statCard}>
              <div className={styles.statLabel}>{label}</div>
              <div className={`${styles.statValue} ${accent ? styles.statAccent : ""}`}>{val}</div>
            </div>
          ))}
        </div>

        <div className={styles.analyticsGrid}>
          <div className={styles.tableWrap}>
            <div className={styles.tableHeader}><span className={styles.tableTitle}>Lead Pipeline</span></div>
            <div className={styles.pipelineBars}>
              {STAGES.map(s => (
                <div key={s} className={styles.pipelineRow}>
                  <span className={styles.pipelineLabel}>{STAGE_LABELS[s]}</span>
                  <div className={styles.pipelineBarWrap}>
                    <div className={styles.pipelineBar} style={{ width: `${Math.round((stageCounts[s] || 0) / maxStage * 100)}%` }} />
                  </div>
                  <span className={styles.pipelineCount}>{stageCounts[s] || 0}</span>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.tableWrap}>
            <div className={styles.tableHeader}><span className={styles.tableTitle}>Recent Leads</span></div>
            {recentLeads.length === 0 ? <div className={styles.empty}>No leads yet.</div> : (
              <table>
                <thead><tr><th>Name</th><th>Service</th><th>Stage</th><th>Date</th></tr></thead>
                <tbody>
                  {recentLeads.map(l => (
                    <tr key={l.id}>
                      <td><div className={styles.leadName}>{l.name}</div><div className={styles.leadSub}>{l.email || "—"}</div></td>
                      <td><span className={styles.leadService}>{l.service || "—"}</span></td>
                      <td><span className={`${styles.pill} ${STAGE_PILL[l.stage] || ""}`}>{STAGE_LABELS[l.stage] || l.stage}</span></td>
                      <td className={styles.muted}>{fmtDay(l.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </>
    );
  }

  /* ─ Visitors tab ─ */
  return (
    <>
      {TabBar}
      <div className={styles.tableWrap}>
        <div className={styles.tableHeader}>
          <span className={styles.tableTitle}>All Visitors ({filteredV.length})</span>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              style={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: 6, color: "#fff", padding: "5px 10px", fontSize: "0.8rem", outline: "none" }}
              placeholder="Search email, ID, device…"
              value={vSearch}
              onChange={e => setVSearch(e.target.value)}
            />
            <select
              style={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: 6, color: "#fff", padding: "5px 8px", fontSize: "0.8rem", outline: "none" }}
              value={vFilter}
              onChange={e => setVFilter(e.target.value as typeof vFilter)}
            >
              <option value="all">All</option>
              <option value="identified">Identified</option>
              <option value="mobile">Mobile</option>
              <option value="desktop">Desktop</option>
            </select>
            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={fetchVisitors}>↻</button>
          </div>
        </div>
        {vLoading ? <div className={styles.empty}>Loading visitors…</div>
          : filteredV.length === 0 ? <div className={styles.empty}>No visitors match this filter.</div>
          : (
            <table>
              <thead>
                <tr>
                  <th>Visitor</th>
                  <th>Device</th>
                  <th>Source</th>
                  <th>First seen</th>
                  <th>Last seen</th>
                  <th style={{ textAlign: "right" }}>Pages / Events</th>
                </tr>
              </thead>
              <tbody>
                {filteredV.map(v => (
                  <tr key={v.id} style={{ cursor: "pointer" }} onClick={() => openDetail(v)}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <div className={styles.avatar} style={{ width: 26, height: 26, fontSize: "0.65rem" }}>
                          {v.userEmail ? (v.userName || v.userEmail).charAt(0).toUpperCase() : "?"}
                        </div>
                        <div>
                          {v.userEmail
                            ? <div className={styles.leadName} style={{ fontSize: "0.82rem" }}>{v.userName || v.userEmail}</div>
                            : <div className={styles.muted} style={{ fontSize: "0.78rem", fontFamily: "monospace" }}>{shortVid(v.visitorId)}</div>}
                          {v.userEmail && <div className={styles.leadSub}>{v.userEmail}</div>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span style={{ fontSize: "0.75rem", textTransform: "capitalize", color: v.device === "mobile" ? "#f84125" : v.device === "tablet" ? "#f59e0b" : "#6366f1" }}>
                        {v.device || "—"}
                      </span>
                    </td>
                    <td className={styles.muted} style={{ fontSize: "0.75rem", maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {v.utmSource
                        ? `${v.utmSource}${v.utmMedium ? " / " + v.utmMedium : ""}`
                        : v.referrer ? (() => { try { return new URL(v.referrer).hostname.replace(/^www\./, ""); } catch { return v.referrer; } })()
                        : "Direct"}
                    </td>
                    <td className={styles.muted} style={{ fontSize: "0.75rem" }}>{fmtDay(v.firstSeen)}</td>
                    <td className={styles.muted} style={{ fontSize: "0.75rem" }}>{fmtDay(v.lastSeen)}</td>
                    <td style={{ textAlign: "right" }}>
                      <span className={styles.muted} style={{ fontSize: "0.75rem" }}>{v.pageViews}p / {v.totalEvents}e</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
    </>
  );
}

/* ── Leads View ─────────────────────────────────── */
function LeadsView({ toast }: { toast: (m: string) => void }) {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [stagesLoading, setStagesLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [srcFilter, setSrcFilter] = useState("ALL");
  // modal: null | "new" | "new:STAGE_ID" | "<lead-uuid>"
  const [modal, setModal] = useState<string | null>(null);
  const [modalInitialTab, setModalInitialTab] = useState<"details" | "activity">("details");
  const [showCustomize, setShowCustomize] = useState(false);
  const [showManage, setShowManage] = useState(false);
  const [showCallGuides, setShowCallGuides] = useState(false);
  const [cardPrefs, setCardPrefs] = useState<CardPrefs>(loadCardPrefs);
  const [stages, setStages] = useState<PipelineStage[]>(loadPipelineStages);
  const dragging = useRef<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
   const [activityCollapsed, setActivityCollapsed] = useState(false);
  const [globalActivities, setGlobalActivities] = useState<GlobalLeadActivity[]>([]);
  const [actFeedLoading, setActFeedLoading] = useState(false);

  const updatePrefs = (p: CardPrefs) => { setCardPrefs(p); saveCardPrefs(p); };

  // Save to both DB and localStorage cache
  const updateStages = async (s: PipelineStage[]) => {
    setStages(s);
    savePipelineStages(s); // optimistic cache
    try {
      await fetch("/api/admin/pipeline-stages", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        credentials: "include", body: JSON.stringify({ stages: s }),
      });
    } catch (err) {
      console.warn("Failed to save pipeline stages to DB", err);
    }
  };

  // Load stages from DB on mount; fall back to localStorage cache
  const fetchStages = useCallback(() => {
    setStagesLoading(true);
    fetch("/api/admin/pipeline-stages", { credentials: "include" })
      .then(r => r.json())
      .then(d => {
        if (d.stages?.length) {
          const s = d.stages.map((row: { id: string; label: string; color: string }) => ({
            id: row.id, label: row.label, color: row.color,
          }));
          setStages(s);
          savePipelineStages(s);
        }
        setStagesLoading(false);
      })
      .catch(() => setStagesLoading(false));
  }, []);

  const fetchLeads = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/leads", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setLeads(d.leads || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const fetchGlobalActivities = useCallback(() => {
    setActFeedLoading(true);
    fetch("/api/admin/leads/activities?limit=20", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setGlobalActivities(d.activities || []); setActFeedLoading(false); })
      .catch(() => setActFeedLoading(false));
  }, []);

  useEffect(() => { fetchStages(); fetchLeads(); fetchGlobalActivities(); }, [fetchStages, fetchLeads, fetchGlobalActivities]);

  const patchStage = async (id: string, stage: string) => {
    setLeads(prev => prev.map(l => l.id === id ? { ...l, stage } : l));
    await fetch(`/api/admin/leads/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ stage }),
    });
    toast(`Moved to ${stages.find(s => s.id === stage)?.label ?? stage}`);
    fetchGlobalActivities();
  };

  const isNewModal   = modal?.startsWith("new") ?? false;
  const newStageId   = modal?.startsWith("new:") ? modal.split(":").slice(1).join(":") : (stages[0]?.id ?? "NEW");

  const handleSave = async (data: Record<string, unknown>) => {
    if (isNewModal) {
      const res = await fetch("/api/admin/leads", {
        method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "include", body: JSON.stringify(data),
      });
      if (res.ok) { toast("Lead created"); setModal(null); fetchLeads(); fetchGlobalActivities(); }
    } else if (modal) {
      const res = await fetch(`/api/admin/leads/${modal}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        credentials: "include", body: JSON.stringify(data),
      });
      if (res.ok) { toast("Lead updated"); setModal(null); fetchLeads(); fetchGlobalActivities(); }
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this lead?")) return;
    await fetch(`/api/admin/leads/${id}`, { method: "DELETE", credentials: "include" });
    toast("Lead deleted"); setModal(null); fetchLeads();
  };

  const filtered = leads.filter(l => {
    const q = search.toLowerCase();
    const mq = !q || [l.name, l.email, l.phone, l.company, l.opportunityName, l.service, l.tags]
      .some(x => x?.toLowerCase().includes(q));
    const ms = srcFilter === "ALL" || l.source === srcFilter;
    return mq && ms;
  });

  const inStage = (s: string) => filtered.filter(l => l.stage === s);
  const stageVal = (s: string) => filtered.filter(l => l.stage === s)
    .reduce((sum, l) => sum + (parseFloat(l.value) || 0), 0);
  const fmtV = (v: number) => v <= 0 ? "" : `$${v.toLocaleString()}`;

  const editLead = modal && !isNewModal ? leads.find(l => l.id === modal) ?? null : null;

  return (
    <>
      {/* Toolbar */}
      <div className={styles.kanbanToolbar}>
        <input
          className={styles.searchBar}
          placeholder="Search name, email, opportunity…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className={styles.filterSelect} value={srcFilter} onChange={e => setSrcFilter(e.target.value)}>
          <option value="ALL">All sources</option>
          {Object.entries(SOURCE_META).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </select>
        <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={fetchLeads}>↻</button>
        <button
          className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
          onClick={() => setShowManage(true)}
          title="Add, rename, reorder, or recolor pipeline stages"
        >
          ☰ Edit columns
        </button>
        <button
          className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
          onClick={() => setShowCallGuides(true)}
          title="Guías de llamada"
          data-testid="button-call-guides"
        >
          <BookOpen size={14} /> <span className={cgStyles.toolbarBtnLabel}>Guías de llamada</span>
        </button>
        <button
          className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
          onClick={() => setShowCustomize(true)}
          title="Customize card fields"
        >
          ⊞ Customize card
        </button>
        <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setModal("new")}>
          + New Lead
        </button>
        <button
          className={`${styles.btn} ${activityCollapsed ? styles.btnSecondary : styles.btnPrimary} ${styles.btnSm}`}
          onClick={() => setActivityCollapsed(v => !v)}
          title={activityCollapsed ? "Expand recent activity" : "Collapse recent activity"}
        >
          <Activity size={14} /> Activity
        </button>
      </div>

      {/* Kanban + activity sidebar */}
      <div className={styles.leadsMainArea}>
      {loading ? (
        <div className={styles.empty}>Loading pipeline…</div>
      ) : (
        <div className={styles.kanbanBoard}>
          {stages.map(stage => {
            const cards = inStage(stage.id);
            const isOver = dragOver === stage.id;
            return (
              <div
                key={stage.id}
                className={`${styles.kanbanCol} ${isOver ? styles.kanbanColOver : ""}`}
                onDragOver={e => { e.preventDefault(); setDragOver(stage.id); }}
                onDragLeave={e => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(null);
                }}
                onDrop={e => {
                  e.preventDefault(); setDragOver(null);
                  if (dragging.current) { patchStage(dragging.current, stage.id); dragging.current = null; }
                }}
              >
                {/* Column header */}
                <div className={styles.kanbanColHeader} style={{ borderTopColor: stage.color }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className={styles.kanbanColTitle}>{stage.label}</span>
                    <span className={styles.kanbanColBadge} style={{ background: stage.color }}>
                      {cards.length}
                    </span>
                  </div>
                  {stageVal(stage.id) > 0 && (
                    <span className={styles.kanbanColValue}>{fmtV(stageVal(stage.id))}</span>
                  )}
                </div>

                {/* Cards */}
                <div className={styles.kanbanCards}>
                  {cards.length === 0 && (
                    <div className={styles.kanbanEmpty}>Drop here</div>
                  )}
                  {cards.map(lead => {
                    const src = SOURCE_META[lead.source] ?? SOURCE_META.OTHER;
                    const tags = lead.tags ? lead.tags.split(",").map(t => t.trim()).filter(Boolean) : [];
                    const val  = parseFloat(lead.value) || 0;
                    const vis  = (id: string) => cardPrefs.visible.includes(id);
                    const compact   = cardPrefs.layout === "compact";
                    const unlabeled = cardPrefs.layout === "unlabeled";

                    return (
                      <div
                        key={lead.id}
                        className={`${styles.kanbanCard} ${compact ? styles.kanbanCardCompact : ""}`}
                        draggable
                        onDragStart={() => { dragging.current = lead.id; }}
                        onDragEnd={() => { dragging.current = null; setDragOver(null); }}
                        onClick={() => setModal(lead.id)}
                      >
                        {/* Always: avatar + source badge */}
                        <div className={styles.kanbanCardTop}>
                          <div className={styles.kanbanCardAvatar}
                            style={{ width: compact ? 22 : 26, height: compact ? 22 : 26, fontSize: compact ? "0.6rem" : "0.7rem" }}>
                            {lead.name.charAt(0).toUpperCase()}
                          </div>
                          {vis("source") && (
                            <span className={styles.kanbanCardSrc}
                              style={{ background: src.color + "22", color: src.color, fontSize: compact ? "0.55rem" : "0.62rem" }}>
                              {src.label}
                            </span>
                          )}
                        </div>

                        {/* Contact name — always visible */}
                        <div className={styles.kanbanCardName}
                          style={{ fontSize: compact ? "0.78rem" : "0.84rem" }}>
                          {lead.name}
                        </div>

                        {/* Optional fields */}
                        {vis("opportunityName") && lead.opportunityName && (
                          <div className={styles.kanbanCardOppty} style={{ fontSize: compact ? "0.68rem" : "0.76rem" }}>
                            {!unlabeled && <span className={styles.kanbanFieldLabel}>Opportunity</span>}
                            {lead.opportunityName}
                          </div>
                        )}

                        {vis("company") && lead.company && (
                          <div style={{ fontSize: compact ? "0.68rem" : "0.72rem", color: "#6b7280" }}>
                            {!unlabeled && <span className={styles.kanbanFieldLabel}>Business</span>}
                            {lead.company}
                          </div>
                        )}

                        {vis("service") && lead.service && (
                          <div style={{ fontSize: compact ? "0.64rem" : "0.72rem", color: "#9ca3af" }}>
                            {!unlabeled && <span className={styles.kanbanFieldLabel}>Service</span>}
                            {lead.service}
                          </div>
                        )}

                        {vis("value") && val > 0 && (
                          <div className={styles.kanbanCardValue} style={{ fontSize: compact ? "0.76rem" : "0.82rem" }}>
                            {!unlabeled && <span className={styles.kanbanFieldLabel}>Value</span>}
                            {fmtV(val)}
                          </div>
                        )}

                        {vis("budget") && lead.budget && (
                          <div style={{ fontSize: compact ? "0.64rem" : "0.72rem", color: "#9ca3af" }}>
                            {!unlabeled && <span className={styles.kanbanFieldLabel}>Budget</span>}
                            {lead.budget}
                          </div>
                        )}

                        {vis("notes") && lead.notes && (
                          <div style={{ fontSize: compact ? "0.62rem" : "0.68rem", color: "#9ca3af", fontStyle: "italic", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {lead.notes.replace(/^__request:[^\n]+\n?/, "").slice(0, 60)}
                          </div>
                        )}

                        {vis("tags") && tags.length > 0 && (
                          <div className={styles.kanbanCardTags} style={{ gap: compact ? 2 : 4 }}>
                            {tags.slice(0, 3).map(t => (
                              <span key={t} className={styles.kanbanCardTag}
                                style={{ fontSize: compact ? "0.55rem" : "0.62rem" }}>{t}</span>
                            ))}
                          </div>
                        )}

                        {(vis("date") || vis("email") || vis("phone")) && (
                          <div className={styles.kanbanCardFooter} style={{ marginTop: compact ? 3 : 5 }}>
                            {vis("date") && (
                              <span className={styles.kanbanCardDate}
                                style={{ fontSize: compact ? "0.6rem" : "0.68rem" }}>
                                {new Date(lead.createdAt).toLocaleDateString("en", { month: "short", day: "2-digit" })}
                              </span>
                            )}
                            {vis("email") && lead.email && (
                              <span className={styles.kanbanCardEmail}
                                style={{ fontSize: compact ? "0.6rem" : "0.68rem" }}>{lead.email}</span>
                            )}
                            {vis("phone") && lead.phone && (
                              <span style={{ fontSize: compact ? "0.6rem" : "0.68rem", color: "#9ca3af" }}>{lead.phone}</span>
                            )}
                          </div>
                        )}

                        {vis("updatedAt") && (
                          <div className={styles.kanbanCardUpdated} style={{ fontSize: compact ? "0.56rem" : "0.62rem" }}>
                            ↻ {fmtRelative(lead.updatedAt)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add button */}
                <button className={styles.kanbanAddBtn} onClick={() => setModal(`new:${stage.id}`)}>
                  + Add Lead
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Activity sidebar */}
        <div className={`${styles.activitySidebar} ${activityCollapsed ? styles.activitySidebarCollapsed : ""}`}>
          <div className={styles.activitySidebarHeader}>
            {!activityCollapsed && <span className={styles.activitySidebarTitle}>Recent Activity</span>}
            <div className={styles.activitySidebarActions}>
              {!activityCollapsed && (
                <button
                  className={styles.activitySidebarRefresh}
                  onClick={fetchGlobalActivities}
                  title="Refresh"
                  aria-label="Refresh recent activity"
                ><RefreshCw size={14} /></button>
              )}
              <button
                className={styles.activitySidebarToggle}
                onClick={() => setActivityCollapsed(v => !v)}
                title={activityCollapsed ? "Expand recent activity" : "Collapse recent activity"}
                aria-label={activityCollapsed ? "Expand recent activity" : "Collapse recent activity"}
              >
                {activityCollapsed ? <PanelRightOpen size={15} /> : <PanelRightClose size={15} />}
              </button>
            </div>
          </div>
          {!activityCollapsed && <div className={styles.activitySidebarBody}>
            {actFeedLoading && (
              <div className={styles.activityEmpty}>Loading…</div>
            )}
            {!actFeedLoading && globalActivities.length === 0 && (
              <div className={styles.activityEmpty}>No activity yet.</div>
            )}
            {!actFeedLoading && globalActivities.map(a => {
              const showChange = (a.event === "stage_changed" || a.event === "field_updated") &&
                (a.oldValue !== null || a.newValue !== null);
              return (
                <div
                  key={a.id}
                  className={styles.activitySidebarItem}
                  onClick={() => {
                    setModalInitialTab("activity");
                    setModal(a.leadId);
                  }}
                  title={`Open ${a.leadName ?? "lead"}`}
                >
                  <div className={activityDotClass(a.event, styles)} style={{ marginTop: 2, flexShrink: 0 }} />
                  <div className={styles.activityContent}>
                    <div className={styles.activitySidebarLeadName}>{a.leadName ?? "Unknown lead"}</div>
                    <div className={styles.activityLabel} style={{ fontSize: "0.76rem" }}>{activityLabel(a)}</div>
                    {showChange && (
                      <div className={styles.activityChange}>
                        {a.oldValue && <span className={styles.activityOld}>{a.oldValue}</span>}
                        {a.oldValue && a.newValue && <span className={styles.activityArrow}>→</span>}
                        {a.newValue && <span className={styles.activityNew}>{a.newValue}</span>}
                      </div>
                    )}
                  </div>
                  <span className={styles.activityTime}>{fmtRelative(a.createdAt)}</span>
                </div>
              );
            })}
          </div>}
        </div>
      </div>{/* end leadsMainArea */}

      {/* Manage pipeline panel */}
      {showManage && (
        <ManagePipelinePanel
          stages={stages}
          onChange={updateStages}
          onClose={() => setShowManage(false)}
        />
      )}

      {/* Customize card panel */}
      {showCustomize && (
        <CardCustomizePanel
          prefs={cardPrefs}
          onChange={updatePrefs}
          onClose={() => setShowCustomize(false)}
        />
      )}

      {showCallGuides && <GuideManager onClose={() => setShowCallGuides(false)} />}

      {/* Lead modal */}
      {modal !== null && (
        <LeadModal
          lead={isNewModal
            ? { stage: newStageId, source: "MANUAL", status: "OPEN", value: "0", tags: "", customFields: "{}" }
            : editLead}
          stages={stages}
          onClose={() => { setModal(null); setModalInitialTab("details"); }}
          onSave={handleSave}
          onDelete={modal !== "new" ? () => handleDelete(modal) : undefined}
          initialTab={modalInitialTab}
        />
      )}
    </>
  );
}

const META_COLS_DISPLAY = ["Logo", "Sector / Industria", "Alcance", "Impresiones", "Clics", "CTR", "Conversiones", "Inversión", "Acciones"];
const META_ROW_H = 52;
const META_VISIBLE = 5;

const EMPTY_META_FORM = { sector: "", reach: "", impressions: "", clicks: "", ctr: "", conversions: "", spend: "", imageUrl: "" };

/* ── Portfolio image resize ─────────────────────── */
async function resizePortfolioImage(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1200, maxH = 800;
        let w = img.width, h = img.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.88));
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/* ── Portfolio View ─────────────────────────────── */
const PORTFOLIO_EMPTY_FORM = {
  title: "", url: "", imageUrl: "", videoUrl: "", description: "", category: "", tags: "", featured: false,
  linkType: "direct",
  subPrefix: "", subDomain: "myspecialistcrew.com", replitDomain: "",
};

function PortfolioView({ toast, onDirtyChange }: { toast: (m: string) => void; onDirtyChange?: (dirty: boolean) => void }) {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...PORTFOLIO_EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const { uploadFile, isUploading: isUploadingVideo, progress: videoProgress } = useUpload({
    onSuccess: (res: { objectPath: string }) => {
      const url = `/api/storage${res.objectPath}`;
      setForm(f => ({ ...f, videoUrl: url }));
    },
    onError: () => setFormError("Error al subir el video. Intenta de nuevo."),
  });

  // Build the full subdomain URL whenever subdomain fields change
  const builtSubUrl = form.subPrefix && form.subDomain
    ? `https://${form.subPrefix.replace(/^https?:\/\//, "").replace(/\//g, "")}.${form.subDomain.replace(/^https?:\/\//, "").replace(/\//g, "")}`
    : "";

  // CNAME target = replitDomain stripped of protocol/path
  const cnameTarget = form.replitDomain
    ? form.replitDomain.replace(/^https?:\/\//, "").split("/")[0]
    : "";

  const fetchItems = useCallback(() => {
    setLoading(true);
    fetch("/api/portfolio/admin", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...PORTFOLIO_EMPTY_FORM });
    setFormError("");
    setShowForm(true);
    setTimeout(() => document.getElementById("portfolio-form-top")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const openEdit = (item: PortfolioItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      url: item.url,
      imageUrl: item.imageUrl,
      videoUrl: item.videoUrl || "",
      description: item.description,
      category: item.category,
      tags: item.tags,
      featured: item.featured,
      linkType: "direct",
      subPrefix: "", subDomain: "myspecialistcrew.com", replitDomain: "",
    });
    setFormError("");
    setShowForm(true);
    setTimeout(() => document.getElementById("portfolio-form-top")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const handleImageUpload = async (file: File) => {
    const b64 = await resizePortfolioImage(file);
    setForm(f => ({ ...f, imageUrl: b64 }));
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  const handleSave = async () => {
    if (!form.title.trim()) { setFormError("Title is required."); return; }
    const finalUrl = form.linkType === "subdomain" ? builtSubUrl : form.url;
    setSaving(true); setFormError("");
    try {
      const { subPrefix: _sp, subDomain: _sd, replitDomain: _rd, linkType: _lt, ...apiForm } = form;
      if (editingId) {
        const res = await fetch(`/api/portfolio/admin/${editingId}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          credentials: "include", body: JSON.stringify({ ...apiForm, url: finalUrl }),
        });
        if (!res.ok) throw new Error();
        toast("Project updated");
      } else {
        const res = await fetch("/api/portfolio/admin", {
          method: "POST", headers: { "Content-Type": "application/json" },
          credentials: "include", body: JSON.stringify({ ...apiForm, url: finalUrl }),
        });
        if (!res.ok) throw new Error();
        toast("Project added successfully");
      }
      setForm({ ...PORTFOLIO_EMPTY_FORM });
      setShowForm(false);
      setEditingId(null);
      fetchItems();
    } catch { setFormError("Failed to save. Try again."); }
    finally { setSaving(false); }
  };

  const handleToggle = async (id: string, field: "active" | "featured", val: boolean) => {
    await fetch(`/api/portfolio/admin/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ [field]: !val }),
    });
    fetchItems();
    toast(`${field === "featured" ? "Featured" : "Visibility"} updated`);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this project?")) return;
    await fetch(`/api/portfolio/admin/${id}`, { method: "DELETE", credentials: "include" });
    fetchItems();
    toast("Project deleted");
  };

  const handlePublish = async (id: string) => {
    await fetch(`/api/portfolio/admin/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ status: "published", active: true }),
    });
    fetchItems();
    toast("Project published — now visible on the site");
  };

  const handleUnpublish = async (id: string) => {
    await fetch(`/api/portfolio/admin/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ status: "draft", active: false }),
    });
    fetchItems();
    toast("Project moved back to draft");
  };

  const getSafeHostname = (url: string) => {
    try { return new URL(url).hostname; } catch { return url; }
  };

  return (
    <>
      {showForm && (
        <div className={styles.formPanel} id="portfolio-form-top">
          <div className={styles.formPanelTitle}>{editingId ? "Edit Project" : "Add New Project"}</div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Title *</label>
              <input className={styles.fieldInput} placeholder="Project name" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Link *</label>
              <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnSm}`}
                  style={{ background: form.linkType === "direct" ? "#111" : "transparent", color: form.linkType === "direct" ? "#fff" : "#6b7280", border: "1px solid #e5e7eb" }}
                  onClick={() => setForm(f => ({ ...f, linkType: "direct" }))}
                >
                  Direct Link
                </button>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnSm}`}
                  style={{ background: form.linkType === "subdomain" ? "#111" : "transparent", color: form.linkType === "subdomain" ? "#fff" : "#6b7280", border: "1px solid #e5e7eb" }}
                  onClick={() => setForm(f => ({ ...f, linkType: "subdomain" }))}
                >
                  Subdomain (Hostinger)
                </button>
              </div>

              {form.linkType === "direct" ? (
                <>
                  <input
                    className={styles.fieldInput}
                    placeholder="https://myproject.replit.app"
                    value={form.url}
                    onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
                  />
                  <p style={{ fontSize: "0.73rem", color: "#9ca3af", marginTop: 4 }}>
                    Pega el link directo del proyecto publicado (cualquier dominio).
                  </p>
                </>
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
                    <div>
                      <label className={styles.fieldLabel} style={{ marginBottom: 4, display: "block" }}>Prefijo del subdominio</label>
                      <input
                        className={styles.fieldInput}
                        placeholder="demo"
                        value={form.subPrefix}
                        onChange={e => setForm(f => ({ ...f, subPrefix: e.target.value.trim() }))}
                      />
                      <p style={{ fontSize: "0.7rem", color: "#9ca3af", marginTop: 3 }}>Ej: <code>demo</code> → demo.tudominio.com</p>
                    </div>
                    <div>
                      <label className={styles.fieldLabel} style={{ marginBottom: 4, display: "block" }}>Tu dominio raíz</label>
                      <input
                        className={styles.fieldInput}
                        placeholder="myspecialistcrew.com"
                        value={form.subDomain}
                        onChange={e => setForm(f => ({ ...f, subDomain: e.target.value.trim() }))}
                      />
                    </div>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <label className={styles.fieldLabel} style={{ marginBottom: 4, display: "block" }}>URL del proyecto en Replit (publicado)</label>
                    <input
                      className={styles.fieldInput}
                      placeholder="https://miproyecto.replit.app"
                      value={form.replitDomain}
                      onChange={e => setForm(f => ({ ...f, replitDomain: e.target.value.trim() }))}
                    />
                    <p style={{ fontSize: "0.7rem", color: "#9ca3af", marginTop: 3 }}>
                      El link .replit.app que te da Replit al publicar el proyecto.
                    </p>
                  </div>

                  {/* ── DNS Panel ── */}
                  {(form.subPrefix || cnameTarget) && (
                    <div style={{ background: "#0d0d0d", borderRadius: 6, padding: "14px 16px", marginBottom: 8 }}>
                      <p style={{ fontSize: "0.72rem", fontWeight: 700, color: "#f84125", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10 }}>
                        Campos para Hostinger DNS
                      </p>
                      <div style={{ display: "grid", gridTemplateColumns: "100px 1fr 80px auto", gap: "6px 10px", alignItems: "center" }}>
                        {/* header */}
                        {["Type","Name","TTL","Value / Points to"].map(h => (
                          <span key={h} style={{ fontSize: "0.68rem", color: "#6b7280", fontWeight: 600, letterSpacing: "0.05em" }}>{h}</span>
                        ))}
                        {/* values */}
                        <span style={{ fontFamily: "monospace", fontSize: "0.8rem", color: "#fff", background: "#1f1f1f", padding: "4px 8px", borderRadius: 4 }}>CNAME</span>
                        <span
                          style={{ fontFamily: "monospace", fontSize: "0.8rem", color: "#fff", background: "#1f1f1f", padding: "4px 8px", borderRadius: 4, cursor: "pointer" }}
                          title="Click to copy"
                          onClick={() => navigator.clipboard.writeText(form.subPrefix || "")}
                        >
                          {form.subPrefix || "—"}
                        </span>
                        <span style={{ fontFamily: "monospace", fontSize: "0.8rem", color: "#fff", background: "#1f1f1f", padding: "4px 8px", borderRadius: 4 }}>3600</span>
                        <span
                          style={{ fontFamily: "monospace", fontSize: "0.8rem", color: "#f84125", background: "#1f1f1f", padding: "4px 8px", borderRadius: 4, cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                          title="Click to copy"
                          onClick={() => navigator.clipboard.writeText(cnameTarget || "")}
                        >
                          {cnameTarget || "—"}
                        </span>
                      </div>
                      <p style={{ fontSize: "0.68rem", color: "#6b7280", marginTop: 10, lineHeight: 1.5 }}>
                        Haz click en cualquier valor para copiarlo. Luego en Replit → Deployments → Custom Domain agrega: <span style={{ color: "#fff" }}>{builtSubUrl || `https://${form.subPrefix || "?"}.${form.subDomain}`}</span>
                      </p>
                    </div>
                  )}

                  {builtSubUrl && (
                    <p style={{ fontSize: "0.73rem", color: "#6b7280" }}>
                      URL guardada: <strong style={{ color: "#111" }}>{builtSubUrl}</strong>
                    </p>
                  )}
                </>
              )}
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Category</label>
              <input className={styles.fieldInput} placeholder="Web App, AI, Mobile..." value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Tags (comma separated)</label>
              <input className={styles.fieldInput} placeholder="React, GSAP, Stripe" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Video del proyecto <span style={{ fontWeight: 400, color: "#9ca3af" }}>(opcional)</span></label>
              {/* File upload */}
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/ogg,video/*"
                style={{ display: "none" }}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 50 * 1024 * 1024) { setFormError("El video no puede pesar más de 50 MB."); return; }
                  await uploadFile(file);
                  e.target.value = "";
                }}
              />
              <div style={{ display: "flex", gap: 8, marginBottom: 8, flexWrap: "wrap", alignItems: "center" }}>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnSm}`}
                  style={{ border: "1px solid #e5e7eb" }}
                  onClick={() => videoInputRef.current?.click()}
                  disabled={isUploadingVideo}
                >
                  {isUploadingVideo ? `Subiendo… ${videoProgress}%` : "📹 Subir archivo de video"}
                </button>
                {form.videoUrl && !isUploadingVideo && (
                  <button type="button" className={`${styles.btn} ${styles.btnSm}`} style={{ border: "1px solid #fca5a5", color: "#dc2626" }}
                    onClick={() => setForm(f => ({ ...f, videoUrl: "" }))}>Quitar video</button>
                )}
              </div>
              {/* URL fallback */}
              <input
                className={styles.fieldInput}
                placeholder="O pega un link: YouTube, Vimeo, o .mp4 directo"
                value={form.videoUrl}
                onChange={e => setForm(f => ({ ...f, videoUrl: e.target.value }))}
                disabled={isUploadingVideo}
              />
              {isUploadingVideo && (
                <div style={{ marginTop: 6, height: 4, borderRadius: 2, background: "#e5e7eb", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${videoProgress}%`, background: "#6366f1", transition: "width 0.3s" }} />
                </div>
              )}
              {form.videoUrl && !isUploadingVideo && (
                <p style={{ fontSize: "0.72rem", color: "#16a34a", marginTop: 4 }}>✓ Video listo</p>
              )}
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Cover Image</label>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                {form.imageUrl && (
                  <img src={form.imageUrl} alt="preview" style={{ width: 80, height: 56, borderRadius: 8, objectFit: "cover", border: "1px solid #e5e7eb", flexShrink: 0 }} />
                )}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className={`${styles.btn} ${styles.btnSm}`} style={{ border: "1px solid #e5e7eb" }} onClick={() => imageInputRef.current?.click()}>
                    {form.imageUrl ? "Cambiar foto" : "Subir foto"}
                  </button>
                  {form.imageUrl && (
                    <button type="button" className={`${styles.btn} ${styles.btnSm}`} style={{ color: "#ef4444", background: "transparent", border: "1px solid #ef4444" }} onClick={() => setForm(f => ({ ...f, imageUrl: "" }))}>
                      Quitar
                    </button>
                  )}
                </div>
                <input ref={imageInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={e => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); }} />
              </div>
              <input className={styles.fieldInput} placeholder="O pega una URL: /portfolio/name.png  o  https://..." value={form.imageUrl.startsWith("data:") ? "" : form.imageUrl} onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))} />
              {form.imageUrl.startsWith("data:") && <p style={{ fontSize: "0.72rem", color: "#6b7280", marginTop: 3 }}>Foto cargada ✓ — se guardará junto con el proyecto.</p>}
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Description</label>
              <textarea className={styles.fieldTextarea} placeholder="Short description..." value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} />
            </div>
            <div className={styles.field}>
              <label className={`${styles.checkRow} ${styles.fieldLabel}`} style={{ marginTop: 8 }}>
                <input type="checkbox" checked={form.featured} onChange={e => setForm(f => ({ ...f, featured: e.target.checked }))} />
                <span style={{ fontWeight: 500, fontSize: "0.82rem", color: "#374151" }}>Mark as Featured</span>
              </label>
            </div>
          </div>
          {formError && <p className={styles.formPanelError}>{formError}</p>}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={handleSave} disabled={saving}>{saving ? "Saving..." : editingId ? "Update Project" : "Save Project"}</button>
            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => { setShowForm(false); setEditingId(null); }}>Cancel</button>
          </div>
        </div>
      )}

      {/* ── Meta Ads Results Table ─────────────────────────────────── */}
      <MetaAdsAdminSection toast={toast} onDirtyChange={onDirtyChange} />

      <div className={styles.tableWrap}>
        <div className={styles.tableHeader}>
          <span className={styles.tableTitle}>Portfolio Projects ({items.length})</span>
          <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={showForm && !editingId ? () => { setShowForm(false); setEditingId(null); } : openAdd}>
            {showForm && !editingId ? "Cancel" : "+ Add Project"}
          </button>
        </div>

        {loading ? (
          <div className={styles.empty}>Loading projects...</div>
        ) : items.length === 0 ? (
          <div className={styles.empty}>No projects yet. Add your first one above.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Title</th><th>Category</th><th>URL</th><th>Tags</th><th>Featured</th><th>Visibility</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {items.map(item => {
                const isDraft = !item.status || item.status === "draft";
                return (
                <tr key={item.id}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <div className={styles.leadName}>{item.title}</div>
                      {isDraft && (
                        <span style={{ fontSize: "0.6rem", fontWeight: 700, color: "#f59e0b", background: "rgba(245,158,11,0.12)", border: "1px solid rgba(245,158,11,0.3)", borderRadius: 4, padding: "1px 6px", textTransform: "uppercase", letterSpacing: "0.06em", flexShrink: 0 }}>
                          Draft
                        </span>
                      )}
                    </div>
                    {item.description && <div className={styles.leadSub}>{item.description.slice(0, 60)}{item.description.length > 60 ? "…" : ""}</div>}
                  </td>
                  <td className={styles.muted}>{item.category || "—"}</td>
                  <td>
                    {item.url ? (
                      <a href={item.url} target="_blank" rel="noopener noreferrer" className={styles.urlLink}>
                        {getSafeHostname(item.url)}
                      </a>
                    ) : <span className={styles.muted}>—</span>}
                  </td>
                  <td>
                    {item.tags ? (
                      <div className={styles.tagList}>
                        {item.tags.split(",").map(t => t.trim()).filter(Boolean).slice(0, 3).map(t => (
                          <span key={t} className={styles.tag}>{t}</span>
                        ))}
                      </div>
                    ) : <span className={styles.muted}>—</span>}
                  </td>
                  <td>
                    <span className={`${styles.pill} ${item.featured ? styles.pillFeatured : styles.pillHidden}`}>
                      {item.featured ? "★ Featured" : "No"}
                    </span>
                  </td>
                  <td>
                    {isDraft ? (
                      <span className={`${styles.pill} ${styles.pillHidden}`}>Draft</span>
                    ) : (
                      <span className={`${styles.pill} ${item.active ? styles.pillActive : styles.pillHidden}`}>
                        {item.active ? "Published" : "Hidden"}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className={styles.actionGroup}>
                      <button className={styles.btnIcon} onClick={() => handleToggle(item.id, "featured", item.featured)} title="Toggle featured">★</button>
                      <button
                        className={`${styles.btn} ${styles.btnSm}`}
                        style={{ background: "transparent", color: "#374151", border: "1px solid #d1d5db" }}
                        onClick={() => openEdit(item)}
                        title="Edit project"
                      >Edit</button>
                      {isDraft ? (
                        <button
                          className={`${styles.btn} ${styles.btnSm}`}
                          style={{ background: "#16a34a", color: "#fff", border: "none" }}
                          onClick={() => handlePublish(item.id)}
                          title="Publish — makes it visible on the website"
                        >Publish</button>
                      ) : (
                        <button
                          className={`${styles.btn} ${styles.btnSm}`}
                          style={{ background: "transparent", color: "#6b7280", border: "1px solid #e5e7eb" }}
                          onClick={() => handleUnpublish(item.id)}
                          title="Move back to draft — hides from website"
                        >Unpublish</button>
                      )}
                      <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={() => handleDelete(item.id)}>Del</button>
                    </div>
                  </td>
                </tr>
              );})}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

/* ── Clients View ───────────────────────────────── */
function ClientsView({ toast, navigate }: { toast: (m: string) => void; navigate: (v: View) => void }) {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", email: "", password: "" });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [newProjectTitle, setNewProjectTitle] = useState<Record<string, string>>({});
  const [addingProject, setAddingProject] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState<Record<string, string>>({});
  const [addingTask,        setAddingTask]        = useState<string | null>(null);
  const [editingTaskId,     setEditingTaskId]     = useState<string | null>(null);
  const [editingTaskTitle,  setEditingTaskTitle]  = useState("");
  const [convertingUser,    setConvertingUser]    = useState<string | null>(null);

  const fetchUsers = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/users", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setUsers(d.users || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleCreateUser = async () => {
    if (!createForm.name || !createForm.email || !createForm.password) {
      setCreateError("All fields are required"); return;
    }
    setCreating(true); setCreateError("");
    const res = await fetch("/api/admin/users", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify(createForm),
    });
    const data = await res.json();
    setCreating(false);
    if (!res.ok) { setCreateError(data.error || "Failed to create"); return; }
    setCreateForm({ name: "", email: "", password: "" });
    setShowCreateForm(false);
    fetchUsers();
    toast("Client account created");
  };

  const handleCreateProject = async (userId: string, title?: string) => {
    const t = title || newProjectTitle[userId] || "New Project";
    const res = await fetch("/api/admin/projects", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ userId, title: t }),
    });
    if (res.ok) {
      setNewProjectTitle(p => ({ ...p, [userId]: "" }));
      setAddingProject(null);
      fetchUsers(); toast("Project created");
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!confirm("Delete this project and all its tasks?")) return;
    await fetch(`/api/admin/projects/${projectId}`, { method: "DELETE", credentials: "include" });
    fetchUsers(); toast("Project deleted");
  };

  const handleToggleTask = async (taskId: string, current: boolean) => {
    await fetch(`/api/admin/tasks/${taskId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ completed: !current }),
    });
    fetchUsers();
  };

  const handleDeleteTask = async (taskId: string) => {
    await fetch(`/api/admin/tasks/${taskId}`, { method: "DELETE", credentials: "include" });
    fetchUsers();
  };

  const handleAddTask = async (projectId: string) => {
    const title = newTaskTitle[projectId]?.trim();
    if (!title) return;
    await fetch(`/api/admin/projects/${projectId}/tasks`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ title }),
    });
    setNewTaskTitle(p => ({ ...p, [projectId]: "" }));
    setAddingTask(null);
    fetchUsers(); toast("Task added");
  };

  const handleRenameTask = async (taskId: string, title: string) => {
    if (!title.trim()) { setEditingTaskId(null); return; }
    await fetch(`/api/admin/tasks/${taskId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ title: title.trim() }),
    });
    setEditingTaskId(null); fetchUsers();
  };

  const handleClientToContact = async (u: UserRecord) => {
    if (!u.name && !u.email) { toast("El usuario no tiene nombre ni email"); return; }
    setConvertingUser(u.id);
    try {
      const res = await fetch("/api/admin/contacts", {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ name: u.name || u.email, email: u.email, source: "MANUAL" }),
      });
      if (res.ok)             toast("Contacto creado ✓");
      else if (res.status === 409) toast("Ya existe un contacto con ese email");
      else                    toast("Error al crear contacto");
    } finally {
      setConvertingUser(null);
    }
  };

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    return !q || (u.name || "").toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q);
  });

  return (
    <>
      <div className={styles.statCard} style={{ marginBottom: 16, display: "flex", gap: 10, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
        <span>Invitaciones, plantillas y seguimiento de formularios estan en su propia pestana.</span>
        <button className={styles.btn} onClick={() => navigate("forms")} data-testid="link-clients-to-forms">Ir a Formularios</button>
      </div>
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Total Users</div>
          <div className={styles.statValue}>{users.length}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Active Projects</div>
          <div className={styles.statValue}>{users.reduce((a, u) => a + u.projects.length, 0)}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Ideas Generated</div>
          <div className={styles.statValue}>{users.reduce((a, u) => a + u.chats.length, 0)}</div>
        </div>
      </div>

      {showCreateForm && (
        <div className={styles.formPanel}>
          <div className={styles.formPanelTitle}>Create Client Account</div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Full Name *</label>
              <input className={styles.fieldInput} placeholder="Jane Smith" value={createForm.name}
                onChange={e => setCreateForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Email *</label>
              <input className={styles.fieldInput} type="email" placeholder="jane@company.com" value={createForm.email}
                onChange={e => setCreateForm(f => ({ ...f, email: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Temporary Password *</label>
              <input className={styles.fieldInput} type="password" placeholder="min. 6 characters" value={createForm.password}
                onChange={e => setCreateForm(f => ({ ...f, password: e.target.value }))} />
            </div>
          </div>
          {createError && <p className={styles.formPanelError}>{createError}</p>}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={handleCreateUser} disabled={creating}>
              {creating ? "Creating..." : "Create Account"}
            </button>
            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => { setShowCreateForm(false); setCreateError(""); }}>Cancel</button>
          </div>
        </div>
      )}

      <div className={styles.tableWrap}>
        <div className={styles.tableHeader}>
          <span className={styles.tableTitle}>Clients & Users ({filtered.length})</span>
          <div style={{ display: "flex", gap: 8 }}>
            <input className={styles.searchBar} placeholder="Search name or email..." value={search} onChange={e => setSearch(e.target.value)} />
            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={() => setShowCreateForm(v => !v)}>
              {showCreateForm ? "Cancel" : "+ New Client"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className={styles.empty}>Loading clients...</div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>No clients yet.</div>
        ) : (
          <table>
            <thead>
              <tr><th>User</th><th>Role</th><th>Projects</th><th>Ideas</th><th>Progress</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map(u => {
                const totalTasks = u.projects.reduce((a, p) => a + p.tasks.length, 0);
                const doneTasks = u.projects.reduce((a, p) => a + p.tasks.filter(t => t.completed).length, 0);
                const pct = totalTasks === 0 ? 0 : Math.round(doneTasks / totalTasks * 100);
                return (
                  <>
                    <tr
                      key={u.id}
                      className={`${styles.trClickable} ${expanded === u.id ? styles.trExpanded : ""}`}
                      onClick={() => setExpanded(expanded === u.id ? null : u.id)}
                    >
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div className={styles.avatar}>{(u.name || "?").charAt(0).toUpperCase()}</div>
                          <div>
                            <div className={styles.leadName}>{u.name || "Anonymous"}</div>
                            <div className={styles.leadSub}>{u.email || "—"}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`${styles.pill} ${u.role === "ADMIN" ? styles.pillAdmin : styles.pillClient}`}>
                          {u.role}
                        </span>
                      </td>
                      <td className={styles.muted}>{u.projects.length}</td>
                      <td className={styles.muted}>{u.chats.length}</td>
                      <td>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <div className={styles.progressBar}>
                            <div className={styles.progressFill} style={{ width: `${pct}%` }} />
                          </div>
                          <span className={styles.muted} style={{ fontSize: "0.76rem", whiteSpace: "nowrap" }}>{pct}%</span>
                        </div>
                      </td>
                      <td className={styles.muted}>{doneTasks}/{totalTasks} tasks</td>
                    </tr>

                    {expanded === u.id && (
                      <tr key={`${u.id}-detail`}>
                        <td colSpan={6} style={{ padding: 0 }}>
                          <div className={styles.clientDetail}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                <div className={styles.clientDetailTitle} style={{ marginBottom: 0 }}>Projects</div>
                                <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} style={{ fontSize: "0.7rem", opacity: 0.8 }}
                                  onClick={e => { e.stopPropagation(); handleClientToContact(u); }}
                                  disabled={convertingUser === u.id} title="Crear contacto desde este cliente">
                                  {convertingUser === u.id ? "…" : "→ Contactos"}
                                </button>
                              </div>
                              {addingProject !== u.id ? (
                                <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`}
                                  onClick={e => { e.stopPropagation(); setAddingProject(u.id); }}>
                                  + Add Project
                                </button>
                              ) : (
                                <div style={{ display: "flex", gap: 6 }} onClick={e => e.stopPropagation()}>
                                  <input
                                    className={styles.fieldInput}
                                    style={{ padding: "4px 8px", fontSize: "0.82rem", width: 180 }}
                                    placeholder="Project name..."
                                    value={newProjectTitle[u.id] || ""}
                                    onChange={e => setNewProjectTitle(p => ({ ...p, [u.id]: e.target.value }))}
                                    onKeyDown={e => { if (e.key === "Enter") handleCreateProject(u.id, newProjectTitle[u.id]); }}
                                    autoFocus
                                  />
                                  <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`}
                                    onClick={() => handleCreateProject(u.id, newProjectTitle[u.id])}>Save</button>
                                  <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
                                    onClick={() => setAddingProject(null)}>✕</button>
                                </div>
                              )}
                            </div>

                            {u.projects.length === 0 && addingProject !== u.id && (
                              <span style={{ fontSize: "0.84rem", color: "#9ca3af" }}>No projects yet. Click "+ Add Project" to create one.</span>
                            )}

                            {u.projects.map(proj => (
                              <div key={proj.id} className={styles.projectBox}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <div className={styles.projectBoxTitle}>{proj.title}</div>
                                  <div style={{ display: "flex", gap: 4 }} onClick={e => e.stopPropagation()}>
                                    <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
                                      style={{ fontSize: "0.72rem" }}
                                      onClick={() => setAddingTask(addingTask === proj.id ? null : proj.id)}>
                                      + Task
                                    </button>
                                    <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`}
                                      onClick={() => handleDeleteProject(proj.id)}>Del</button>
                                  </div>
                                </div>

                                {proj.tasks.map(task => (
                                  <div key={task.id} style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    {editingTaskId === task.id ? (
                                      <div style={{ flex: 1, display: "flex", gap: 4 }} onClick={e => e.stopPropagation()}>
                                        <input autoFocus value={editingTaskTitle}
                                          onChange={e => setEditingTaskTitle(e.target.value)}
                                          onKeyDown={e => { if (e.key === "Enter") handleRenameTask(task.id, editingTaskTitle); if (e.key === "Escape") setEditingTaskId(null); }}
                                          onBlur={() => { if (editingTaskTitle.trim()) handleRenameTask(task.id, editingTaskTitle); else setEditingTaskId(null); }}
                                          style={{ flex: 1, padding: "2px 8px", fontSize: "0.82rem", borderRadius: 4, border: "1px solid rgba(255,255,255,0.25)", outline: "none", background: "rgba(255,255,255,0.1)", color: "#f9fafb" }} />
                                      </div>
                                    ) : (
                                      <label className={styles.taskItem} style={{ flex: 1 }}
                                        onClick={e => { e.stopPropagation(); handleToggleTask(task.id, task.completed); }}>
                                        <input type="checkbox" checked={task.completed} readOnly />
                                        <span className={task.completed ? styles.taskDone : ""}
                                          onDoubleClick={e => { e.stopPropagation(); setEditingTaskId(task.id); setEditingTaskTitle(task.title); }}
                                          title="Doble-clic para renombrar">
                                          {task.title}
                                        </span>
                                      </label>
                                    )}
                                    <button
                                      style={{ background: "none", border: "none", color: "#d1d5db", cursor: "pointer", fontSize: "0.75rem", padding: "0 2px", flexShrink: 0 }}
                                      onClick={e => { e.stopPropagation(); handleDeleteTask(task.id); }}
                                      title="Remove task"
                                    >✕</button>
                                  </div>
                                ))}

                                {addingTask === proj.id && (
                                  <div style={{ display: "flex", gap: 6, marginTop: 6 }} onClick={e => e.stopPropagation()}>
                                    <input
                                      className={styles.fieldInput}
                                      style={{ padding: "4px 8px", fontSize: "0.82rem", flex: 1 }}
                                      placeholder="Task name..."
                                      value={newTaskTitle[proj.id] || ""}
                                      onChange={e => setNewTaskTitle(p => ({ ...p, [proj.id]: e.target.value }))}
                                      onKeyDown={e => { if (e.key === "Enter") handleAddTask(proj.id); }}
                                      autoFocus
                                    />
                                    <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`}
                                      onClick={() => handleAddTask(proj.id)}>Add</button>
                                    <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
                                      onClick={() => setAddingTask(null)}>✕</button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

/* ── Invoices View ──────────────────────────────── */
const INV_STATUSES = ["DRAFT", "SENT", "PAID", "OVERDUE"] as const;
const INV_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft", SENT: "Sent", PAID: "Paid", OVERDUE: "Overdue",
};
const INV_STATUS_COLORS: Record<string, string> = {
  DRAFT: "#9ca3af", SENT: "#3b82f6", PAID: "#22c55e", OVERDUE: "#ef4444",
};
const CURRENCIES = ["USD", "EUR", "MXN", "GBP"] as const;

function InvoicesView({ toast }: { toast: (m: string) => void }) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [users, setUsers] = useState<{ id: string; name: string | null; email: string | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [form, setForm] = useState({
    clientName: "", clientEmail: "", title: "", amount: "",
    currency: "USD", status: "DRAFT", dueDate: "", notes: "", userId: "", sendEmail: false,
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const fetchAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/admin/invoices", { credentials: "include" }).then(r => r.json()).catch(() => ({ invoices: [] })),
      fetch("/api/admin/users", { credentials: "include" }).then(r => r.json()).catch(() => ({ users: [] })),
    ]).then(([inv, usr]) => {
      setInvoices(inv.invoices || []);
      setUsers(usr.users || []);
      setLoading(false);
    });
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleUserSelect = (userId: string) => {
    const u = users.find(x => x.id === userId);
    setForm(f => ({
      ...f,
      userId,
      clientName: u?.name || f.clientName,
      clientEmail: u?.email || f.clientEmail,
    }));
  };

  const handleCreate = async () => {
    if (!form.clientName || !form.title) { setFormError("Client name and title are required"); return; }
    setSaving(true); setFormError("");
    const res = await fetch("/api/admin/invoices", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include",
       body: JSON.stringify({ ...form, userId: form.userId || null }),
    });
    setSaving(false);
    if (!res.ok) { setFormError("Failed to save. Try again."); return; }
    const result = await res.json().catch(() => ({}));
    setForm({ clientName: "", clientEmail: "", title: "", amount: "", currency: "USD", status: "DRAFT", dueDate: "", notes: "", userId: "", sendEmail: false });
    setShowForm(false);
    fetchAll();
    toast(result.emailSent ? "Invoice created and emailed" : "Invoice created");
  };

  const handleStatus = async (id: string, status: string) => {
    await fetch(`/api/admin/invoices/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ status }),
    });
    fetchAll(); toast(`Invoice → ${INV_STATUS_LABELS[status]}`);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this invoice?")) return;
    await fetch(`/api/admin/invoices/${id}`, { method: "DELETE", credentials: "include" });
    fetchAll(); toast("Invoice deleted");
  };

  const statusCounts = INV_STATUSES.reduce(
    (acc, s) => ({ ...acc, [s]: invoices.filter(i => i.status === s).length }),
    {} as Record<string, number>
  );
  const totalRevenue = invoices.filter(i => i.status === "PAID").reduce((a, i) => a + parseFloat(i.amount || "0"), 0);
  const filtered = statusFilter === "ALL" ? invoices : invoices.filter(i => i.status === statusFilter);

  const fmtMoney = (amount: string, currency: string) => {
    const n = parseFloat(amount || "0");
    return isNaN(n) ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD" }).format(n);
  };

  return (
    <>
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Total Invoices</div>
          <div className={`${styles.statValue} ${styles.statAccent}`}>{invoices.length}</div>
        </div>
        {INV_STATUSES.map(s => (
          <div key={s} className={styles.statCard}
            style={{ cursor: "pointer", borderColor: statusFilter === s ? INV_STATUS_COLORS[s] : undefined }}
            onClick={() => setStatusFilter(statusFilter === s ? "ALL" : s)}>
            <div className={styles.statLabel}>{INV_STATUS_LABELS[s]}</div>
            <div className={styles.statValue} style={{ color: statusFilter === s ? INV_STATUS_COLORS[s] : undefined }}>
              {statusCounts[s] || 0}
            </div>
          </div>
        ))}
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Revenue Collected</div>
          <div className={`${styles.statValue} ${styles.statAccent}`}>${totalRevenue.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</div>
        </div>
      </div>

      {showForm && (
        <div className={styles.formPanel}>
          <div className={styles.formPanelTitle}>New Invoice</div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Link to existing client</label>
              <select className={styles.fieldInput} value={form.userId} onChange={e => handleUserSelect(e.target.value)}>
                <option value="">— Standalone invoice —</option>
                {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Client Name *</label>
              <input className={styles.fieldInput} placeholder="Jane Smith" value={form.clientName}
                onChange={e => setForm(f => ({ ...f, clientName: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Client Email</label>
              <input className={styles.fieldInput} type="email" placeholder="jane@company.com" value={form.clientEmail}
                onChange={e => setForm(f => ({ ...f, clientEmail: e.target.value }))} />
            </div>
            <label className={styles.checkRow} style={{ alignSelf: "end", paddingBottom: 8 }}>
              <input type="checkbox" checked={form.sendEmail}
                onChange={e => setForm(f => ({ ...f, sendEmail: e.target.checked }))} />
              Send invoice email to client
            </label>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Invoice Title / Description *</label>
              <input className={styles.fieldInput} placeholder="e.g. Web App Development — Phase 1" value={form.title}
                onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Amount</label>
              <input className={styles.fieldInput} type="number" min="0" step="0.01" placeholder="0.00" value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Currency</label>
              <select className={styles.fieldInput} value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))}>
                {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Status</label>
              <select className={styles.fieldInput} value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                {INV_STATUSES.map(s => <option key={s} value={s}>{INV_STATUS_LABELS[s]}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Due Date</label>
              <input className={styles.fieldInput} type="date" value={form.dueDate}
                onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Notes</label>
              <textarea className={styles.fieldTextarea} placeholder="Payment terms, scope details..." value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
            </div>
          </div>
          {formError && <p className={styles.formPanelError}>{formError}</p>}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={handleCreate} disabled={saving}>
              {saving ? "Saving..." : "Create Invoice"}
            </button>
            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => { setShowForm(false); setFormError(""); }}>Cancel</button>
          </div>
        </div>
      )}

      <div className={styles.tableWrap}>
        <div className={styles.tableHeader}>
          <span className={styles.tableTitle}>Invoices ({filtered.length})</span>
          <div style={{ display: "flex", gap: 8 }}>
            <select className={styles.filterSelect} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="ALL">All statuses</option>
              {INV_STATUSES.map(s => <option key={s} value={s}>{INV_STATUS_LABELS[s]}</option>)}
            </select>
            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={() => setShowForm(v => !v)}>
              {showForm ? "Cancel" : "+ New Invoice"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className={styles.empty}>Loading invoices...</div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>No invoices yet. Create your first one above.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Client</th><th>Invoice</th><th>Amount</th><th>Due Date</th><th>Date</th><th>Status</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map(inv => (
                <>
                  <tr
                    key={inv.id}
                    className={`${styles.trClickable} ${expanded === inv.id ? styles.trExpanded : ""}`}
                    onClick={() => setExpanded(expanded === inv.id ? null : inv.id)}
                  >
                    <td>
                      <div className={styles.leadName}>{inv.clientName}</div>
                      <div className={styles.leadSub}>{inv.clientEmail || "—"}</div>
                    </td>
                    <td><div className={styles.leadName}>{inv.title}</div></td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: "0.95rem" }}>{fmtMoney(inv.amount, inv.currency)}</div>
                      <div className={styles.leadSub}>{inv.currency}</div>
                    </td>
                    <td className={styles.muted}>{inv.dueDate || "—"}</td>
                    <td className={styles.muted}>{new Date(inv.createdAt).toLocaleDateString("en", { month: "short", day: "2-digit", year: "numeric" })}</td>
                    <td onClick={e => e.stopPropagation()}>
                      <select
                        className={styles.stageSelect}
                        value={inv.status}
                        style={{ borderColor: INV_STATUS_COLORS[inv.status], color: INV_STATUS_COLORS[inv.status] }}
                        onChange={e => handleStatus(inv.id, e.target.value)}
                      >
                        {INV_STATUSES.map(s => <option key={s} value={s}>{INV_STATUS_LABELS[s]}</option>)}
                      </select>
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={() => handleDelete(inv.id)}>✕</button>
                    </td>
                  </tr>
                  {expanded === inv.id && inv.notes && (
                    <tr key={`${inv.id}-exp`} className={styles.expandRow}>
                      <td colSpan={7}>
                        <div className={styles.expandBody}>
                          <strong>Notes</strong>{inv.notes}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

/* ── Requests View ──────────────────────────────── */
type ProjectRequest = {
  id: string; title: string; type: string; description: string;
  budget: string | null; timeline: string | null; status: string;
  createdAt: string; userName: string | null; userEmail: string | null;
};

const REQ_STATUSES = ["PENDING", "REVIEWED", "APPROVED", "REJECTED"] as const;
const REQ_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending", REVIEWED: "Under Review", APPROVED: "Approved", REJECTED: "Rejected",
};
const REQ_STATUS_COLORS: Record<string, string> = {
  PENDING: "#f59e0b", REVIEWED: "#3b82f6", APPROVED: "#22c55e", REJECTED: "#ef4444",
};
const PROJECT_TYPE_LABELS: Record<string, string> = {
  webapp: "Web App", mobile: "Mobile App", ai: "AI / Automation",
  ecommerce: "E-commerce", design: "UI/UX Design", other: "Other",
};
const BUDGET_LABELS: Record<string, string> = {
  under_5k: "Under $5K", "5k_15k": "$5K–$15K", "15k_50k": "$15K–$50K",
  "50k_plus": "$50K+", discuss: "Let's discuss",
};
const TIMELINE_LABELS: Record<string, string> = {
  asap: "ASAP", "1_month": "1 month", "1_3_months": "1–3 months",
  "3_6_months": "3–6 months", flexible: "Flexible",
};

function RequestsView({ toast }: { toast: (m: string) => void }) {
  const [requests, setRequests] = useState<ProjectRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [converting, setConverting] = useState<string | null>(null);

  const fetchRequests = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/requests", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setRequests(d.requests || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => { fetchRequests(); }, [fetchRequests]);

  const handleStatus = async (id: string, status: string) => {
    await fetch(`/api/admin/requests/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ status }),
    });
    fetchRequests();
    toast(`Status → ${REQ_STATUS_LABELS[status]}`);
  };

  const addToPipeline = async (requestId: string) => {
    setConverting(requestId);
    const res = await fetch(`/api/admin/leads/from-request/${requestId}`, {
      method: "POST", credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    setConverting(null);
    if (res.ok) {
      toast(data.alreadyExists ? "Already in pipeline" : "Added to Leads pipeline ✓");
    } else {
      toast("Could not add to pipeline");
    }
  };

  const statusCounts = REQ_STATUSES.reduce(
    (acc, s) => ({ ...acc, [s]: requests.filter(r => r.status === s).length }),
    {} as Record<string, number>
  );

  const filtered = statusFilter === "ALL"
    ? requests
    : requests.filter(r => r.status === statusFilter);

  return (
    <>
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Total Requests</div>
          <div className={`${styles.statValue} ${styles.statAccent}`}>{requests.length}</div>
        </div>
        {REQ_STATUSES.map(s => (
          <div
            key={s}
            className={styles.statCard}
            style={{ cursor: "pointer", borderColor: statusFilter === s ? "var(--orange,#f84125)" : undefined }}
            onClick={() => setStatusFilter(statusFilter === s ? "ALL" : s)}
          >
            <div className={styles.statLabel}>{REQ_STATUS_LABELS[s]}</div>
            <div className={`${styles.statValue} ${statusFilter === s ? styles.statAccent : ""}`}>{statusCounts[s] || 0}</div>
          </div>
        ))}
      </div>

      <div className={styles.tableWrap}>
        <div className={styles.tableHeader}>
          <span className={styles.tableTitle}>Project Requests ({filtered.length})</span>
          <div style={{ display: "flex", gap: 8 }}>
            <select className={styles.filterSelect} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="ALL">All statuses</option>
              {REQ_STATUSES.map(s => <option key={s} value={s}>{REQ_STATUS_LABELS[s]}</option>)}
            </select>
            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={fetchRequests}>↻</button>
          </div>
        </div>

        {loading ? (
          <div className={styles.empty}>Loading requests...</div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>No project requests yet.</div>
        ) : (
          <table>
            <thead>
              <tr><th>Client</th><th>Project</th><th>Type</th><th>Budget</th><th>Timeline</th><th>Date</th><th>Status</th></tr>
            </thead>
            <tbody>
              {filtered.map(req => (
                <>
                  <tr
                    key={req.id}
                    className={`${styles.trClickable} ${expanded === req.id ? styles.trExpanded : ""}`}
                    onClick={() => setExpanded(expanded === req.id ? null : req.id)}
                  >
                    <td>
                      <div className={styles.leadName}>{req.userName || "—"}</div>
                      <div className={styles.leadSub}>{req.userEmail || "—"}</div>
                    </td>
                    <td><div className={styles.leadName}>{req.title}</div></td>
                    <td><span className={styles.leadService}>{PROJECT_TYPE_LABELS[req.type] ?? req.type}</span></td>
                    <td className={styles.muted}>{req.budget ? (BUDGET_LABELS[req.budget] ?? req.budget) : "—"}</td>
                    <td className={styles.muted}>{req.timeline ? (TIMELINE_LABELS[req.timeline] ?? req.timeline) : "—"}</td>
                    <td className={styles.muted}>{new Date(req.createdAt).toLocaleDateString("en", { month: "short", day: "2-digit", year: "numeric" })}</td>
                    <td onClick={e => e.stopPropagation()}>
                      <select
                        className={styles.stageSelect}
                        value={req.status}
                        style={{ borderColor: REQ_STATUS_COLORS[req.status], color: REQ_STATUS_COLORS[req.status] }}
                        onChange={e => handleStatus(req.id, e.target.value)}
                      >
                        {REQ_STATUSES.map(s => <option key={s} value={s}>{REQ_STATUS_LABELS[s]}</option>)}
                      </select>
                    </td>
                    <td onClick={e => e.stopPropagation()}>
                      <button
                        className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
                        style={{ fontSize: "0.7rem", whiteSpace: "nowrap" }}
                        onClick={() => addToPipeline(req.id)}
                        disabled={converting === req.id}
                        title="Create a lead in the pipeline from this request"
                      >
                        {converting === req.id ? "…" : "+ Pipeline"}
                      </button>
                    </td>
                  </tr>
                  {expanded === req.id && (
                    <tr key={`${req.id}-exp`} className={styles.expandRow}>
                      <td colSpan={8}>
                        <div className={styles.expandBody}>
                          <strong>Project Description</strong>
                          {req.description || "No description provided."}
                        </div>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

/* ── FAQ View ───────────────────────────────────── */
type FaqQuestion = {
  id: string; name: string; email: string; phone: string | null;
  question: string; answer: string | null; status: string; createdAt: string;
};
type FaqItem = {
  id: string; category: string; question: string; answer: string;
  sortOrder: string; active: boolean;
};

const BLANK_ITEM = { category: "", question: "", answer: "", sortOrder: "0" };

function FaqView({ toast }: { toast: (m: string) => void }) {
  const [tab, setTab] = useState<"questions" | "content">("questions");

  /* ─ Submitted questions ─ */
  const [questions, setQuestions] = useState<FaqQuestion[]>([]);
  const [qLoading, setQLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "ANSWERED">("PENDING");
  const [answering, setAnswering] = useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const fetchQuestions = useCallback(() => {
    setQLoading(true);
    fetch("/api/admin/faq", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setQuestions(d.questions || []); setQLoading(false); })
      .catch(() => setQLoading(false));
  }, []);

  useEffect(() => { fetchQuestions(); }, [fetchQuestions]);

  const handleAnswer = async (id: string) => {
    const answer = answerDraft[id]?.trim();
    if (!answer) return;
    setSaving(id);
    await fetch(`/api/admin/faq/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ answer }),
    });
    setSaving(null); setAnswering(null);
    setAnswerDraft(d => ({ ...d, [id]: "" }));
    fetchQuestions(); toast("Respuesta guardada");
  };

  const handleDeleteQ = async (id: string) => {
    if (!confirm("¿Eliminar esta pregunta?")) return;
    await fetch(`/api/admin/faq/${id}`, { method: "DELETE", credentials: "include" });
    fetchQuestions(); toast("Pregunta eliminada");
  };

  /* ─ FAQ content items ─ */
  const [items, setItems] = useState<FaqItem[]>([]);
  const [iLoading, setILoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState(BLANK_ITEM);
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState(BLANK_ITEM);
  const [editSaving, setEditSaving] = useState(false);

  const fetchItems = useCallback(() => {
    setILoading(true);
    fetch("/api/admin/faq/items", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setILoading(false); })
      .catch(() => setILoading(false));
  }, []);

  // Items loaded on mount via combined effect above; re-fetch on tab switch to stay fresh
  useEffect(() => { if (tab === "content") fetchItems(); }, [tab, fetchItems]);

  const handleAddItem = async () => {
    if (!addForm.category.trim() || !addForm.question.trim() || !addForm.answer.trim()) {
      setAddError("Categoría, pregunta y respuesta son requeridos."); return;
    }
    setAddSaving(true); setAddError("");
    const res = await fetch("/api/admin/faq/items", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify(addForm),
    });
    setAddSaving(false);
    if (!res.ok) { setAddError("Error al guardar."); return; }
    setAddForm(BLANK_ITEM); setShowAddForm(false);
    fetchItems(); toast("Pregunta agregada al FAQ");
  };

  const startEdit = (item: FaqItem) => {
    setEditingId(item.id);
    setEditForm({ category: item.category, question: item.question, answer: item.answer, sortOrder: item.sortOrder });
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    setEditSaving(true);
    await fetch(`/api/admin/faq/items/${editingId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify(editForm),
    });
    setEditSaving(false); setEditingId(null);
    fetchItems(); toast("Pregunta actualizada");
  };

  const handleToggleItem = async (id: string, active: boolean) => {
    await fetch(`/api/admin/faq/items/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ active: !active }),
    });
    fetchItems(); toast(active ? "Oculta del FAQ" : "Visible en el FAQ");
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm("¿Eliminar esta entrada del FAQ?")) return;
    await fetch(`/api/admin/faq/items/${id}`, { method: "DELETE", credentials: "include" });
    fetchItems(); toast("Entrada eliminada");
  };

  /* ─ Render ─ */
  const pending = questions.filter(q => q.status === "PENDING").length;
  const answered = questions.filter(q => q.status === "ANSWERED").length;
  const filteredQ = filter === "ALL" ? questions : questions.filter(q => q.status === filter);

  const inputStyle: React.CSSProperties = { width: "100%", padding: "7px 10px", background: "#1a1a1a", border: "1px solid #333", borderRadius: 6, color: "#fff", fontSize: "0.85rem", fontFamily: "inherit", boxSizing: "border-box" as const, outline: "none" };
  const taStyle: React.CSSProperties = { ...inputStyle, resize: "vertical" as const };

  return (
    <>
      {/* Tab switcher */}
      <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
        <button
          className={`${styles.btn} ${tab === "questions" ? styles.btnPrimary : styles.btnSecondary} ${styles.btnSm}`}
          onClick={() => setTab("questions")}
        >
          Preguntas recibidas {pending > 0 && `(${pending} pendientes)`}
        </button>
        <button
          className={`${styles.btn} ${tab === "content" ? styles.btnPrimary : styles.btnSecondary} ${styles.btnSm}`}
          onClick={() => setTab("content")}
        >
          Contenido del FAQ
        </button>
      </div>

      {/* ── Tab: submitted questions ── */}
      {tab === "questions" && (
        <>
          <div className={styles.statsGrid}>
            {[
              { label: "Pendientes", val: pending, key: "PENDING" as const, color: "#f84125" },
              { label: "Respondidas", val: answered, key: "ANSWERED" as const, color: "#22c55e" },
              { label: "Total", val: questions.length, key: "ALL" as const, color: undefined },
            ].map(s => (
              <div key={s.key} className={styles.statCard}
                style={{ cursor: "pointer", borderColor: filter === s.key ? s.color : undefined }}
                onClick={() => setFilter(s.key)}
              >
                <div className={styles.statLabel}>{s.label}</div>
                <div className={styles.statValue} style={{ color: filter === s.key ? s.color : undefined }}>{s.val}</div>
              </div>
            ))}
          </div>

          <div className={styles.tableWrap}>
            <div className={styles.tableHeader}>
              <span className={styles.tableTitle}>Preguntas del público ({filteredQ.length})</span>
              <div style={{ display: "flex", gap: 8 }}>
                <select className={styles.filterSelect} value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
                  <option value="ALL">Todas</option>
                  <option value="PENDING">Pendientes</option>
                  <option value="ANSWERED">Respondidas</option>
                </select>
                <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={fetchQuestions}>↻</button>
              </div>
            </div>

            {qLoading ? <div className={styles.empty}>Cargando...</div>
              : filteredQ.length === 0 ? <div className={styles.empty}>No hay preguntas.</div>
              : (
                <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "12px 0" }}>
                  {filteredQ.map(q => (
                    <div key={q.id} style={{ background: "#111", border: `1px solid ${q.status === "PENDING" ? "rgba(248,65,37,0.3)" : "rgba(34,197,94,0.2)"}`, borderRadius: 10, padding: "16px 18px" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 10 }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                            <div className={styles.avatar} style={{ width: 28, height: 28, fontSize: "0.75rem" }}>{(q.name || "?").charAt(0).toUpperCase()}</div>
                            <span className={styles.leadName}>{q.name}</span>
                            <span className={`${styles.pill} ${q.status === "PENDING" ? styles.pillNew : styles.pillActive}`} style={{ fontSize: "0.65rem" }}>
                              {q.status === "PENDING" ? "Pendiente" : "Respondida"}
                            </span>
                          </div>
                          <div className={styles.leadSub}>{q.email}{q.phone ? ` · ${q.phone}` : ""}</div>
                        </div>
                        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                          <span className={styles.muted} style={{ fontSize: "0.75rem", whiteSpace: "nowrap" }}>
                            {new Date(q.createdAt).toLocaleDateString("es", { day: "2-digit", month: "short" })}
                          </span>
                          <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={() => handleDeleteQ(q.id)}>✕</button>
                        </div>
                      </div>
                      <div style={{ background: "rgba(255,255,255,0.04)", borderRadius: 6, padding: "10px 12px", marginBottom: 10, fontSize: "0.9rem", color: "#e5e7eb", lineHeight: 1.5 }}>
                        {q.question}
                      </div>
                      {q.status === "ANSWERED" && q.answer ? (
                        <div style={{ background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.2)", borderRadius: 6, padding: "10px 12px" }}>
                          <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#22c55e", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 6 }}>Tu respuesta</div>
                          <div style={{ fontSize: "0.88rem", color: "#d1fae5", lineHeight: 1.6 }}>{q.answer}</div>
                          <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} style={{ marginTop: 8, fontSize: "0.75rem" }}
                            onClick={() => { setAnswering(q.id); setAnswerDraft(d => ({ ...d, [q.id]: q.answer || "" })); }}>
                            Editar
                          </button>
                        </div>
                      ) : answering === q.id ? (
                        <div>
                          <textarea style={{ ...taStyle, border: "1px solid rgba(248,65,37,0.4)" }} rows={4}
                            placeholder="Escribe tu respuesta..." value={answerDraft[q.id] || ""}
                            onChange={e => setAnswerDraft(d => ({ ...d, [q.id]: e.target.value }))} autoFocus />
                          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={() => handleAnswer(q.id)} disabled={saving === q.id}>
                              {saving === q.id ? "Guardando..." : "Guardar respuesta"}
                            </button>
                            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setAnswering(null)}>Cancelar</button>
                          </div>
                        </div>
                      ) : (
                        <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} style={{ fontSize: "0.82rem" }} onClick={() => setAnswering(q.id)}>
                          + Responder
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
          </div>
        </>
      )}

      {/* ── Tab: FAQ content management ── */}
      {tab === "content" && (
        <>
          {showAddForm && (
            <div className={styles.formPanel}>
              <div className={styles.formPanelTitle}>Nueva entrada al FAQ</div>
              <div className={styles.formRow}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Categoría *</label>
                  <input style={inputStyle} placeholder="ej. Meta Ads" value={addForm.category}
                    onChange={e => setAddForm(f => ({ ...f, category: e.target.value }))} />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Orden (número)</label>
                  <input style={inputStyle} type="number" placeholder="0" value={addForm.sortOrder}
                    onChange={e => setAddForm(f => ({ ...f, sortOrder: e.target.value }))} />
                </div>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Pregunta *</label>
                  <input style={inputStyle} placeholder="¿Cuánto cuesta...?" value={addForm.question}
                    onChange={e => setAddForm(f => ({ ...f, question: e.target.value }))} />
                </div>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Respuesta *</label>
                  <textarea style={taStyle} rows={4} placeholder="La respuesta completa..." value={addForm.answer}
                    onChange={e => setAddForm(f => ({ ...f, answer: e.target.value }))} />
                </div>
              </div>
              {addError && <p className={styles.formPanelError}>{addError}</p>}
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={handleAddItem} disabled={addSaving}>
                  {addSaving ? "Guardando..." : "Agregar al FAQ"}
                </button>
                <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => { setShowAddForm(false); setAddError(""); }}>Cancelar</button>
              </div>
            </div>
          )}

          <div className={styles.tableWrap}>
            <div className={styles.tableHeader}>
              <span className={styles.tableTitle}>Contenido del FAQ ({items.length})</span>
              <div style={{ display: "flex", gap: 8 }}>
                <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={fetchItems}>↻</button>
                <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={() => setShowAddForm(v => !v)}>
                  {showAddForm ? "Cancelar" : "+ Nueva entrada"}
                </button>
              </div>
            </div>

            {iLoading ? <div className={styles.empty}>Cargando...</div>
              : items.length === 0 ? <div className={styles.empty}>No hay entradas. El FAQ muestra el contenido estático por defecto. Agrega entradas aquí para reemplazarlo.</div>
              : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "12px 0" }}>
                  {items.map(item => (
                    <div key={item.id} style={{ background: "#111", border: `1px solid ${item.active ? "rgba(255,255,255,0.1)" : "rgba(255,255,255,0.04)"}`, borderRadius: 10, padding: "14px 16px", opacity: item.active ? 1 : 0.5 }}>
                      {editingId === item.id ? (
                        <div>
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 80px", gap: 8, marginBottom: 8 }}>
                            <input style={inputStyle} placeholder="Categoría" value={editForm.category}
                              onChange={e => setEditForm(f => ({ ...f, category: e.target.value }))} />
                            <input style={inputStyle} type="number" placeholder="Orden" value={editForm.sortOrder}
                              onChange={e => setEditForm(f => ({ ...f, sortOrder: e.target.value }))} />
                          </div>
                          <input style={{ ...inputStyle, marginBottom: 8 }} placeholder="Pregunta" value={editForm.question}
                            onChange={e => setEditForm(f => ({ ...f, question: e.target.value }))} />
                          <textarea style={{ ...taStyle, marginBottom: 8 }} rows={3} placeholder="Respuesta" value={editForm.answer}
                            onChange={e => setEditForm(f => ({ ...f, answer: e.target.value }))} />
                          <div style={{ display: "flex", gap: 8 }}>
                            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={handleSaveEdit} disabled={editSaving}>
                              {editSaving ? "Guardando..." : "Guardar cambios"}
                            </button>
                            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setEditingId(null)}>Cancelar</button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                              <span className={styles.leadService}>{item.category}</span>
                              {!item.active && <span className={`${styles.pill} ${styles.pillHidden}`} style={{ fontSize: "0.62rem" }}>Oculta</span>}
                              <span className={styles.muted} style={{ fontSize: "0.72rem" }}>#{item.sortOrder}</span>
                            </div>
                            <div className={styles.leadName} style={{ marginBottom: 4, fontSize: "0.88rem" }}>{item.question}</div>
                            <div className={styles.leadSub} style={{ fontSize: "0.8rem", lineHeight: 1.5 }}>{item.answer.slice(0, 120)}{item.answer.length > 120 ? "…" : ""}</div>
                          </div>
                          <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => startEdit(item)}>Editar</button>
                            <button className={styles.btnIcon} onClick={() => handleToggleItem(item.id, item.active)} title={item.active ? "Ocultar" : "Mostrar"}>{item.active ? "On" : "Off"}</button>
                            <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={() => handleDeleteItem(item.id)}>✕</button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
          </div>
        </>
      )}
    </>
  );
}

/* ── Contacts types ──────────────────────────────── */
type Contact = {
  id: string; name: string; email: string | null; phone: string | null;
  company: string | null; source: string; tags: string; notes: string | null;
  customFields: string; leadId: string | null; isClient: boolean;
  clientSince: string | null; createdAt: string; updatedAt: string;
};

const CONTACT_SOURCE_META: Record<string, { label: string; color: string }> = {
  MANUAL: { label: "Manual",  color: "#6b7280" },
  LEAD:   { label: "Lead",    color: "#3b82f6" },
  FORM:   { label: "Form",    color: "#22c55e" },
  IMPORT: { label: "Import",  color: "#f59e0b" },
};

/* ── Contact modal ───────────────────────────────── */
type KVPair = { key: string; value: string };
function parseCFPairs(s: string): KVPair[] {
  try { const o = JSON.parse(s || "{}"); return Object.entries(o).map(([key, value]) => ({ key, value: String(value) })); }
  catch { return []; }
}

function ContactModal({
  contact, onClose, onSave, onDelete, toast,
}: {
  contact: Contact | null;
  onClose: () => void;
  onSave: (data: Record<string, unknown>) => Promise<void>;
  onDelete?: () => void;
  toast?: (m: string) => void;
}) {
  const isNew = !contact?.id;
  const [form, setForm] = useState({
    name:    contact?.name    || "",
    email:   contact?.email   || "",
    phone:   contact?.phone   || "",
    company: contact?.company || "",
    tags:    contact?.tags    || "",
    notes:   contact?.notes   || "",
  });
  const [saving, setSaving]   = useState(false);
  const [err, setErr]         = useState("");
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  // Guided calls for persisted contacts
  const [contactTab, setContactTab] = useState<"details" | "calls">("details");
  const [callsDirty, setCallsDirty] = useState(false);
  const callsDirtyRef = useRef(false);
  callsDirtyRef.current = callsDirty;
  const guardedClose = useCallback(() => {
    if (callsDirtyRef.current && !window.confirm("Hay respuestas de la llamada sin guardar. ¿Cerrar y descartarlas?")) return;
    onClose();
  }, [onClose]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") guardedClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [guardedClose]);

  // Custom fields
  const [cfPairs, setCfPairs] = useState<KVPair[]>(() => parseCFPairs(contact?.customFields || "{}"));

  // Portal account creation
  const [showPortal,    setShowPortal]    = useState(false);
  const [portalPwd,     setPortalPwd]     = useState("");
  const [portalSaving,  setPortalSaving]  = useState(false);
  const [portalMsg,     setPortalMsg]     = useState("");

  const createPortalAccount = async () => {
    if (portalPwd.length < 6) { setPortalMsg("Mínimo 6 caracteres"); return; }
    setPortalSaving(true); setPortalMsg("");
    const res = await fetch("/api/admin/users", {
      method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
      body: JSON.stringify({ name: form.name || contact?.name, email: form.email || contact?.email, password: portalPwd }),
    });
    setPortalSaving(false);
    if (res.ok) { setPortalMsg("✓ Cuenta creada"); setShowPortal(false); toast?.("Cuenta de cliente creada ✓"); }
    else { const d = await res.json(); setPortalMsg(d.error || "Error al crear cuenta"); }
  };

  const save = async () => {
    if (!form.name.trim()) { setErr("Name is required"); return; }
    if (callsDirtyRef.current && !window.confirm("Guardar el contacto cerrará la ventana y descartará las respuestas de la llamada sin guardar. ¿Continuar?")) return;
    setSaving(true); setErr("");
    const cfObj: Record<string, string> = {};
    cfPairs.filter(p => p.key.trim()).forEach(p => { cfObj[p.key.trim()] = p.value; });
    await onSave({
      name: form.name.trim(), email: form.email || null, phone: form.phone || null,
      company: form.company || null, tags: form.tags, notes: form.notes,
      customFields: JSON.stringify(cfObj),
    });
    setSaving(false);
  };

  return (
    <div className={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) guardedClose(); }}>
      <div className={styles.modalBox} style={contactTab === "calls" ? { maxWidth: "min(1100px, 96vw)", width: "100%" } : undefined}>
        <div className={styles.modalHeader}>
          <span className={styles.modalTitle}>{isNew ? "New Contact" : "Edit Contact"}</span>
          <button className={styles.modalClose} onClick={guardedClose} data-testid="button-close-contact">✕</button>
        </div>
        {!isNew && contact?.id && (
          <div style={{ display: "flex", gap: 6, padding: "0 20px", flexWrap: "wrap" }} role="tablist">
            <button role="tab" aria-selected={contactTab === "details"} className={`${styles.btn} ${styles.btnSm} ${contactTab === "details" ? styles.btnPrimary : styles.btnSecondary}`} onClick={() => setContactTab("details")} data-testid="tab-contact-details">Datos</button>
            <button role="tab" aria-selected={contactTab === "calls"} className={`${styles.btn} ${styles.btnSm} ${contactTab === "calls" ? styles.btnPrimary : styles.btnSecondary}`} onClick={() => setContactTab("calls")} data-testid="tab-contact-calls">Llamadas{callsDirty ? " *" : ""}</button>
          </div>
        )}
        {contact?.id && (
          <div hidden={contactTab !== "calls"} style={{ padding: "12px 20px 20px", minWidth: 0 }}>
            <CallWorkspace contactId={contact.id} contactName={form.name || contact.name || "Contacto"} phone={contact.phone} onDirtyChange={setCallsDirty} />
          </div>
        )}
        <div style={contactTab === "calls" ? { display: "none" } : undefined}>
        <div style={{ display: "none" }}>
        </div>
        <div className={styles.modalBody}>
          {err && <div className={styles.formPanelError} style={{ marginBottom: 12 }}>{err}</div>}
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Full name *</label>
              <input className={styles.fieldInput} value={form.name} onChange={e => set("name", e.target.value)} placeholder="Jane Smith" />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Email</label>
              <input className={styles.fieldInput} type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="jane@example.com" />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Phone</label>
              <input className={styles.fieldInput} value={form.phone} onChange={e => set("phone", e.target.value)} placeholder="+1 (555) 000-0000" />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Company</label>
              <input className={styles.fieldInput} value={form.company} onChange={e => set("company", e.target.value)} placeholder="Acme Inc." />
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Tags (comma-separated)</label>
              <input className={styles.fieldInput} value={form.tags} onChange={e => set("tags", e.target.value)} placeholder="vip, recurring" />
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Notes</label>
              <textarea className={styles.fieldTextarea} value={form.notes || ""} onChange={e => set("notes", e.target.value)} rows={3} placeholder="Internal notes…" />
            </div>

            {/* ── Custom fields ── */}
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <label className={styles.fieldLabel}>Campos adicionales</label>
                <button type="button" style={{ fontSize: "0.72rem", color: "#6366f1", background: "none", border: "1px dashed #c7d2fe", borderRadius: 4, padding: "2px 8px", cursor: "pointer" }}
                  onClick={() => setCfPairs(p => [...p, { key: "", value: "" }])}>
                  + Campo
                </button>
              </div>
              {cfPairs.length === 0
                ? <div style={{ fontSize: "0.78rem", color: "#9ca3af" }}>Sin campos. Haz clic en "+ Campo" para agregar.</div>
                : cfPairs.map((pair, i) => (
                  <div key={i} style={{ display: "flex", gap: 6, marginBottom: 5 }}>
                    <input className={styles.fieldInput} style={{ flex: "0 0 38%" }} placeholder="Nombre del campo" value={pair.key}
                      onChange={e => setCfPairs(ps => ps.map((p, j) => j === i ? { ...p, key: e.target.value } : p))} />
                    <input className={styles.fieldInput} style={{ flex: 1 }} placeholder="Valor" value={pair.value}
                      onChange={e => setCfPairs(ps => ps.map((p, j) => j === i ? { ...p, value: e.target.value } : p))} />
                    <button type="button" style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", padding: "0 6px", fontSize: "1rem", flexShrink: 0 }}
                      onClick={() => setCfPairs(ps => ps.filter((_, j) => j !== i))}>✕</button>
                  </div>
                ))
              }
            </div>

            {/* ── Portal account (existing contacts only) ── */}
            {!isNew && (
              <div className={`${styles.field} ${styles.fieldFull}`} style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: 12, marginTop: 4 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <label className={styles.fieldLabel}>Portal de cliente</label>
                  <button type="button" className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} style={{ fontSize: "0.72rem" }}
                    onClick={() => { setShowPortal(v => !v); setPortalMsg(""); }}>
                    {showPortal ? "Cancelar" : "Crear cuenta portal"}
                  </button>
                </div>
                {showPortal && (
                  <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginTop: 8 }}>
                    <div style={{ flex: 1 }}>
                      <label className={styles.fieldLabel} style={{ marginBottom: 4 }}>Contraseña temporal *</label>
                      <input className={styles.fieldInput} type="password" placeholder="Mínimo 6 caracteres" value={portalPwd}
                        onChange={e => setPortalPwd(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") createPortalAccount(); }}
                        autoFocus />
                    </div>
                    <button type="button" className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`}
                      onClick={createPortalAccount} disabled={portalSaving}>
                      {portalSaving ? "Creando…" : "Crear"}
                    </button>
                  </div>
                )}
                {portalMsg && (
                  <div style={{ fontSize: "0.78rem", marginTop: 6, color: portalMsg.startsWith("✓") ? "#22c55e" : "#ef4444" }}>{portalMsg}</div>
                )}
              </div>
            )}
          </div>
        </div>
        </div>
        <div className={styles.modalFooter}>
          {!isNew && onDelete && (
            <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={onDelete}>Delete</button>
          )}
          <div style={{ flex: 1 }} />
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={guardedClose} disabled={saving}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={save} disabled={saving}>
            {saving ? "Saving…" : isNew ? "Create" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── CSV Import Wizard ───────────────────────────── */
type FieldTarget = "name" | "email" | "phone" | "company" | "tags" | "notes" | "source" | "__skip" | "__custom";

const FIELD_LABELS: Record<string, string> = {
  name: "Name", email: "Email", phone: "Phone", company: "Company",
  tags: "Tags", notes: "Notes", source: "Source",
  __skip: "(Skip)", __custom: "Custom field",
};

const FIELD_ALIASES: Record<string, string[]> = {
  name:    ["name","full name","fullname","contact name","nombre","nombre completo","cliente","first name","last name","firstname","lastname","razon social","razon_social"],
  email:   ["email","e-mail","mail","correo","correo electronico","correo electrónico","email address","e mail"],
  phone:   ["phone","telephone","tel","mobile","cell","celular","telefono","teléfono","móvil","movil","phone number","numero","número","numero telefono","tel/whatsapp"],
  company: ["company","org","organization","organisation","empresa","compañia","compania","negocio","business","employer"],
  tags:    ["tags","tag","label","labels","etiquetas","categoria","categorias","category","categories","rubro","industria","sector","industry","tipo","type","giro"],
  notes:   ["notes","note","comments","comment","notas","comentarios","observaciones","descripcion","description","obs","dolor","pain","problema","sitio web","sitio_web","web_ig","website","sitio"],
  source:  ["source","fuente","origen","lead source","channel","canal","referral","campana","campaña","campaign"],
};

// Columns to auto-skip (numeric metadata, IDs, etc.)
const AUTO_SKIP_PATTERNS = [
  /^(id|#|no\.?|num\.?|n[úu]mero?|row|fila)$/i,
  /^(score|puntaje|puntuacion|rating|calificacion|stars|estrellas|resenas?(_google)?|rese[ñn]as?|reviews?|google_?reviews?)$/i,
  /^(localidad|ciudad|city|location|pa[íi]s|country|region|estado|state|zona|area|zip|cp|postal)$/i,
];

function autoDetectField(header: string): FieldTarget {
  const h = header.toLowerCase().trim().replace(/[^a-z0-9áéíóúñü ]/g, " ").trim();
  // Auto-skip numeric metadata, IDs, scores, locations
  if (AUTO_SKIP_PATTERNS.some(p => p.test(h))) return "__skip";
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    if (aliases.some(a => {
      const ah = a.toLowerCase();
      return h === ah || h === ah.replace(/[_-]/g, " ") || ah === h.replace(/[_-]/g, " ");
    })) {
      return field as FieldTarget;
    }
  }
  return "__custom";
}

function parseCsvRobust(text: string): { headers: string[]; rows: string[][] } {
  const parseRow = (line: string): string[] => {
    const cols: string[] = [];
    let cell = "", inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cell += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === ',' && !inQ) { cols.push(cell.trim()); cell = ""; }
      else { cell += ch; }
    }
    cols.push(cell.trim());
    return cols;
  };
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").filter(l => l.trim());
  if (!lines.length) return { headers: [], rows: [] };
  const headers = parseRow(lines[0]);
  const rows = lines.slice(1).map(parseRow);
  return { headers, rows };
}

function CsvImportWizard({ onClose, onDone, toast: showToast, groupId }: {
  onClose: () => void;
  onDone: () => void;
  toast: (m: string) => void;
  groupId?: string | null;
}) {
  const [step, setStep] = useState<"upload" | "map" | "preview">("upload");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<string, FieldTarget>>({});
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [customFieldNames, setCustomFieldNames] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const { headers: h, rows: r } = parseCsvRobust(text);
      if (!h.length) { showToast("No se pudo leer el CSV — verifica el formato del archivo"); return; }
      const autoMap: Record<string, FieldTarget> = {};
      h.forEach(col => { autoMap[col] = autoDetectField(col); });
      setHeaders(h); setRows(r); setMapping(autoMap); setCustomFieldNames({});
      setStep("map");
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const PREVIEW_COUNT = 5;
  const applyMapping = (row: string[]) => {
    const contact: Record<string, string> = {};
    const custom: Record<string, string> = {};
    headers.forEach((h, i) => {
      const t = mapping[h];
      const val = (row[i] ?? "").trim();
      if (!val || !t || t === "__skip") return;
      if (t === "__custom") { const key = customFieldNames[h]?.trim() || h; custom[key] = val; }
      else { contact[t] = contact[t] ? contact[t] + ", " + val : val; }
    });
    return { contact, custom };
  };
  const previewRows = rows.slice(0, PREVIEW_COUNT).map(r => applyMapping(r));
  const customCols  = headers.filter(h => mapping[h] === "__custom");
  const mappedFields = [...new Set(Object.values(mapping).filter(v => v !== "__skip" && v !== "__custom"))];
  const skippedCount = headers.filter(h => mapping[h] === "__skip").length;
  const hasName    = Object.values(mapping).includes("name");
  const hasCompany = Object.values(mapping).includes("company");
  const canProceed = hasName || hasCompany; // company can be used as name fallback

  const handleImport = async () => {
    if (!canProceed) { showToast("Mapea al menos una columna a Nombre o Empresa para continuar"); return; }
    setImporting(true);
    const contacts = rows
      .map(row => {
        const { contact, custom } = applyMapping(row);
        // Use company as name fallback for B2B contacts
        if (!contact.name?.trim() && contact.company?.trim()) {
          contact.name = contact.company;
        }
        if (!contact.name?.trim()) return null;
        return { ...contact, ...(Object.keys(custom).length ? { customFields: JSON.stringify(custom) } : {}) };
      })
      .filter(Boolean);
    const res = await fetch("/api/admin/contacts/import", {
      method: "POST", headers: { "Content-Type": "application/json" },
      credentials: "include", body: JSON.stringify({ contacts, groupId: groupId ?? null }),
    });
    const data = await res.json();
    setImporting(false);
    if (res.ok) {
      showToast(`${data.created} contactos importados (${data.skipped} duplicados omitidos)`);
      onDone();
    } else { showToast("Error al importar"); }
  };

  const stepLabels = ["Subir archivo", "Mapear columnas", "Vista previa e importar"] as const;

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modalBox} style={{ maxWidth: 660, width: "95vw" }} onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.modalHeader}>
          <div>
            <div className={styles.modalTitle}>Importar Contactos</div>
            <div style={{ fontSize: "0.78rem", color: "#6b7280", marginTop: 2 }}>
              {step === "upload"  && "Selecciona un archivo CSV desde tu computadora"}
              {step === "map"     && `${headers.length} columnas encontradas en "${fileName}"`}
              {step === "preview" && `${rows.length} filas listas — revisa antes de importar`}
            </div>
          </div>
          <button className={styles.modalClose} onClick={onClose}>✕</button>
        </div>

        {/* Step indicator */}
        <div className={styles.importSteps}>
          {(["upload", "map", "preview"] as const).map((s, i) => {
            const isDone   = (step === "map" && i === 0) || (step === "preview" && i < 2);
            const isActive = step === s;
            return (
              <div key={s} className={`${styles.importStep} ${isActive ? styles.importStepActive : ""} ${isDone ? styles.importStepDone : ""}`}>
                <div className={styles.importStepDot}>{isDone ? "✓" : i + 1}</div>
                <span>{stepLabels[i]}</span>
              </div>
            );
          })}
        </div>

        <div className={styles.modalBody}>

          {/* Step 1: Upload */}
          {step === "upload" && (
            <div
              className={`${styles.csvDropZone} ${dragOver ? styles.csvDropZoneOver : ""}`}
              onDrop={handleDrop}
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onClick={() => fileRef.current?.click()}
            >
              <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: "none" }}
                onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
              <div className={styles.csvDropIcon}>📂</div>
              <div className={styles.csvDropTitle}>Arrastra un CSV aquí o haz clic para buscar</div>
              <div className={styles.csvDropSub}>
                Compatible con exportaciones de Excel, Google Sheets, HubSpot, Salesforce, etc.<br />
                Las columnas se detectan automáticamente — puedes ajustar el mapeo en el siguiente paso.
              </div>
            </div>
          )}

          {/* Step 2: Map columns */}
          {step === "map" && (
            <>
              <p style={{ fontSize: "0.8rem", color: "#6b7280", margin: "0 0 12px" }}>
                Detectamos el mapeo automáticamente. Ajusta lo que necesites. Las columnas marcadas como <strong>Campo personalizado</strong> se guardan dentro de los datos extra del contacto.
              </p>
              <div className={styles.mapTable}>
                <div className={styles.mapRow}>
                  <span style={{ fontWeight: 700, fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.07em", color: "#6b7280" }}>Columna CSV</span>
                  <span style={{ fontWeight: 700, fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.07em", color: "#6b7280" }}>Valores de muestra</span>
                  <span style={{ fontWeight: 700, fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.07em", color: "#6b7280" }}>Mapear a</span>
                </div>
                {headers.map(h => {
                  const samples = rows.slice(0, 3).map(r => r[headers.indexOf(h)]).filter(Boolean).join(", ");
                  const isCustom = mapping[h] === "__custom";
                  const isSkip   = mapping[h] === "__skip";
                  return (
                    <div key={h} className={styles.mapRow} style={isSkip ? { opacity: 0.45 } : undefined}>
                      <div className={styles.mapColName}>{h}</div>
                      <div className={styles.mapSamples} title={samples}>{samples || <span style={{ color: "#d1d5db" }}>—</span>}</div>
                      <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                        <select
                          className={styles.fieldSelect}
                          value={mapping[h]}
                          style={{ fontSize: "0.8rem", padding: "5px 8px", color: isCustom ? "#7c3aed" : isSkip ? "#9ca3af" : undefined }}
                          onChange={e => setMapping(m => ({ ...m, [h]: e.target.value as FieldTarget }))}
                        >
                          <option value="__skip">(Omitir esta columna)</option>
                          <optgroup label="Campo del contacto">
                            <option value="name">Nombre *</option>
                            <option value="email">Email</option>
                            <option value="phone">Teléfono</option>
                            <option value="company">Empresa</option>
                            <option value="tags">Etiquetas</option>
                            <option value="notes">Notas</option>
                            <option value="source">Fuente</option>
                          </optgroup>
                          <optgroup label="Otro">
                            <option value="__custom">Campo personalizado</option>
                          </optgroup>
                        </select>
                        {isCustom && (
                          <input
                            type="text"
                            placeholder={`Nombre del campo (predeterminado: "${h}")`}
                            value={customFieldNames[h] ?? ""}
                            onChange={e => setCustomFieldNames(m => ({ ...m, [h]: e.target.value }))}
                            style={{ fontSize: "0.78rem", padding: "4px 8px", borderRadius: 5, border: "1px solid #c4b5fd", outline: "none", color: "#7c3aed", background: "#faf5ff" }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: "0.78rem", color: "#6b7280", marginTop: 10, display: "flex", gap: 14 }}>
                <span>{mappedFields.length} campo{mappedFields.length !== 1 ? "s" : ""} mapeado{mappedFields.length !== 1 ? "s" : ""}</span>
                {customCols.length > 0 && <span style={{ color: "#7c3aed" }}>· {customCols.length} personalizado{customCols.length !== 1 ? "s" : ""}</span>}
                {skippedCount > 0 && <span>· {skippedCount} omitido{skippedCount !== 1 ? "s" : ""}</span>}
              </div>
              {!canProceed && (
                <div className={styles.formPanelError} style={{ marginTop: 8 }}>
                  ⚠ Asigna al menos una columna a <strong>Nombre</strong> o <strong>Empresa</strong> para continuar.
                </div>
              )}
              {!hasName && hasCompany && (
                <div style={{ fontSize: "0.78rem", color: "#7c3aed", marginTop: 6 }}>
                  ℹ El nombre del contacto se tomará del campo Empresa.
                </div>
              )}
            </>
          )}

          {/* Step 3: Preview */}
          {step === "preview" && (
            <>
              <div style={{ fontSize: "0.8rem", color: "#6b7280", marginBottom: 10 }}>
                Mostrando {Math.min(rows.length, PREVIEW_COUNT)} de {rows.length} filas. Los contactos con el mismo email o teléfono existente serán omitidos.
              </div>
              <div style={{ overflowX: "auto", border: "1px solid #e5e7eb", borderRadius: 8 }}>
                <table style={{ width: "100%", fontSize: "0.8rem", borderCollapse: "collapse" }}>
                  <thead>
                    <tr style={{ background: "#f9fafb" }}>
                      {(["name","email","phone","company","tags","notes"] as const)
                        .filter(f => Object.values(mapping).includes(f))
                        .map(f => (
                          <th key={f} style={{ textAlign: "left", padding: "7px 10px", borderBottom: "1px solid #e5e7eb", fontSize: "0.69rem", textTransform: "uppercase", letterSpacing: "0.07em", color: "#6b7280", whiteSpace: "nowrap" }}>
                            {FIELD_LABELS[f]}
                          </th>
                        ))
                      }
                      {customCols.length > 0 && (
                        <th style={{ textAlign: "left", padding: "7px 10px", borderBottom: "1px solid #e5e7eb", fontSize: "0.69rem", textTransform: "uppercase", color: "#7c3aed", whiteSpace: "nowrap" }}>
                          Campos extra
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map(({ contact, custom }, i) => (
                      <tr key={i} style={{ borderBottom: i < previewRows.length - 1 ? "1px solid #f3f4f6" : undefined }}>
                        {(["name","email","phone","company","tags","notes"] as const)
                          .filter(f => Object.values(mapping).includes(f))
                          .map(f => (
                            <td key={f} style={{ padding: "7px 10px", maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {contact[f] || <span style={{ color: "#e5e7eb" }}>—</span>}
                            </td>
                          ))
                        }
                        {customCols.length > 0 && (
                          <td style={{ padding: "7px 10px", color: "#6b7280", fontSize: "0.74rem", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {Object.keys(custom).length
                              ? Object.entries(custom).map(([k, v]) => `${k}: ${v}`).join(" · ")
                              : <span style={{ color: "#e5e7eb" }}>—</span>}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length > PREVIEW_COUNT && (
                <div style={{ fontSize: "0.76rem", color: "#9ca3af", marginTop: 6 }}>
                  …y {rows.length - PREVIEW_COUNT} filas más
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className={styles.modalFooter}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={step === "upload" ? onClose : () => setStep(step === "map" ? "upload" : "map")}>
            {step === "upload" ? "Cancelar" : "← Atrás"}
          </button>
          <div style={{ flex: 1 }} />
          {step === "map" && (
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setStep("preview")} disabled={!canProceed}>
              Vista previa →
            </button>
          )}
          {step === "preview" && (
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleImport} disabled={importing || !canProceed}>
              {importing ? "Importando…" : `Importar ${rows.length} contactos`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Contacts View ───────────────────────────────── */
type ContactGroup = { id: string; name: string; parentId: string | null; position: number; createdAt: string };

/* ── Column definitions for contacts table ── */
type ColId = "name" | "email" | "phone" | "company" | "source" | "tags" | "folder" | "notes";
const COL_DEFS: { id: ColId; label: string; defaultW: number }[] = [
  { id: "name",    label: "Nombre",   defaultW: 180 },
  { id: "email",   label: "Email",    defaultW: 170 },
  { id: "phone",   label: "Teléfono", defaultW: 130 },
  { id: "company", label: "Empresa",  defaultW: 140 },
  { id: "source",  label: "Origen",   defaultW: 100 },
  { id: "tags",    label: "Tags",     defaultW: 120 },
  { id: "folder",  label: "Carpeta",  defaultW: 140 },
  { id: "notes",   label: "Notas",    defaultW: 160 },
];
const DEFAULT_COLS: ColId[] = ["name", "email", "phone", "company", "source", "tags"];

const COL_LAYOUT_KEY = "sc_col_layout";

function loadColLayout(): { colOrder: ColId[]; colWidths: Record<ColId, number> } {
  const defaultWidths = Object.fromEntries(COL_DEFS.map(c => [c.id, c.defaultW])) as Record<ColId, number>;
  try {
    const raw = localStorage.getItem(COL_LAYOUT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const order: ColId[] = Array.isArray(parsed.colOrder) ? parsed.colOrder.filter((id: string) => COL_DEFS.some(c => c.id === id)) : DEFAULT_COLS;
      const widths: Record<ColId, number> = { ...defaultWidths };
      if (parsed.colWidths && typeof parsed.colWidths === "object") {
        for (const col of COL_DEFS) {
          if (typeof parsed.colWidths[col.id] === "number") widths[col.id] = parsed.colWidths[col.id];
        }
      }
      return { colOrder: order.length > 0 ? order : DEFAULT_COLS, colWidths: widths };
    }
  } catch {}
  return { colOrder: DEFAULT_COLS, colWidths: defaultWidths };
}

function saveColLayout(colOrder: ColId[], colWidths: Record<ColId, number>) {
  try { localStorage.setItem(COL_LAYOUT_KEY, JSON.stringify({ colOrder, colWidths })); } catch {}
}

function ContactsView({ toast, navigate }: {
  toast: (m: string) => void;
  navigate: (v: "leads" | "contacts" | "analytics" | "portfolio" | "clients" | "requests" | "invoices" | "faq") => void;
}) {
  // ── existing state ──
  const [contacts,         setContacts]         = useState<Contact[]>([]);
  const [loading,          setLoading]          = useState(true);
  const [search,           setSearch]           = useState("");
  const [selected,         setSelected]         = useState<Set<string>>(new Set());
  const [dupIds,           setDupIds]           = useState<Set<string>>(new Set());
  const [modal,            setModal]            = useState<"new" | Contact | null>(null);
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [filterClients,    setFilterClients]    = useState<"all" | "clients" | "non-clients">("all");
  // ── group state ──
  const [groups,           setGroups]           = useState<ContactGroup[]>([]);
  const [groupMembers,     setGroupMembers]     = useState<Record<string, string[]>>({});
  const [activeGroup,      setActiveGroup]      = useState<string | null>(null);
  const [expandedGroups,   setExpandedGroups]   = useState<Set<string>>(new Set());
  const [renamingGroup,    setRenamingGroup]    = useState<string | null>(null);
  const [renamingValue,    setRenamingValue]    = useState("");
  const [dragOverGroup,    setDragOverGroup]    = useState<string | null>(null);
  const [hoveredGroup,     setHoveredGroup]     = useState<string | null>(null);
  const [showGroupPicker,  setShowGroupPicker]  = useState(false);
  const [newGroupInput,    setNewGroupInput]    = useState<{ parentId: string | null } | null>(null);
  const [newGroupName,     setNewGroupName]     = useState("");
  const groupSubmitting = useRef(false);
  // ── Column system ──
  const [colOrder,      setColOrder]      = useState<ColId[]>(() => loadColLayout().colOrder);
  const [colWidths,     setColWidths]     = useState<Record<ColId, number>>(() => loadColLayout().colWidths);
  const [showColPicker, setShowColPicker] = useState(false);

  // Persist column layout to localStorage on every change
  useEffect(() => { saveColLayout(colOrder, colWidths); }, [colOrder, colWidths]);
  const [dragOverCol,   setDragOverCol]   = useState<ColId | null>(null);
  const colResizeRef = useRef<{ colId: ColId; startX: number; startW: number } | null>(null);
  const colDragRef   = useRef<ColId | null>(null);

  const fetchContacts = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch("/api/admin/contacts",            { credentials: "include" }).then(r => r.json()),
      fetch("/api/admin/contacts/duplicates", { credentials: "include" }).then(r => r.json()),
    ]).then(([c, d]) => {
      setContacts(c.contacts || []);
      setDupIds(new Set(d.duplicateIds || []));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const fetchGroups = useCallback(() => {
    fetch("/api/admin/contacts/groups", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setGroups(d.groups || []); setGroupMembers(d.members || {}); })
      .catch(() => {});
  }, []);

  useEffect(() => { fetchContacts(); fetchGroups(); }, [fetchContacts, fetchGroups]);

  // Column resize – global mouse tracking
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!colResizeRef.current) return;
      const { colId, startX, startW } = colResizeRef.current;
      setColWidths(w => ({ ...w, [colId]: Math.max(60, startW + e.clientX - startX) }));
    };
    const onUp = () => {
      colResizeRef.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, []);

  // contact → groups index
  const contactGroups = useMemo(() => {
    const map: Record<string, string[]> = {};
    Object.entries(groupMembers).forEach(([gId, cIds]) => {
      cIds.forEach(cId => { (map[cId] ??= []).push(gId); });
    });
    return map;
  }, [groupMembers]);

  const getGroupPath = (groupId: string): string => {
    const parts: string[] = [];
    let cur: string | null = groupId;
    while (cur) {
      const g = groups.find(x => x.id === cur);
      if (!g) break;
      parts.unshift(g.name);
      cur = g.parentId ?? null;
    }
    return parts.join(" › ");
  };

  const filtered = contacts.filter(c => {
    if (activeGroup !== null && !(groupMembers[activeGroup] || []).includes(c.id)) return false;
    if (filterClients === "clients"     && !c.isClient) return false;
    if (filterClients === "non-clients" &&  c.isClient) return false;
    if (!search) return true;
    const q = search.toLowerCase();
    return (c.name || "").toLowerCase().includes(q)
        || (c.email || "").toLowerCase().includes(q)
        || (c.phone || "").toLowerCase().includes(q)
        || (c.company || "").toLowerCase().includes(q)
        || (c.tags || "").toLowerCase().includes(q);
  });

  const allSelected = filtered.length > 0 && filtered.every(c => selected.has(c.id));
  const toggleAll   = () => setSelected(allSelected ? new Set() : new Set(filtered.map(c => c.id)));
  const toggleOne   = (id: string) => setSelected(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const exportCsv = () => {
    const ids = [...selected];
    window.open(ids.length ? `/api/admin/contacts/export.csv?ids=${ids.join(",")}` : `/api/admin/contacts/export.csv`, "_blank");
  };

  const sendToLead = async (c: Contact) => {
    const res  = await fetch(`/api/admin/contacts/${c.id}/to-lead`, { method: "POST", credentials: "include" });
    const data = await res.json();
    if (res.ok || data.alreadyExists) { toast(data.alreadyExists ? "Lead already exists — opening Leads" : "Lead created"); navigate("leads"); }
    else toast("Failed to create lead");
  };

  const toggleClient = async (c: Contact) => {
    await fetch(`/api/admin/contacts/${c.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ isClient: !c.isClient }) });
    fetchContacts(); toast(c.isClient ? "Client status removed" : "Marked as client ★");
  };

  const deleteContact = async (id: string) => {
    if (!confirm("¿Eliminar este contacto y su historial de llamadas y notas vinculadas? Esta acción no se puede deshacer.")) return;
    await fetch(`/api/admin/contacts/${id}`, { method: "DELETE", credentials: "include" });
    setModal(null); fetchContacts(); toast("Contact deleted");
  };

  // ── Bulk delete ──
  const bulkDelete = async () => {
    const ids = [...selected];
    if (!confirm(`¿Eliminar ${ids.length} contacto${ids.length > 1 ? "s" : ""}? Esta acción no se puede deshacer.`)) return;
    await fetch("/api/admin/contacts/bulk", { method: "DELETE", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ ids }) });
    setSelected(new Set()); fetchContacts(); fetchGroups();
    toast(`${ids.length} contacto${ids.length > 1 ? "s" : ""} eliminado${ids.length > 1 ? "s" : ""}`);
  };

  // ── Group operations ──
  const addToGroup = async (groupId: string, contactIds: string[]) => {
    await fetch(`/api/admin/contacts/groups/${groupId}/members`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ contactIds }) });
    fetchGroups(); setShowGroupPicker(false); setSelected(new Set());
    const g = groups.find(x => x.id === groupId);
    toast(`${contactIds.length} contacto${contactIds.length > 1 ? "s" : ""} agregado${contactIds.length > 1 ? "s" : ""} a "${g?.name}"`);
  };

  const removeFromGroup = async (groupId: string, contactIds: string[]) => {
    await fetch(`/api/admin/contacts/groups/${groupId}/members`, { method: "DELETE", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ contactIds }) });
    fetchGroups();
    toast(`${contactIds.length} contacto${contactIds.length > 1 ? "s" : ""} eliminado${contactIds.length > 1 ? "s" : ""} de la carpeta`);
  };

  const createGroup = async (name: string, parentId: string | null) => {
    if (!name.trim()) { setNewGroupInput(null); setNewGroupName(""); return; }
    if (groupSubmitting.current) return;
    groupSubmitting.current = true;
    try {
      await fetch("/api/admin/contacts/groups", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ name: name.trim(), parentId }) });
      setNewGroupInput(null); setNewGroupName(""); fetchGroups();
      if (parentId) setExpandedGroups(s => { const n = new Set(s); n.add(parentId); return n; });
    } finally {
      groupSubmitting.current = false;
    }
  };

  const commitRename = async (id: string) => {
    if (renamingValue.trim()) {
      await fetch(`/api/admin/contacts/groups/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ name: renamingValue.trim() }) });
      fetchGroups();
    }
    setRenamingGroup(null);
  };

  const deleteGroup = async (id: string) => {
    if (!confirm("¿Eliminar esta carpeta? Los contactos no serán eliminados.")) return;
    await fetch(`/api/admin/contacts/groups/${id}`, { method: "DELETE", credentials: "include" });
    if (activeGroup === id) setActiveGroup(null);
    fetchGroups();
  };

  // ── Drag ──
  const handleContactDragStart = (e: React.DragEvent, c: Contact) => {
    const ids = selected.has(c.id) ? [...selected] : [c.id];
    e.dataTransfer.setData("contactIds", JSON.stringify(ids));
    e.dataTransfer.effectAllowed = "copy";
  };

  // ── Recursive group tree ──
  const renderGroupTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = groups.filter(g => g.parentId === parentId);
    if (!children.length && newGroupInput?.parentId !== parentId) return null;
    return (
      <>
        {children.map(g => {
          const hasChildren = groups.some(x => x.parentId === g.id);
          const isExpanded  = expandedGroups.has(g.id);
          const isActive    = activeGroup === g.id;
          const isOver      = dragOverGroup === g.id;
          const isHovered   = hoveredGroup === g.id;
          const isRenaming  = renamingGroup === g.id;
          const memberCount = (groupMembers[g.id] || []).length;
          const indent      = 12 + depth * 14;

          return (
            <div key={g.id}>
              <div
                style={{ display: "flex", alignItems: "center", paddingLeft: indent, paddingRight: 4, background: isOver ? "#dbeafe" : isActive ? "#eff6ff" : "transparent", minHeight: 30 }}
                onMouseEnter={() => setHoveredGroup(g.id)} onMouseLeave={() => setHoveredGroup(null)}
                onDragOver={e => { e.preventDefault(); setDragOverGroup(g.id); }}
                onDragLeave={() => setDragOverGroup(null)}
                onDrop={e => { e.preventDefault(); setDragOverGroup(null); const ids = JSON.parse(e.dataTransfer.getData("contactIds") || "[]") as string[]; if (ids.length) addToGroup(g.id, ids); }}
              >
                {/* Chevron */}
                <button
                  onClick={() => setExpandedGroups(s => { const n = new Set(s); n.has(g.id) ? n.delete(g.id) : n.add(g.id); return n; })}
                  style={{ background: "none", border: "none", cursor: "pointer", padding: "2px 2px", fontSize: "0.62rem", color: "#9ca3af", width: 16, flexShrink: 0, opacity: hasChildren ? 1 : 0 }}>
                  {isExpanded ? "▾" : "▸"}
                </button>

                {/* Name / rename input */}
                {isRenaming ? (
                  <input autoFocus value={renamingValue} onChange={e => setRenamingValue(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") commitRename(g.id); if (e.key === "Escape") setRenamingGroup(null); }}
                    onBlur={() => commitRename(g.id)}
                    style={{ flex: 1, fontSize: "0.82rem", padding: "2px 5px", borderRadius: 4, border: "1px solid #93c5fd", outline: "none", minWidth: 0 }}
                    onClick={e => e.stopPropagation()} />
                ) : (
                  <button onClick={() => setActiveGroup(isActive ? null : g.id)}
                    style={{ flex: 1, textAlign: "left", padding: "4px 3px", background: "none", border: "none", cursor: "pointer",
                      fontSize: "0.82rem", color: isActive ? "#2563eb" : "#374151", fontWeight: isActive ? 600 : 400,
                      display: "flex", alignItems: "center", gap: 5, overflow: "hidden" }}>
                    <span style={{ flexShrink: 0 }}>{hasChildren && isExpanded ? "📂" : "📁"}</span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name}</span>
                    {memberCount > 0 && <span style={{ color: "#9ca3af", fontWeight: 400, marginLeft: "auto", fontSize: "0.72rem", flexShrink: 0 }}>{memberCount}</span>}
                  </button>
                )}

                {/* Hover actions */}
                {isHovered && !isRenaming && (
                  <div style={{ display: "flex", gap: 0, flexShrink: 0 }}>
                    <button title="Renombrar" onClick={e => { e.stopPropagation(); setRenamingGroup(g.id); setRenamingValue(g.name); }}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: "2px 3px", fontSize: "0.65rem", color: "#9ca3af" }}>✏</button>
                    <button title="Subcarpeta" onClick={e => { e.stopPropagation(); setNewGroupInput({ parentId: g.id }); setNewGroupName(""); setExpandedGroups(s => { const n = new Set(s); n.add(g.id); return n; }); }}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: "2px 3px", fontSize: "0.65rem", color: "#9ca3af" }}>📁+</button>
                    <button title="Eliminar carpeta" onClick={e => { e.stopPropagation(); deleteGroup(g.id); }}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: "2px 3px", fontSize: "0.65rem", color: "#9ca3af" }}>✕</button>
                  </div>
                )}
              </div>

              {/* Inline new-sub-group input */}
              {newGroupInput?.parentId === g.id && (
                <div style={{ paddingLeft: indent + 16, paddingRight: 8, paddingTop: 3, paddingBottom: 3 }}>
                  <input autoFocus placeholder="Nombre…" value={newGroupName} onChange={e => setNewGroupName(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") createGroup(newGroupName, g.id); if (e.key === "Escape") { setNewGroupInput(null); setNewGroupName(""); } }}
                    onBlur={() => createGroup(newGroupName, g.id)}
                    style={{ width: "100%", fontSize: "0.8rem", padding: "3px 7px", borderRadius: 5, border: "1px solid #93c5fd", outline: "none" }} />
                </div>
              )}

              {isExpanded && renderGroupTree(g.id, depth + 1)}
            </div>
          );
        })}

        {/* Inline new-root-group input */}
        {newGroupInput?.parentId === parentId && parentId === null && (
          <div style={{ padding: "4px 8px" }}>
            <input autoFocus placeholder="Nombre de la carpeta…" value={newGroupName} onChange={e => setNewGroupName(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") createGroup(newGroupName, null); if (e.key === "Escape") { setNewGroupInput(null); setNewGroupName(""); } }}
              onBlur={() => createGroup(newGroupName, null)}
              style={{ width: "100%", fontSize: "0.8rem", padding: "4px 8px", borderRadius: 5, border: "1px solid #93c5fd", outline: "none" }} />
          </div>
        )}
      </>
    );
  };

  const dupCount = contacts.filter(c => dupIds.has(c.id)).length;
  const srcMeta  = (s: string) => CONTACT_SOURCE_META[s] ?? { label: s, color: "#9ca3af" };

  return (
    <>
      {/* Stats row */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}><div className={styles.statLabel}>Total Contacts</div><div className={styles.statValue}>{contacts.length}</div></div>
        <div className={styles.statCard}><div className={styles.statLabel}>Clients</div><div className={styles.statValue}>{contacts.filter(c => c.isClient).length}</div></div>
        <div className={styles.statCard}><div className={styles.statLabel}>Linked to Leads</div><div className={styles.statValue}>{contacts.filter(c => c.leadId).length}</div></div>
        <div className={styles.statCard}><div className={styles.statLabel}>Possible Duplicates</div><div className={styles.statValue} style={{ color: dupCount > 0 ? "#ef4444" : undefined }}>{dupCount}</div></div>
      </div>

      {dupCount > 0 && <div className={styles.dupWarning}>⚠ {dupCount} contacts share an email or phone with another contact — possible duplicates are highlighted in red.</div>}
      {showImportWizard && <CsvImportWizard toast={toast} groupId={activeGroup} onClose={() => setShowImportWizard(false)} onDone={() => { setShowImportWizard(false); fetchContacts(); fetchGroups(); }} />}

      {/* Two-column layout */}
      <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginTop: 18 }}>

        {/* LEFT: Group sidebar */}
        <div style={{ width: 210, flexShrink: 0, background: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 10, overflow: "hidden" }}>
          <div style={{ padding: "9px 12px 8px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid #e5e7eb" }}>
            <span style={{ fontSize: "0.67rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", color: "#9ca3af" }}>Carpetas</span>
            <button onClick={() => { setNewGroupInput({ parentId: null }); setNewGroupName(""); }}
              style={{ fontSize: "0.7rem", color: "#6b7280", background: "none", border: "none", cursor: "pointer", padding: "2px 6px", borderRadius: 4, lineHeight: 1.4 }}>
              + Nueva
            </button>
          </div>

          {/* All contacts */}
          <button onClick={() => setActiveGroup(null)}
            style={{ width: "100%", textAlign: "left", padding: "7px 12px", background: activeGroup === null ? "#eff6ff" : "none",
              border: "none", cursor: "pointer", fontSize: "0.83rem", color: activeGroup === null ? "#2563eb" : "#374151",
              fontWeight: activeGroup === null ? 600 : 400, display: "flex", alignItems: "center", gap: 6 }}>
            <span>📋</span><span>Todos</span>
            <span style={{ color: "#9ca3af", fontWeight: 400, marginLeft: "auto", fontSize: "0.75rem" }}>{contacts.length}</span>
          </button>

          {/* Tree */}
          <div style={{ paddingBottom: 8 }}
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); /* dropped on root of sidebar, no-op */ }}>
            {groups.length === 0 && !newGroupInput
              ? <div style={{ fontSize: "0.75rem", color: "#9ca3af", padding: "6px 12px" }}>Crea una carpeta con "+ Nueva"</div>
              : renderGroupTree(null)
            }
          </div>
        </div>

        {/* RIGHT: Table area */}
        <div style={{ flex: 1, minWidth: 0 }}>

          {/* Bulk action bar */}
          {selected.size > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: "#eff6ff", borderRadius: 8, marginBottom: 10, border: "1px solid #bfdbfe", flexWrap: "wrap" }}>
              <span style={{ fontSize: "0.83rem", fontWeight: 600, color: "#2563eb" }}>{selected.size} seleccionado{selected.size > 1 ? "s" : ""}</span>
              <div style={{ flex: 1 }} />

              {/* Add to group */}
              <div style={{ position: "relative" }}>
                <button onClick={() => setShowGroupPicker(s => !s)} className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}>
                  📁 Agregar a carpeta ▾
                </button>
                {showGroupPicker && (
                  <div style={{ position: "absolute", top: "110%", right: 0, background: "white", border: "1px solid #e5e7eb", borderRadius: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.1)", zIndex: 50, minWidth: 200, maxHeight: 240, overflowY: "auto" }}>
                    {groups.length === 0
                      ? <div style={{ padding: "10px 14px", fontSize: "0.8rem", color: "#9ca3af" }}>Sin carpetas. Crea una primero.</div>
                      : groups.map(g => (
                        <button key={g.id} onClick={() => addToGroup(g.id, [...selected])}
                          style={{ width: "100%", textAlign: "left", padding: "7px 14px", background: "none", border: "none", cursor: "pointer", fontSize: "0.83rem", color: "#374151", display: "flex", alignItems: "center", gap: 6 }}
                          onMouseEnter={e => (e.currentTarget.style.background = "#f3f4f6")}
                          onMouseLeave={e => (e.currentTarget.style.background = "none")}>
                          📁 {g.name}
                          <span style={{ marginLeft: "auto", fontSize: "0.72rem", color: "#9ca3af" }}>{(groupMembers[g.id] || []).length}</span>
                        </button>
                      ))
                    }
                  </div>
                )}
              </div>

              {/* Remove from current group */}
              {activeGroup && (
                <button onClick={() => removeFromGroup(activeGroup, [...selected])} className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}>
                  📁✕ Quitar de carpeta
                </button>
              )}

              {/* Bulk delete */}
              <button onClick={bulkDelete} className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`}>
                🗑 Eliminar ({selected.size})
              </button>
              <button onClick={() => { setSelected(new Set()); setShowGroupPicker(false); }} className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}>
                ✕ Limpiar
              </button>
            </div>
          )}

          <div className={styles.tableWrap}>
            <div className={styles.tableHeader}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span className={styles.tableTitle}>
                  {activeGroup ? `📁 ${groups.find(g => g.id === activeGroup)?.name ?? "Carpeta"}` : "Contacts"} ({filtered.length})
                  {selected.size > 0 && <span style={{ color: "#6b7280", fontWeight: 400, marginLeft: 8 }}>{selected.size} selected</span>}
                </span>
                <div className={styles.contactFilterPills}>
                  {(["all", "clients", "non-clients"] as const).map(f => (
                    <button key={f} onClick={() => setFilterClients(f)} className={`${styles.filterPill} ${filterClients === f ? styles.filterPillActive : ""}`}>
                      {f === "all" ? "All" : f === "clients" ? "Clients only" : "Non-clients"}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <input className={styles.searchBar} placeholder="Search name, email, phone…" value={search} onChange={e => { setSearch(e.target.value); setSelected(new Set()); }} />
                <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={exportCsv}>↓ {selected.size > 0 ? `Export (${selected.size})` : "Export CSV"}</button>
                <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setShowImportWizard(true)}>↑ Import CSV</button>
                {/* Column picker */}
                <div style={{ position: "relative" }}>
                  <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setShowColPicker(s => !s)} title="Elegir columnas">⊞ Columnas</button>
                  {showColPicker && (
                    <div style={{ position: "absolute", top: "110%", right: 0, background: "white", border: "1px solid #e5e7eb", borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,0.12)", zIndex: 60, minWidth: 180, padding: "6px 0" }}
                      onMouseLeave={() => setShowColPicker(false)}>
                      <div style={{ padding: "4px 12px 6px", fontSize: "0.68rem", fontWeight: 700, color: "#9ca3af", textTransform: "uppercase", letterSpacing: "0.07em" }}>Columnas visibles</div>
                      {COL_DEFS.map(def => {
                        const isVisible  = colOrder.includes(def.id);
                        const isRequired = def.id === "name";
                        return (
                          <label key={def.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 12px", cursor: isRequired ? "default" : "pointer", fontSize: "0.83rem", color: "#374151" }}
                            onMouseEnter={e => { if (!isRequired) (e.currentTarget as HTMLElement).style.background = "#f3f4f6"; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = ""; }}>
                            <input type="checkbox" checked={isVisible} disabled={isRequired}
                              onChange={() => {
                                if (isRequired) return;
                                setColOrder(order => order.includes(def.id) ? order.filter(id => id !== def.id) : [...order, def.id]);
                              }} />
                            {def.label}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
                <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={() => setModal("new")}>+ New Contact</button>
              </div>
            </div>

            {loading ? (
              <div className={styles.empty}>Loading contacts…</div>
            ) : filtered.length === 0 ? (
              <div className={styles.empty}>
                {activeGroup
                  ? "Sin contactos en esta carpeta. Arrastra filas desde la tabla o usa «Agregar a carpeta»."
                  : "No contacts found. Add one manually or import from CSV."}
              </div>
            ) : (
              <table style={{ tableLayout: "fixed", width: "100%" }}>
                <colgroup>
                  <col style={{ width: 32 }} />
                  {colOrder.map(colId => <col key={colId} style={{ width: colWidths[colId] }} />)}
                  <col style={{ width: 148 }} />
                </colgroup>
                <thead>
                  <tr>
                    <th style={{ width: 32 }}>
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                    </th>
                    {colOrder.map(colId => {
                      const def = COL_DEFS.find(c => c.id === colId)!;
                      const isOver = dragOverCol === colId;
                      return (
                        <th key={colId}
                          style={{ position: "relative", userSelect: "none", cursor: "grab", background: isOver ? "#dbeafe" : undefined, outline: isOver ? "2px solid #3b82f6" : "none" }}
                          draggable
                          onDragStart={e => { colDragRef.current = colId; e.dataTransfer.effectAllowed = "move"; }}
                          onDragOver={e => { e.preventDefault(); if (colDragRef.current && colDragRef.current !== colId) setDragOverCol(colId); }}
                          onDragLeave={() => setDragOverCol(null)}
                          onDrop={e => {
                            e.preventDefault(); setDragOverCol(null);
                            const from = colDragRef.current; colDragRef.current = null;
                            if (!from || from === colId) return;
                            setColOrder(order => {
                              const next = [...order];
                              const fi = next.indexOf(from), ti = next.indexOf(colId);
                              if (fi < 0 || ti < 0) return order;
                              next.splice(fi, 1); next.splice(ti, 0, from);
                              return next;
                            });
                          }}
                        >
                          <span style={{ pointerEvents: "none" }}>{def.label}</span>
                          {/* resize handle */}
                          <div
                            style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 6, cursor: "col-resize", zIndex: 1 }}
                            onMouseDown={e => {
                              e.preventDefault(); e.stopPropagation();
                              colResizeRef.current = { colId, startX: e.clientX, startW: colWidths[colId] };
                              document.body.style.cursor = "col-resize";
                              document.body.style.userSelect = "none";
                            }}
                          />
                        </th>
                      );
                    })}
                    <th style={{ width: 148 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(c => {
                    const meta = srcMeta(c.source);
                    const renderCell = (col: ColId) => {
                      switch (col) {
                        case "name": return (
                          <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                            <button className={styles.contactNameBtn} onClick={() => setModal(c)}>{c.name}</button>
                            {c.isClient && <span className={styles.clientBadge}>Client ★</span>}
                            {dupIds.has(c.id) && <span className={styles.dupBadge}>Dup</span>}
                          </div>
                        );
                        case "email":   return c.email   || <span style={{ color: "#d1d5db" }}>—</span>;
                        case "phone":   return c.phone   || <span style={{ color: "#d1d5db" }}>—</span>;
                        case "company": return c.company || <span style={{ color: "#d1d5db" }}>—</span>;
                        case "source":  return <span style={{ fontSize: "0.7rem", fontWeight: 600, padding: "2px 7px", borderRadius: 4, background: meta.color + "22", color: meta.color }}>{meta.label}</span>;
                        case "tags":    return c.tags
                          ? <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>{c.tags}</span>
                          : <span style={{ color: "#d1d5db" }}>—</span>;
                        case "folder": {
                          const cgs = contactGroups[c.id] || [];
                          return cgs.length > 0
                            ? <span style={{ fontSize: "0.76rem", color: "#6b7280" }}>{cgs.map(getGroupPath).join(", ")}</span>
                            : <span style={{ color: "#d1d5db" }}>—</span>;
                        }
                        case "notes": return c.notes
                          ? <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" }}>{c.notes}</span>
                          : <span style={{ color: "#d1d5db" }}>—</span>;
                        default: return null;
                      }
                    };
                    return (
                      <tr key={c.id} className={dupIds.has(c.id) ? styles.dupRow : undefined}
                        draggable onDragStart={e => handleContactDragStart(e, c)}
                        style={{ cursor: "grab" }}>
                        <td><input type="checkbox" checked={selected.has(c.id)} onChange={() => toggleOne(c.id)} /></td>
                        {colOrder.map(colId => (
                          <td key={colId} className={colId !== "name" && colId !== "source" ? styles.contactMeta : undefined}
                            style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                            {renderCell(colId)}
                          </td>
                        ))}
                        <td>
                          <div style={{ display: "flex", gap: 3 }}>
                            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} style={{ fontSize: "0.68rem", padding: "2px 6px" }} onClick={() => sendToLead(c)} title={c.leadId ? "Open linked lead" : "Convert to lead"}>{c.leadId ? "→ Lead ✓" : "→ Lead"}</button>
                            <button className={`${styles.btn} ${c.isClient ? styles.btnPrimary : styles.btnSecondary} ${styles.btnSm}`} style={{ fontSize: "0.68rem", padding: "2px 6px" }} onClick={() => toggleClient(c)} title={c.isClient ? "Remove client status" : "Mark as client"}>{c.isClient ? "★" : "☆"}</button>
                            <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} style={{ fontSize: "0.68rem", padding: "2px 6px" }} onClick={() => deleteContact(c.id)}>✕</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* New / Edit modal */}
      {modal !== null && (
        <ContactModal
          contact={modal === "new" ? null : modal as Contact}
          onClose={() => setModal(null)}
          onSave={async (data) => {
            const isNew = modal === "new";
            const url   = isNew ? "/api/admin/contacts" : `/api/admin/contacts/${(modal as Contact).id}`;
            await fetch(url, { method: isNew ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(data) });
            toast(isNew ? "Contact created" : "Contact saved");
            setModal(null); fetchContacts();
          }}
          onDelete={modal !== "new" ? async () => deleteContact((modal as Contact).id) : undefined}
          toast={toast}
        />
      )}
    </>
  );
}

/* ── Admin Dashboard (main) ─────────────────────── */
type View = "analytics" | "leads" | "call_guides" | "assistant" | "contacts" | "portfolio" | "clients" | "forms" | "requests" | "invoices" | "faq" | "meta_ads" | "card" | "notifications" | "team";

const NAV: { view: View; label: string; section: string }[] = [
  { view: "analytics", label: "Analytics",        section: "Dashboard" },
  { view: "leads",     label: "Leads CRM",        section: "CRM" },
  { view: "contacts",  label: "Contacts",         section: "CRM" },
  { view: "clients",   label: "Clients",          section: "CRM" },
  { view: "forms",    label: "Formularios",      section: "CRM" },
  { view: "requests",  label: "Project Requests", section: "CRM" },
  { view: "faq",       label: "FAQ Questions",    section: "CRM" },
  { view: "call_guides", label: "Flujo de llamadas", section: "CRM" },
  { view: "assistant", label: "Asistente de la agencia", section: "CRM" },
  { view: "invoices",  label: "Invoices",         section: "Billing" },
  { view: "portfolio", label: "Portfolio",        section: "Content" },
  { view: "card",      label: "Mi Tarjeta",       section: "Content" },
  { view: "meta_ads",  label: "Meta Ads",         section: "Marketing" },
  { view: "team",      label: "Users & Activity", section: "Administration" },
];

const NAV_ICONS = {
  analytics: BarChart3,
  leads: FolderKanban,
  call_guides: PhoneCall,
  assistant: Bot,
  contacts: Contact,
  clients: BriefcaseBusiness,
  forms: FileText,
  requests: FileText,
  faq: CircleHelp,
  invoices: Receipt,
  portfolio: CreditCard,
  card: CreditCard,
  meta_ads: Megaphone,
  notifications: Activity,
  team: UserCog,
} satisfies Record<View, typeof BarChart3>;

/* ── Meta Ads View ──────────────────────────────── */
function MetaAdsView({ toast, onDirtyChange }: { toast: (m: string) => void; onDirtyChange?: (dirty: boolean) => void }) {
  const links = [
    { label: "Campaigns",   url: "https://www.facebook.com/adsmanager/manage/campaigns",  desc: "View and manage all campaigns" },
    { label: "Ad Sets",     url: "https://www.facebook.com/adsmanager/manage/adsets",     desc: "Audiences, budgets & schedules" },
    { label: "Ads",         url: "https://www.facebook.com/adsmanager/manage/ads",        desc: "Individual ad creatives" },
    { label: "Reports",     url: "https://www.facebook.com/adsmanager/reporting",         desc: "Performance & breakdowns" },
    { label: "Audiences",   url: "https://www.facebook.com/adsmanager/audiences",         desc: "Custom & lookalike audiences" },
    { label: "Billing",     url: "https://www.facebook.com/adsmanager/billing",           desc: "Spend, invoices & payment methods" },
    { label: "Business Suite", url: "https://business.facebook.com",                      desc: "Pages, inbox & insights" },
    { label: "Pixel",       url: "https://www.facebook.com/events_manager",               desc: "Events Manager & pixel data" },
  ];

  return (
    <div>
      {/* Hero CTA */}
      <div style={{
        background: "linear-gradient(135deg, #1877f2 0%, #0a5fd4 100%)",
        borderRadius: 14, padding: "32px 36px", marginBottom: 28,
        display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24,
        flexWrap: "wrap",
      }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="white"><path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.887v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>
            <span style={{ color: "white", fontWeight: 700, fontSize: "1.2rem" }}>Meta Ads Manager</span>
          </div>
          <p style={{ color: "rgba(255,255,255,0.85)", margin: 0, fontSize: "0.95rem" }}>
            Manage your Facebook & Instagram ad campaigns directly from Meta's platform.
          </p>
        </div>
        <a
          href="https://www.facebook.com/adsmanager"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            background: "white", color: "#1877f2", fontWeight: 700,
            padding: "12px 28px", borderRadius: 9, textDecoration: "none",
            fontSize: "0.95rem", whiteSpace: "nowrap", flexShrink: 0,
          }}
        >
          Open Ads Manager ↗
        </a>
      </div>

      {/* Quick links grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
        {links.map(l => (
          <a
            key={l.label}
            href={l.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "block", padding: "18px 20px", borderRadius: 12,
              border: "1px solid #e5e7eb", background: "white",
              textDecoration: "none", transition: "box-shadow .15s, border-color .15s",
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.boxShadow = "0 4px 16px rgba(24,119,242,0.12)";
              (e.currentTarget as HTMLElement).style.borderColor = "#1877f2";
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.boxShadow = "none";
              (e.currentTarget as HTMLElement).style.borderColor = "#e5e7eb";
            }}
          >
            <div style={{ fontWeight: 600, color: "#0a0a0a", marginBottom: 4, fontSize: "0.95rem" }}>{l.label}</div>
            <div style={{ color: "#6b7280", fontSize: "0.8rem" }}>{l.desc}</div>
          </a>
        ))}
      </div>

      <p style={{ color: "#9ca3af", fontSize: "0.8rem", marginTop: 24, textAlign: "center" }}>
        Meta Ads Manager requires login to your Facebook Business account. All links open in a new tab.
      </p>

      {/* ── Editable Results Table ── */}
      <div style={{ marginTop: 36 }}>
        <MetaAdsAdminSection toast={toast} onDirtyChange={onDirtyChange} />
      </div>
    </div>
  );
}

/* ── Digital Business Card Editor ──────────────────── */
type CardEditorLink = { id: string; type: string; label: string; value: string };

const CARD_LINK_TYPES = [
  { value: "phone", label: "Teléfono" }, { value: "email", label: "Email" },
  { value: "url", label: "Sitio web" }, { value: "location", label: "Dirección" },
  { value: "instagram", label: "Instagram" }, { value: "tiktok", label: "TikTok" },
  { value: "whatsapp", label: "WhatsApp" }, { value: "cashapp", label: "Cash App" },
  { value: "linkedin", label: "LinkedIn" }, { value: "twitter", label: "X / Twitter" },
  { value: "facebook", label: "Facebook" }, { value: "youtube", label: "YouTube" },
  { value: "telegram", label: "Telegram" }, { value: "discord", label: "Discord" },
  { value: "custom", label: "Enlace personalizado" },
];

/* ── Canvas resize → JPEG base64 ── */
function resizeImage(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = ev => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const canvas = document.createElement("canvas");
        canvas.width  = Math.round(img.width  * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = ev.target!.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function CardEditorView({ toast }: { toast: (m: string) => void }) {
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState<string | null>(null);
  const [saveConflict, setSaveConflict] = useState<string | null>(null);
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [tab,     setTab]     = useState<"profile" | "links" | "appearance" | "agents">("profile");
  const layoutRef = useRef<HTMLDivElement>(null);
  const cardMeasureRef = useRef<HTMLDivElement>(null);
  const [layoutW, setLayoutW] = useState(1200);
  const [cardH, setCardH] = useState(900);
  useEffect(() => {
    const el = layoutRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(entries => { const w = entries[0]?.contentRect.width; if (w) setLayoutW(w); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);
  useEffect(() => {
    const el = cardMeasureRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(entries => { const h = entries[0]?.contentRect.height; if (h) setCardH(h); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab, loading]);
  const [copied,  setCopied]  = useState(false);

  /* profile */
  const [name,         setName]         = useState("");
  const [title,        setTitle]        = useState("");
  const [company,      setCompany]      = useState("");
  const [tagline,      setTagline]      = useState("");
  const [tagsInput,    setTagsInput]    = useState("");
  const [profileImage, setProfileImage] = useState("");
  const [slug,         setSlug]         = useState("me");
  const [isOwnerCard,  setIsOwnerCard]  = useState(false);

  /* appearance */
  const [bannerColor,      setBannerColor]      = useState("#FF3C00");
  const [bannerImage,      setBannerImage]      = useState("");
  const [bannerBgColor,    setBannerBgColor]    = useState("#000000");
  const [bannerPositionX,  setBannerPositionX]  = useState(50);
  const [bannerPositionY,  setBannerPositionY]  = useState(50);
  const [accentColor,      setAccentColor]      = useState("#FF3C00");
  const [profilePhotoSize, setProfilePhotoSize] = useState(92);

  /* links */
  const [links,          setLinks]          = useState<CardEditorLink[]>([]);
  const [addingLink,     setAddingLink]     = useState(false);
  const [newLinkType,    setNewLinkType]    = useState("phone");
  const [newLinkLabel,   setNewLinkLabel]   = useState("");
  const [newLinkValue,   setNewLinkValue]   = useState("");
  const [editingLinkId,  setEditingLinkId]  = useState<string | null>(null);
  const [editLinkType,   setEditLinkType]   = useState("");
  const [editLinkLabel,  setEditLinkLabel]  = useState("");
  const [editLinkValue,  setEditLinkValue]  = useState("");

  const profileFileRef = useRef<HTMLInputElement>(null);
  const bannerFileRef  = useRef<HTMLInputElement>(null);
  const bannerDragRef  = useRef<{ active: boolean; sx: number; sy: number; spx: number; spy: number }>({ active: false, sx: 0, sy: 0, spx: 50, spy: 50 });

  useEffect(() => {
    fetch("/api/card/config", { credentials: "include" })
      .then(r => r.json())
      .then(d => {
        const c = d.card;
        setName(c.name); setTitle(c.title); setCompany(c.company);
        setTagline(c.tagline); setTagsInput((c.tags as string[]).join(", "));
        setProfileImage(c.profileImage || "");
         setSlug(c.slug || "me");
         setIsOwnerCard(Boolean(d.isOwner) || c.id === "default" || c.slug === "me");
        setBannerImage(c.bannerImage   || "");
        setBannerColor(c.bannerColor); setAccentColor(c.accentColor);
        setProfilePhotoSize(c.profilePhotoSize || 92);
        setBannerBgColor(c.bannerBgColor   || "#000000");
        setBannerPositionX(c.bannerPositionX ?? 50);
        setBannerPositionY(c.bannerPositionY ?? 50);
        setLinks(c.links || []);
        setExpectedUpdatedAt(c.updatedAt ?? null);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleProfileImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { setProfileImage(await resizeImage(f, 600, 600)); }
    catch { toast("Error al procesar imagen"); }
    e.target.value = "";
  };

  const handleBannerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { setBannerImage(await resizeImage(f, 1400, 560)); }
    catch { toast("Error al procesar imagen"); }
    e.target.value = "";
  };

  const handleSave = async () => {
    if (!expectedUpdatedAt) {
      const message = "No se cargó la versión actual de la tarjeta. Recarga la página antes de guardar para no sobrescribir datos.";
      setSaveErr(message); toast(message); return;
    }
    setSaving(true);
    setSaveConflict(null); setSaveErr(null);
    const res = await fetch("/api/card/config", {
      method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include",
      body: JSON.stringify({
        name, title, company, tagline,
        tags: tagsInput.split(",").map((t: string) => t.trim()).filter(Boolean),
        profileImage: profileImage || null, bannerImage: bannerImage || null,
         bannerColor, accentColor, slug, links, profilePhotoSize, bannerBgColor, bannerPositionX, bannerPositionY,
        ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (res.ok) {
      if (data.card?.updatedAt) setExpectedUpdatedAt(data.card.updatedAt);
      if (data.card?.slug) setSlug(data.card.slug);
       if (data.isOwner !== undefined) setIsOwnerCard(Boolean(data.isOwner) || data.card?.id === "default" || data.card?.slug === "me");
      toast("Tarjeta actualizada ✓");
    } else if (res.status === 409) {
      setSaveConflict(data.error || "La tarjeta cambió desde otra sesión o agente. Tus cambios se conservan aquí sin guardar.");
    } else {
      const msg = data.error || "Error al guardar";
      setSaveErr(msg);
      toast(msg);
    }
  };

  const addLink = () => {
    if (!newLinkValue.trim()) return;
    setLinks((ls: CardEditorLink[]) => [...ls, { id: `lnk_${Date.now()}`, type: newLinkType, label: newLinkLabel, value: newLinkValue }]);
    setAddingLink(false); setNewLinkType("phone"); setNewLinkLabel(""); setNewLinkValue("");
  };
  const deleteLink = (id: string) => setLinks((ls: CardEditorLink[]) => ls.filter((l: CardEditorLink) => l.id !== id));
  const moveLink = (id: string, dir: -1 | 1) => {
    setLinks((ls: CardEditorLink[]) => {
      const i = ls.findIndex((l: CardEditorLink) => l.id === id); if (i < 0) return ls;
      const a = [...ls]; const s = i + dir;
      if (s < 0 || s >= a.length) return ls;
      [a[i], a[s]] = [a[s], a[i]]; return a;
    });
  };
  const startEdit = (l: CardEditorLink) => {
    setEditingLinkId(l.id); setEditLinkType(l.type); setEditLinkLabel(l.label); setEditLinkValue(l.value);
  };
  const saveEdit = () => {
    setLinks((ls: CardEditorLink[]) => ls.map((l: CardEditorLink) => l.id === editingLinkId ? { ...l, type: editLinkType, label: editLinkLabel, value: editLinkValue } : l));
    setEditingLinkId(null);
  };

   const cardPath = isOwnerCard ? "/em/me" : `/em/${encodeURIComponent(slug)}`;
  const cardUrl = typeof window !== "undefined" ? `${window.location.origin}${cardPath}` : `https://myspecialistcrew.com${cardPath}`;
  const copyUrl = () => { navigator.clipboard.writeText(cardUrl); setCopied(true); setTimeout(() => setCopied(false), 2200); };

  const iS: React.CSSProperties = { width: "100%", padding: "7px 10px", background: "#1a1a1a", border: "1px solid #333", borderRadius: 6, color: "#fff", fontSize: "0.85rem", fontFamily: "inherit", boxSizing: "border-box", outline: "none" };
  const taS: React.CSSProperties = { ...iS, resize: "vertical" };
  const btnTab = (t: string) => `${styles.btn} ${styles.btnSm} ${tab === t ? styles.btnPrimary : styles.btnSecondary}`;

  const previewData: CardPreviewData = {
    name, title, company, tagline,
    tags: tagsInput.split(",").map((t: string) => t.trim()).filter(Boolean),
    profileImage: profileImage || null, bannerImage: bannerImage || null,
    bannerColor, accentColor, links, profilePhotoSize,
  };

  const CARD_W    = 460;
  // Stack by the editor's actual available width (admin nav is resizable), not the window.
  const stacked   = layoutW < 680;
  const PREVIEW_W = stacked ? Math.max(1, Math.min(layoutW, 380)) : 310;
  const scale     = PREVIEW_W / CARD_W;

  if (loading) return <div className={styles.empty}>Cargando tarjeta...</div>;

  return (
    <>
      {/* URL strip */}
      <div className={styles.cardEditorShare} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", background: "rgba(255,255,255,0.04)", borderRadius: 10, marginBottom: 20, border: "1px solid #2a2a2a" }}>
        <span style={{ fontSize: "0.82rem", color: "#9ca3af" }}>Tu tarjeta:</span>
        <a href={cardPath} target="_blank" rel="noopener noreferrer" style={{ flex: 1, fontSize: "0.85rem", color: "#93c5fd", textDecoration: "none", fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {cardUrl}
        </a>
        <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} style={{ fontSize: "0.72rem", flexShrink: 0 }} onClick={copyUrl}>
          {copied ? "✓ Copiado" : "Copiar link"}
        </button>
        <a href={cardPath} target="_blank" rel="noopener noreferrer" className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} style={{ fontSize: "0.72rem", flexShrink: 0, textDecoration: "none" }}>
          Ver →
        </a>
      </div>

      {/* Two-column layout */}
      <div ref={layoutRef} className={styles.cardEditorLayout} data-testid="card-editor-layout" style={{ display: "flex", flexDirection: stacked ? "column" : "row", gap: stacked ? 20 : 28, alignItems: stacked ? "stretch" : "flex-start", maxWidth: "100%" }}>

        {/* ── Editor ── */}
        <div className={styles.cardEditorForm} style={{ flex: 1, minWidth: 0 }}>
          <div className={styles.cardEditorTabs} style={{ display: "flex", gap: 6, marginBottom: 20 }}>
            <button className={btnTab("profile")} onClick={() => setTab("profile")}>Perfil</button>
            <button className={btnTab("links")} onClick={() => setTab("links")}>Links ({links.length})</button>
            <button className={btnTab("appearance")} onClick={() => setTab("appearance")}>Apariencia</button>
            <button className={btnTab("agents")} onClick={() => setTab("agents")} data-testid="card-tab-agents">API y agentes</button>
          </div>

          {/* hidden file inputs */}
          <input ref={profileFileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleProfileImageUpload} />
          <input ref={bannerFileRef}  type="file" accept="image/*" style={{ display: "none" }} onChange={handleBannerImageUpload} />

          {/* Profile tab */}
          {tab === "profile" && (
            <div className={styles.formPanel}>
              <div className={styles.formRow}>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Nombre completo</label>
                  <input style={iS} value={name} onChange={e => setName(e.target.value)} placeholder="Elian Madrazo" />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Cargo</label>
                  <input style={iS} value={title} onChange={e => setTitle(e.target.value)} placeholder="Founder" />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Empresa</label>
                  <input style={iS} value={company} onChange={e => setCompany(e.target.value)} placeholder="Specialist Crew" />
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Tags (separados por coma)</label>
                  <input style={iS} value={tagsInput} onChange={e => setTagsInput(e.target.value)} placeholder="Engineer, Developer" />
                </div>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Subtítulo (una línea por línea)</label>
                  <textarea style={taS} rows={3} value={tagline} onChange={e => setTagline(e.target.value)} placeholder={"Meta Ads Manager\nWeb Dev"} />
                </div>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Link público personalizado</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: "#6b7280", whiteSpace: "nowrap", fontSize: "0.82rem" }}>{isOwnerCard ? "/em/me" : "/em/"}</span>
                    {!isOwnerCard && <input style={iS} value={slug} onChange={e => setSlug(e.target.value)} placeholder="nombre-apellido" />}
                  </div>
                  <div style={{ color: "#9ca3af", fontSize: "0.7rem", marginTop: 5 }}>
                    {isOwnerCard
                      ? "Este enlace está reservado exclusivamente para la tarjeta del propietario."
                      : "Usa letras, números y guiones. El link debe ser único."}
                  </div>
                </div>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Foto de perfil</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 4 }}>
                    {profileImage ? (
                      <img src={profileImage} alt="" style={{ width: 76, height: 76, borderRadius: "50%", objectFit: "cover", border: "2px solid #444", flexShrink: 0 }} />
                    ) : (
                      <div style={{ width: 76, height: 76, borderRadius: "50%", background: "#1a1a1a", border: "2px dashed #444", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "1.8rem", flexShrink: 0 }}>👤</div>
                    )}
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => profileFileRef.current?.click()}>
                        {profileImage ? "Cambiar foto" : "Subir foto desde tu dispositivo"}
                      </button>
                      {profileImage && (
                        <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={() => setProfileImage("")}>
                          Eliminar foto
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Links tab */}
          {tab === "links" && (
            <>
              {addingLink && (
                <div className={styles.formPanel} style={{ marginBottom: 16 }}>
                  <div className={styles.formPanelTitle}>Agregar enlace</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 10 }}>
                    <div>
                      <label className={styles.fieldLabel}>Tipo</label>
                      <select style={iS} value={newLinkType} onChange={e => setNewLinkType(e.target.value)}>
                        {CARD_LINK_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={styles.fieldLabel}>Etiqueta (visible)</label>
                      <input style={iS} value={newLinkLabel} onChange={e => setNewLinkLabel(e.target.value)} placeholder="Mobile, My Web..." />
                    </div>
                    <div>
                      <label className={styles.fieldLabel}>Valor *</label>
                      <input style={iS} value={newLinkValue} onChange={e => setNewLinkValue(e.target.value)} placeholder="+1 239 710 5099" />
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={addLink}>Agregar</button>
                    <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => { setAddingLink(false); setNewLinkValue(""); setNewLinkLabel(""); }}>Cancelar</button>
                  </div>
                </div>
              )}
              <div className={styles.tableWrap}>
                <div className={styles.tableHeader}>
                  <span className={styles.tableTitle}>Links ({links.length})</span>
                  <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={() => setAddingLink((v: boolean) => !v)}>
                    {addingLink ? "Cancelar" : "+ Agregar"}
                  </button>
                </div>
                {links.length === 0 ? (
                  <div className={styles.empty}>Sin links. Clic en "+ Agregar".</div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "10px 0" }}>
                    {links.map((link: CardEditorLink, idx: number) => (
                      <div key={link.id} style={{ background: "#111", border: "1px solid #222", borderRadius: 10, padding: "12px 14px" }}>
                        {editingLinkId === link.id ? (
                          <div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 8 }}>
                              <div><label className={styles.fieldLabel}>Tipo</label><select style={iS} value={editLinkType} onChange={e => setEditLinkType(e.target.value)}>{CARD_LINK_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                              <div><label className={styles.fieldLabel}>Etiqueta</label><input style={iS} value={editLinkLabel} onChange={e => setEditLinkLabel(e.target.value)} /></div>
                              <div><label className={styles.fieldLabel}>Valor</label><input style={iS} value={editLinkValue} onChange={e => setEditLinkValue(e.target.value)} /></div>
                            </div>
                            <div style={{ display: "flex", gap: 8 }}>
                              <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={saveEdit}>Guardar</button>
                              <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setEditingLinkId(null)}>Cancelar</button>
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ width: 34, height: 34, borderRadius: "50%", background: accentColor, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                              <span style={{ color: "#fff", fontSize: "0.65rem", fontWeight: 800, textTransform: "uppercase" }}>
                                {(CARD_LINK_TYPES.find(t => t.value === link.type)?.label || link.type).slice(0, 2)}
                              </span>
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontSize: "0.88rem", fontWeight: 600, color: "#f9fafb", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{link.value}</div>
                              <div style={{ fontSize: "0.74rem", color: "#9ca3af" }}>{CARD_LINK_TYPES.find(t => t.value === link.type)?.label}{link.label ? ` · ${link.label}` : ""}</div>
                            </div>
                            <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                              <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} style={{ fontSize: "0.65rem", padding: "2px 6px" }} onClick={() => moveLink(link.id, -1)} disabled={idx === 0}>↑</button>
                              <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} style={{ fontSize: "0.65rem", padding: "2px 6px" }} onClick={() => moveLink(link.id, 1)} disabled={idx === links.length - 1}>↓</button>
                              <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => startEdit(link)}>Editar</button>
                              <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={() => deleteLink(link.id)}>✕</button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* Appearance tab */}
          {tab === "appearance" && (
            <div className={styles.formPanel}>
              <div className={styles.formRow}>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Imagen del banner</label>
                  <div style={{ marginTop: 4 }}>
                    {bannerImage ? (
                      <div style={{ position: "relative", marginBottom: 10, borderRadius: 10, overflow: "hidden", border: "1px solid #333", background: bannerBgColor }}>
                        {/* drag-to-reposition area */}
                        <div
                          style={{ position: "relative", height: 120, cursor: "grab", userSelect: "none", touchAction: "none" }}
                          onMouseDown={e => {
                            e.preventDefault();
                            const el = e.currentTarget;
                            bannerDragRef.current = { active: true, sx: e.clientX, sy: e.clientY, spx: bannerPositionX, spy: bannerPositionY };
                            const onMove = (ev: MouseEvent) => {
                              if (!bannerDragRef.current.active) return;
                              const dx = ev.clientX - bannerDragRef.current.sx;
                              const dy = ev.clientY - bannerDragRef.current.sy;
                              const newX = Math.max(0, Math.min(100, bannerDragRef.current.spx - (dx / el.offsetWidth)  * 100));
                              const newY = Math.max(0, Math.min(100, bannerDragRef.current.spy - (dy / el.offsetHeight) * 100));
                              setBannerPositionX(Math.round(newX));
                              setBannerPositionY(Math.round(newY));
                            };
                            const onUp = () => { bannerDragRef.current.active = false; window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
                            window.addEventListener("mousemove", onMove);
                            window.addEventListener("mouseup", onUp);
                          }}
                        >
                          <img
                            src={bannerImage} alt=""
                            style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: `${bannerPositionX}% ${bannerPositionY}%`, display: "block", pointerEvents: "none", userSelect: "none" }}
                          />
                          {/* overlay hint */}
                          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.25)", opacity: 0, transition: "opacity 0.2s" }}
                            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.opacity = "0"; }}>
                            <span style={{ color: "#fff", fontSize: "0.78rem", fontWeight: 700, background: "rgba(0,0,0,0.55)", padding: "5px 12px", borderRadius: 20 }}>
                              ✥ Arrastra para reposicionar
                            </span>
                          </div>
                        </div>
                        {/* position readout + delete */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 10px", background: "#0d0d0d" }}>
                          <span style={{ fontSize: "0.7rem", color: "#6b7280", fontFamily: "monospace" }}>
                            posición: {bannerPositionX}% / {bannerPositionY}%
                          </span>
                          <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} style={{ fontSize: "0.68rem", padding: "2px 8px" }} onClick={() => setBannerImage("")}>
                            Eliminar imagen
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ height: 60, borderRadius: 8, background: bannerBgColor || bannerColor, border: "1px solid #333", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                        <span style={{ color: "rgba(255,255,255,0.55)", fontSize: "0.78rem" }}>Sin imagen — usando color de fondo</span>
                      </div>
                    )}
                    <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => bannerFileRef.current?.click()}>
                      {bannerImage ? "Cambiar imagen del banner" : "Subir imagen del banner"}
                    </button>
                  </div>
                </div>

                {/* Banner background color (behind transparent PNG) */}
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Color de fondo del banner</label>
                  <div style={{ fontSize: "0.72rem", color: "#6b7280", marginBottom: 6 }}>
                    Se ve detrás de imágenes PNG transparentes
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                    <input type="color" value={bannerBgColor} onChange={e => setBannerBgColor(e.target.value)} style={{ width: 44, height: 34, cursor: "pointer", borderRadius: 6, border: "1px solid #333", padding: 2 }} />
                    <input style={{ ...iS, flex: 1 }} value={bannerBgColor} onChange={e => setBannerBgColor(e.target.value)} placeholder="#000000" />
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {["#000000","#111111","#1a1a2e","#0f3460","#ffffff","#f9fafb","#FF3C00"].map((c: string) => (
                      <button key={c} onClick={() => setBannerBgColor(c)}
                        style={{ width: 26, height: 26, borderRadius: "50%", background: c, border: bannerBgColor === c ? "3px solid #fff" : "2px solid #444", cursor: "pointer" }} title={c} />
                    ))}
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Color del banner</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                    <input type="color" value={bannerColor} onChange={e => setBannerColor(e.target.value)} style={{ width: 44, height: 34, cursor: "pointer", borderRadius: 6, border: "1px solid #333", padding: 2 }} />
                    <input style={{ ...iS, flex: 1 }} value={bannerColor} onChange={e => setBannerColor(e.target.value)} placeholder="#FF3C00" />
                  </div>
                </div>
                <div className={styles.field}>
                  <label className={styles.fieldLabel}>Color de acento (iconos y botón)</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                    <input type="color" value={accentColor} onChange={e => setAccentColor(e.target.value)} style={{ width: 44, height: 34, cursor: "pointer", borderRadius: 6, border: "1px solid #333", padding: 2 }} />
                    <input style={{ ...iS, flex: 1 }} value={accentColor} onChange={e => setAccentColor(e.target.value)} placeholder="#FF3C00" />
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {["#FF3C00","#1877f2","#22c55e","#8b5cf6","#f59e0b","#111111","#374151"].map((c: string) => (
                      <button key={c} onClick={() => { setBannerColor(c); setAccentColor(c); }}
                        style={{ width: 28, height: 28, borderRadius: "50%", background: c, border: accentColor === c ? "3px solid #fff" : "2px solid transparent", cursor: "pointer" }} title={c} />
                    ))}
                  </div>
                </div>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Tamaño de la foto de perfil: {profilePhotoSize}px</label>
                  <input
                    type="range" min={60} max={140} step={4} value={profilePhotoSize}
                    onChange={e => setProfilePhotoSize(Number(e.target.value))}
                    style={{ width: "100%", accentColor: accentColor, marginTop: 6 }}
                  />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "#6b7280", marginTop: 2 }}>
                    <span>Pequeño (60px)</span><span>Grande (140px)</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === "agents" && <AgentAccessManager />}

          {/* Save */}
          {tab !== "agents" && saveConflict && (
            <div role="alert" data-testid="card-save-conflict" style={{ marginTop: 20, padding: "12px 14px", borderRadius: 10, border: "1px solid #b45309", background: "rgba(180,83,9,0.15)", color: "#fde68a", fontSize: "0.82rem", lineHeight: 1.5 }}>
              <div style={{ marginBottom: 8 }}>{saveConflict}</div>
              <button type="button" className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} data-testid="card-conflict-reload"
                onClick={() => { if (window.confirm("Recargar descartará tus cambios sin guardar en la tarjeta. ¿Continuar?")) window.location.reload(); }}>
                Recargar tarjeta
              </button>
            </div>
          )}
          {tab !== "agents" && saveErr && !saveConflict && (
            <div role="alert" data-testid="card-save-error" style={{ marginTop: 20, padding: "10px 14px", borderRadius: 10, border: "1px solid #7f1d1d", background: "rgba(127,29,29,0.2)", color: "#fecaca", fontSize: "0.82rem" }}>{saveErr}</div>
          )}
          {tab !== "agents" && <div style={{ marginTop: 24, display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleSave} disabled={saving}>
              {saving ? "Guardando…" : "Guardar tarjeta"}
            </button>
            <a href={cardPath} target="_blank" rel="noopener noreferrer" className={`${styles.btn} ${styles.btnSecondary}`} style={{ textDecoration: "none" }}>
              Ver tarjeta →
            </a>
          </div>}
        </div>

        {/* ── Live preview ── */}
        {tab !== "agents" && <div className={styles.cardEditorPreview} data-testid="card-live-preview" style={{ width: PREVIEW_W, maxWidth: "100%", flexShrink: 0, position: stacked ? "static" : "sticky", top: 24, alignSelf: stacked ? "center" : "flex-start" }}>
          <div style={{ fontSize: "0.73rem", color: "#6b7280", marginBottom: 8, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.07em", textAlign: "center" }}>
            Vista Previa en Vivo
          </div>
          <div style={{ width: PREVIEW_W, maxHeight: stacked ? "none" : 640, overflowX: "hidden", overflowY: "auto", borderRadius: 16, boxShadow: "0 8px 40px rgba(0,0,0,0.5)", border: "1px solid #2a2a2a", background: "#fff" }}>
            <div style={{ width: PREVIEW_W, height: Math.ceil(cardH * scale), overflow: "hidden" }}>
              <div ref={cardMeasureRef} style={{ width: CARD_W, transform: `scale(${scale})`, transformOrigin: "top left" }}>
                <CardPreview data={previewData} />
              </div>
            </div>
          </div>
          <div style={{ marginTop: 6, fontSize: "0.66rem", color: "#4b5563", textAlign: "center" }}>
            Los cambios se reflejan en tiempo real
          </div>
        </div>}

      </div>
    </>
  );
}


/* ── Notifications Settings ─────────────────────────── */
function NotificationsView({ toast }: { toast: (m: string) => void }) {
  const [loading,       setLoading]       = useState(true);
  const [saving,        setSaving]        = useState(false);
  const [notifySignup,  setNotifySignup]  = useState(true);
  const [notifySignin,  setNotifySignin]  = useState(false);
  const [adminEmail,    setAdminEmail]    = useState("elianmh21@gmail.com");

  useEffect(() => {
    fetch("/api/admin/settings", { credentials: "include" })
      .then(r => r.json())
      .then(d => {
        const s = d.settings;
        setNotifySignup(s.notifySignup);
        setNotifySignin(s.notifySignin);
        setAdminEmail(s.adminEmail || "");
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    const res = await fetch("/api/admin/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ notifySignup, notifySignin, adminEmail }),
    });
    setSaving(false);
    if (res.ok) toast("Configuración guardada ✓");
    else toast("Error al guardar");
  };

  const iS: React.CSSProperties = { width: "100%", padding: "7px 10px", background: "#1a1a1a", border: "1px solid #333", borderRadius: 6, color: "#fff", fontSize: "0.85rem", fontFamily: "inherit", boxSizing: "border-box", outline: "none" };

  const Toggle = ({ label, desc, value, onChange }: { label: string; desc: string; value: boolean; onChange: (v: boolean) => void }) => (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, padding: "18px 0", borderBottom: "1px solid #1a1a1a" }}>
      <div>
        <div style={{ fontWeight: 600, fontSize: "0.9rem", color: "#f9fafb", marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: "0.78rem", color: "#6b7280", lineHeight: 1.5 }}>{desc}</div>
      </div>
      <button
        onClick={() => onChange(!value)}
        style={{
          width: 48, height: 26, borderRadius: 13, border: "none", cursor: "pointer", flexShrink: 0, marginTop: 2,
          background: value ? "#f84125" : "#374151",
          position: "relative", transition: "background 0.2s",
        }}
      >
        <span style={{
          position: "absolute", top: 3, left: value ? 26 : 4,
          width: 20, height: 20, borderRadius: "50%", background: "#fff",
          transition: "left 0.2s", display: "block",
        }} />
      </button>
    </div>
  );

  if (loading) return <div className={styles.empty}>Cargando…</div>;

  return (
    <div style={{ maxWidth: 600 }}>
      <div className={styles.formPanel} style={{ marginBottom: 20 }}>
        <div className={styles.formPanelTitle} style={{ marginBottom: 4 }}>Email de destino</div>
        <div style={{ fontSize: "0.78rem", color: "#6b7280", marginBottom: 12 }}>
          Las notificaciones se enviarán a esta dirección de correo.
        </div>
        <input style={iS} type="email" value={adminEmail} onChange={e => setAdminEmail(e.target.value)} placeholder="elianmh21@gmail.com" />
      </div>

      <div className={styles.formPanel}>
        <div className={styles.formPanelTitle}>Alertas de acceso</div>
        <Toggle
          label="Nuevo registro"
          desc="Recibir email cuando alguien crea una cuenta nueva en la plataforma."
          value={notifySignup}
          onChange={setNotifySignup}
        />
        <Toggle
          label="Inicio de sesión"
          desc="Recibir email cuando un usuario existente inicia sesión (máximo una alerta por usuario cada 6 horas)."
          value={notifySignin}
          onChange={setNotifySignin}
        />
      </div>

      <div style={{ marginTop: 24 }}>
        <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleSave} disabled={saving}>
          {saving ? "Guardando…" : "Guardar configuración"}
        </button>
      </div>
    </div>
  );
}

const TAB_TITLES: Record<View, string> = {
  analytics:     "Analytics",
  leads:         "Leads CRM",
  call_guides:   "Flujo de llamadas",
  assistant:     "Asistente de la agencia",
  contacts:      "Contacts",
  clients:       "Clients",
  forms:         "Formularios",
  requests:      "Project Requests",
  faq:           "FAQ Questions",
  invoices:      "Invoices",
  portfolio:     "Portfolio",
  meta_ads:      "Meta Ads Manager",
  card:          "Mi Tarjeta Digital",
  notifications: "Notificaciones",
  team:          "Users & Activity",
};

const VALID_VIEWS: View[] = ["analytics", "leads", "call_guides", "assistant", "contacts", "clients", "forms", "requests", "faq", "invoices", "portfolio", "meta_ads", "card", "notifications", "team"];

const VIEW_TO_PERMISSION: Record<View, string> = {
  analytics: "analytics",
  leads: "leads",
  call_guides: "leads",
  assistant: "",
  contacts: "contacts",
  clients: "clients",
  forms: "clients",
  requests: "requests",
  invoices: "invoices",
  faq: "faq",
  portfolio: "portfolio",
  meta_ads: "meta_ads",
  card: "card",
  notifications: "notifications",
  team: "users",
};

function readViewFromHash(): View {
  const h = window.location.hash.replace("#", "") as View;
  return VALID_VIEWS.includes(h) ? h : "analytics";
}

const PERMISSIONS_LIST = [
  { id: "analytics", label: "Analytics" },
  { id: "leads", label: "Leads CRM" },
  { id: "contacts", label: "Contacts" },
  { id: "clients", label: "Clients" },
  { id: "requests", label: "Project Requests" },
  { id: "invoices", label: "Invoices" },
  { id: "faq", label: "FAQ Questions" },
  { id: "portfolio", label: "Portfolio" },
  { id: "meta_ads", label: "Meta Ads" },
  { id: "card", label: "Mi Tarjeta" },
  { id: "notifications", label: "Notifications" },
  { id: "users", label: "Team Admin" },
];
const DEFAULT_TEAM_PERMISSIONS = ["analytics", "leads", "clients", "card", "users"];
const AGENCY_EMAIL_DOMAIN = "myspecialistcrew.com";

function generateTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const randomValues = new Uint32Array(16);
  window.crypto.getRandomValues(randomValues);
  return `Sc!7${Array.from(randomValues, value => alphabet[value % alphabet.length]).join("")}`;
}

function TeamView({ adminProfile, toast }: { adminProfile: AdminProfile | null; toast: (m: string) => void }) {
  const [tab, setTab] = useState<"users" | "audit">("users");
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [modalUser, setModalUser] = useState<Partial<TeamUser> | null>(null);

  const fetchUsers = () => {
    setLoading(true);
    fetch("/api/admin/team-users", { credentials: "include" })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => setUsers(d.users || []))
      .catch(() => setErr("Failed to load users."))
      .finally(() => setLoading(false));
  };

  const fetchAudit = () => {
    setLoading(true);
    fetch("/api/admin/audit-log?limit=150", { credentials: "include" })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(d => setAudit(d.entries || []))
      .catch(() => setErr("Failed to load audit log."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (tab === "users") fetchUsers();
    else fetchAudit();
  }, [tab]);

  const handleSaveUser = async (data: any) => {
    const isNew = !modalUser?.id;
    const url = isNew ? "/api/admin/team-users" : `/api/admin/team-users/${modalUser.id}`;
    const method = isNew ? "POST" : "PATCH";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(data),
    });
    const result = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(result.error || "Could not save the team user");

    toast(isNew
      ? (result.emailSent ? "User created and login details emailed" : "User created, but the welcome email could not be sent")
      : "User updated successfully");
    setModalUser(null);
    setErr("");
    fetchUsers();
  };

  return (
    <div>
      <div style={{ display: "flex", gap: 16, marginBottom: 20, borderBottom: "1px solid #e5e7eb", paddingBottom: 10 }}>
        <button
          onClick={() => setTab("users")}
          style={{ background: "none", border: "none", fontSize: "0.9rem", fontWeight: tab === "users" ? 700 : 500, color: tab === "users" ? "#111827" : "#6b7280", cursor: "pointer" }}
        >
          Team Users
        </button>
        <button
          onClick={() => setTab("audit")}
          style={{ background: "none", border: "none", fontSize: "0.9rem", fontWeight: tab === "audit" ? 700 : 500, color: tab === "audit" ? "#111827" : "#6b7280", cursor: "pointer" }}
        >
          Audit Log
        </button>
      </div>

      {err && <div className={styles.formPanelError} style={{ marginBottom: 16 }}>{err}</div>}

      {tab === "users" && (
        <div className={styles.tableWrap}>
          <div className={styles.tableHeader}>
            <div className={styles.tableTitle}>Team Members</div>
            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={() => setModalUser({})}>
              + Add User
            </button>
          </div>
          {loading ? (
            <div className={styles.empty}>Loading users...</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr
                    key={u.id}
                    className={styles.trClickable}
                    onClick={() => {
                      if (u.isOwner) {
                        toast("Owner accounts cannot be edited.");
                        return;
                      }
                      if (u.id === adminProfile?.id) {
                        toast("You cannot edit your own access here.");
                        return;
                      }
                      setModalUser(u);
                    }}
                  >
                    <td>
                      <div className={styles.clientName}>{u.name || "Unnamed"} {u.isOwner && "(Owner)"}</div>
                    </td>
                    <td><div className={styles.clientEmail}>{u.email}</div></td>
                    <td>
                      <span className={`${styles.pill} ${u.isOwner ? styles.pillFeatured : styles.pillAdmin}`}>
                        {u.permissions.length === 0 ? "Full Access" : `${u.permissions.length} Permissions`}
                      </span>
                    </td>
                    <td>
                      <span className={`${styles.pill} ${u.active ? styles.pillActive : styles.pillHidden}`}>
                        {u.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={4} className={styles.empty}>No team members found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === "audit" && (
        <div className={styles.tableWrap}>
          <div className={styles.tableHeader}>
            <div className={styles.tableTitle}>Activity Log</div>
          </div>
          {loading ? (
            <div className={styles.empty}>Loading activity...</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {audit.map(a => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: "nowrap", fontSize: "0.75rem", color: "#6b7280" }}>
                      {new Date(a.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <div className={styles.clientName}>{a.actorName || "System"}</div>
                      <div className={styles.clientEmail}>{a.actorEmail}</div>
                    </td>
                    <td>
                      <span className={styles.pill} style={{ background: "#f3f4f6", color: "#374151" }}>
                        {a.action}
                      </span>
                    </td>
                    <td style={{ fontSize: "0.75rem", color: "#6b7280", maxWidth: 250, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={a.details || ""}>
                      {a.details || "-"}
                    </td>
                  </tr>
                ))}
                {audit.length === 0 && (
                  <tr>
                    <td colSpan={4} className={styles.empty}>No activity found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      )}

      {modalUser && (
        <TeamUserModal
          user={modalUser}
          onClose={() => setModalUser(null)}
          onSave={handleSaveUser}
        />
      )}
    </div>
  );
}

function TeamUserModal({ user, onClose, onSave }: { user: Partial<TeamUser>; onClose: () => void; onSave: (d: any) => Promise<void> }) {
  const isNew = !user.id;
  const [name, setName] = useState(user.name || "");
  const [email, setEmail] = useState(user.email || "");
  const [useAgencyEmail, setUseAgencyEmail] = useState(false);
  const [emailPrefix, setEmailPrefix] = useState("");
  const [password, setPassword] = useState(() => isNew ? generateTemporaryPassword() : "");
  const [active, setActive] = useState(user.active !== false);
  const [permissions, setPermissions] = useState<string[]>(
    user.permissions && user.permissions.length > 0 ? user.permissions : (isNew ? DEFAULT_TEAM_PERMISSIONS : []),
  );
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  const handleToggle = (id: string) => {
    setPermissions(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  };

  const handleSave = async () => {
    if (!name.trim()) return setErr("Name is required");
    const generatedPrefix = (emailPrefix || name)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.+|\.+$/g, "");
    const finalEmail = useAgencyEmail ? `${generatedPrefix}@${AGENCY_EMAIL_DOMAIN}` : email.trim().toLowerCase();
    if (isNew && !finalEmail) return setErr("Email is required");
    if (isNew && useAgencyEmail && !generatedPrefix) return setErr("Enter a valid email name");
    if (isNew && !password.trim()) return setErr("Password is required");
    if (isNew && password.length < 8) return setErr("Password must be at least 8 characters");
    if (permissions.length === 0) return setErr("Select at least one permission");

    setErr("");
    setSaving(true);
    const data: any = { name: name.trim(), permissions, active };
    if (isNew) {
      data.email = finalEmail;
      data.password = password;
      data.sendWelcomeEmail = true;
    }

    try {
      await onSave(data);
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not save the team user");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.modalBox} style={{ maxWidth: 500 }}>
        <div className={styles.modalHeader}>
          <span className={styles.modalTitle}>{isNew ? "New Team Member" : "Edit Team Member"}</span>
          <button className={styles.modalClose} onClick={onClose}>✕</button>
        </div>

        <div className={styles.modalBody}>
          {err && <div className={styles.formPanelError} style={{ marginBottom: 12 }}>{err}</div>}
          <div className={styles.formRow}>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Name</label>
              <input className={styles.fieldInput} value={name} onChange={e => setName(e.target.value)} placeholder="Full Name" />
            </div>
            {isNew && (
              <>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Email Address</label>
                  <label className={styles.checkRow} style={{ marginBottom: 8 }}>
                    <input type="checkbox" checked={useAgencyEmail} onChange={e => {
                      const enabled = e.target.checked;
                      setUseAgencyEmail(enabled);
                      if (enabled && !emailPrefix && name) setEmailPrefix(name);
                    }} />
                    Use agency email (@{AGENCY_EMAIL_DOMAIN})
                  </label>
                  {useAgencyEmail ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <input className={styles.fieldInput} value={emailPrefix} onChange={e => setEmailPrefix(e.target.value)} placeholder="first.last" />
                      <span style={{ color: "#6b7280", whiteSpace: "nowrap" }}>@{AGENCY_EMAIL_DOMAIN}</span>
                    </div>
                  ) : (
                    <input className={styles.fieldInput} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
                  )}
                  <div style={{ color: "#9ca3af", fontSize: "0.7rem", marginTop: 5 }}>
                    This creates the login address. The mailbox or forwarding address must already exist with your email provider.
                  </div>
                </div>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Temporary Password</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input className={styles.fieldInput} type="text" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Use a strong password" />
                    <button type="button" className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => setPassword(generateTemporaryPassword())}>
                      Generate
                    </button>
                  </div>
                  <div style={{ color: "#9ca3af", fontSize: "0.7rem", marginTop: 5 }}>
                    A secure password is generated automatically and the login details are emailed to the new user.
                  </div>
                </div>
              </>
            )}
            {!isNew && (
              <div className={`${styles.field} ${styles.fieldFull}`}>
                <label className={styles.checkRow}>
                  <input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />
                  Account is active
                </label>
              </div>
            )}
          </div>

          <div className={styles.modalSectionTitle} style={{ marginTop: 12 }}>Permissions</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {PERMISSIONS_LIST.map(p => (
              <label key={p.id} className={styles.checkRow} style={{ background: "#f9fafb", padding: "8px 12px", borderRadius: 6, border: "1px solid #e5e7eb" }}>
                <input
                  type="checkbox"
                  checked={permissions.includes(p.id)}
                  onChange={() => handleToggle(p.id)}
                />
                {p.label}
              </label>
            ))}
          </div>
          <div style={{ fontSize: "0.7rem", color: "#9ca3af", marginTop: 4 }}>
            Select at least one permission. Full owner access is reserved for the primary account.
          </div>
        </div>

        <div className={styles.modalFooter}>
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose} disabled={saving}>Cancel</button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
export default function AdminDashboard() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [, setLocation] = useLocation();
  const [view, setView] = useState<View>(readViewFromHash);
  const { msg: toastMsg, show: showToast } = useToast();
  const [roleStatus, setRoleStatus] = useState<"loading" | "admin" | "denied">("loading");
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => typeof window !== "undefined" && window.innerWidth <= 768);

  // Tracks whether the Meta Ads form currently has unsaved changes
  const metaAdsDirtyRef = useRef(false);
  const callGuidesDirtyRef = useRef(false);
  const assistantDirtyRef = useRef(false);

  const navigate = useCallback((v: View) => {
    setView(v);
    window.location.hash = v;
  }, []);

  // Guard sidebar navigation: prompt the admin when Meta Ads form has unsaved changes
  const guardedNavigate = useCallback((v: View) => {
    if (assistantDirtyRef.current && view !== v) {
      if (!window.confirm("Hay texto sin enviar, ajustes sin guardar o una respuesta en curso en el asistente. ¿Salir de todos modos?")) return;
      assistantDirtyRef.current = false;
    }
    if (callGuidesDirtyRef.current && view !== v) {
      if (!window.confirm("Hay cambios sin guardar en el flujo de llamadas. ¿Salir sin guardarlos?")) return;
      callGuidesDirtyRef.current = false;
    }
    if (metaAdsDirtyRef.current && view !== v) {
      if (!window.confirm("You have unsaved Meta Ads changes. Leave without saving?")) return;
      // User confirmed leaving — clear dirty flag so guard doesn't re-trigger
      metaAdsDirtyRef.current = false;
    }
    navigate(v);
  }, [view, navigate]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!user) { setLocation("/sign-in"); return; }
    // Verify ADMIN role against DB (Clerk identity alone is not enough)
    fetch("/api/admin/me", { credentials: "include" })
      .then(r => r.ok ? r.json() : Promise.reject(r.status))
      .then(d => {
        if (d.user?.role === "ADMIN") {
          setRoleStatus("admin");
          setAdminProfile(d.user);
        } else {
          setRoleStatus("denied");
        }
      })
      .catch(() => setRoleStatus("denied"));
  }, [user, isLoaded, setLocation]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("sc_admin_sidebar_collapsed");
      if (stored === "true" || stored === "false") setSidebarCollapsed(stored === "true");
      else setSidebarCollapsed(window.innerWidth <= 768);
    } catch {}
  }, []);

  const [winW, setWinW] = useState(() => typeof window !== "undefined" ? window.innerWidth : 1280);
  useEffect(() => {
    const h = () => setWinW(window.innerWidth);
    window.addEventListener("resize", h);
    window.addEventListener("orientationchange", h);
    return () => { window.removeEventListener("resize", h); window.removeEventListener("orientationchange", h); };
  }, []);
  const navPref = usePaneWidth(user?.id ? `sc_admin_nav_width:${user.id}` : null, NAV_W_DEFAULT, NAV_W_MIN, NAV_W_MAX);
  const isMobileNav = winW <= 768;
  // Keep at least ~360px for the main area; nav shrinks to icons before main is squeezed.
  const navMaxFit = Math.max(NAV_W_MIN, Math.min(NAV_W_MAX, winW - 56 - 360));
  const navWidth = Math.min(navPref.width, navMaxFit);
  const navIconOnly = !isMobileNav && navWidth < NAV_ICON_ONLY_BELOW;

  const toggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem("sc_admin_sidebar_collapsed", String(next)); } catch {}
      return next;
    });
  };

  const isAllowed = useCallback((v: View) => {
    if (!adminProfile) return false;
    if (v === "assistant") return true;
    if (!adminProfile.permissions || adminProfile.permissions.length === 0) return true;
    if (v === "call_guides") return adminProfile.permissions.includes("leads") || adminProfile.permissions.includes("contacts");
    return adminProfile.permissions.includes(VIEW_TO_PERMISSION[v]);
  }, [adminProfile]);

  useEffect(() => {
    if (roleStatus === "admin" && adminProfile) {
      if (!isAllowed(view)) {
         const firstAllowed = NAV.find(n => isAllowed(n.view));
         if (firstAllowed) guardedNavigate(firstAllowed.view);
      }
    }
  }, [roleStatus, adminProfile, view, isAllowed, guardedNavigate]);

  const handleSignOut = async () => {
    if (assistantDirtyRef.current) {
      if (!window.confirm("Hay cambios sin enviar o guardar en el asistente. ¿Cerrar sesión de todos modos?")) return;
      assistantDirtyRef.current = false;
    }
    if (callGuidesDirtyRef.current) {
      if (!window.confirm("Hay cambios sin guardar en el flujo de llamadas. ¿Cerrar sesión sin guardarlos?")) return;
      callGuidesDirtyRef.current = false;
    }
    if (metaAdsDirtyRef.current) {
      if (!window.confirm("You have unsaved Meta Ads changes. Sign out without saving?")) return;
      metaAdsDirtyRef.current = false;
    }
    await signOut();
    setLocation("/sign-in");
  };

  if (!isLoaded || !user || roleStatus === "loading") {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0a" }}>
        <div style={{ color: "#6b7280", fontSize: "0.9rem" }}>Verificando acceso…</div>
      </div>
    );
  }

  if (roleStatus === "denied") {
    return (
      <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#0a0a0a", gap: 18 }}>
        <div style={{ color: "#f9fafb", fontWeight: 700, fontSize: "1.2rem" }}>Acceso restringido</div>
        <div style={{ color: "#9ca3af", fontSize: "0.9rem", textAlign: "center", maxWidth: 340 }}>
          Tu cuenta no tiene permisos de administrador. Si crees que esto es un error, contacta al administrador del sistema.
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <a href="/" style={{ padding: "10px 20px", background: "#1a1a1a", color: "#f9fafb", borderRadius: 8, textDecoration: "none", fontSize: "0.9rem", border: "1px solid #333" }}>
            Ir al inicio
          </a>
          <button onClick={handleSignOut} style={{ padding: "10px 20px", background: "#f84125", color: "#fff", border: "none", borderRadius: 8, cursor: "pointer", fontSize: "0.9rem", fontFamily: "inherit" }}>
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }


  const allowedNav = NAV.filter(n => isAllowed(n.view));
  const sections = [...new Set(allowedNav.map(n => n.section))];
  const activeSection = allowedNav.find(n => n.view === view)?.section || sections[0];

  const SECTION_ICONS: Record<string, any> = {
    "Dashboard": BarChart3,
    "CRM": FolderKanban,
    "Billing": Receipt,
    "Content": FileText,
    "Marketing": Megaphone,
    "Administration": UserCog,
  };

  const handleSectionClick = (sec: string) => {
    if (sidebarCollapsed) setSidebarCollapsed(false);
    if (activeSection === sec) return;
    const firstView = allowedNav.find(n => n.section === sec);
    if (firstView) guardedNavigate(firstView.view);
  };


  const handleNavClick = (v: View) => {
    guardedNavigate(v);
    if (typeof window !== "undefined" && window.innerWidth <= 768) {
      setSidebarCollapsed(true);
    }
  };
  return (
    <div className={styles.adminLayout}>
      {/* ── Sidebar ── */}
      <aside className={`${styles.sidebar} ${sidebarCollapsed ? styles.sidebarCollapsed : ""}`}>
        {/* Primary Icons Pane */}
        <div className={styles.sidebarPrimary}>
          <div className={styles.sidebarLogo}>
            <img src="/brand/icon-w.png" alt="SC" style={{ height: 32, width: 32, borderRadius: 7, display: "block" }} />
          </div>
          {sections.map(sec => {
            const Icon = SECTION_ICONS[sec] || CircleHelp;
            const isActive = activeSection === sec;
            return (
              <button
                key={sec}
                className={`${styles.primaryNavItem} ${isActive ? styles.active : ""}`}
                onClick={() => handleSectionClick(sec)}
                title={sec}
                data-testid={`button-admin-section-${sec.toLowerCase().replace(/\s+/g, "-")}`}
              >
                <Icon size={20} strokeWidth={1.8} />
              </button>
            );
          })}

          <div className={styles.primaryBottom}>
            <button
              className={styles.sidebarToggle}
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? "Expand Menu" : "Collapse Menu"}
              title={sidebarCollapsed ? "Expand Menu" : "Collapse Menu"}
            >
              {sidebarCollapsed ? <PanelRightOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>
        </div>

        {/* Secondary Navigation Pane */}
        <div
          className={`${styles.sidebarSecondary} ${navIconOnly ? styles.secondaryIconOnly : ""}`}
          style={!isMobileNav && !sidebarCollapsed ? { width: navWidth } : undefined}
          data-testid="nav-admin-secondary"
        >
          <div className={styles.secondaryHeader} title={activeSection}>{navIconOnly ? activeSection.slice(0, 3) : activeSection}</div>
          <div className={styles.secondaryNav}>
            {allowedNav.filter(n => n.section === activeSection).map(n => (
              <button
                key={n.view}
                className={`${styles.navItem} ${view === n.view ? styles.active : ""}`}
                onClick={() => handleNavClick(n.view)}
                title={n.label}
                aria-label={n.label}
                aria-current={view === n.view ? "page" : undefined}
                data-testid={`button-admin-view-${n.view}`}
              >
                {(() => {
                  const Icon = NAV_ICONS[n.view];
                  return <Icon className={styles.navIco} size={15} strokeWidth={1.8} />;
                })()}
                <span className={styles.navLabel}>{n.label}</span>
                {n.view === "assistant" && <AssistantUnreadBadge />}
              </button>
            ))}
          </div>

          <div className={styles.secondaryFooter}>
            <div className={styles.sidebarUser} title={user.fullName || user.firstName || user.emailAddresses[0]?.emailAddress || ""}>{user.fullName || user.firstName || user.emailAddresses[0]?.emailAddress}</div>
            <div className={styles.sidebarRole}>Administrator</div>
            <button className={styles.btnLogout} onClick={handleSignOut} aria-label="Sign Out" title="Sign Out">
              <LogOut size={15} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
        {!isMobileNav && !sidebarCollapsed && (
          <ResizeHandle
            className={styles.navResizer}
            value={navWidth}
            min={NAV_W_MIN}
            max={navMaxFit}
            onChange={navPref.setWidth}
            onReset={navPref.reset}
            label="Ajustar ancho del menú"
            testId="separator-admin-nav"
          />
        )}
      </aside>

      {/* ── Main ── */}
      <main className={styles.main}>
        <div className={styles.topbar}>
          <span className={styles.topbarTitle}>{TAB_TITLES[view]}</span>
          <div className={styles.topbarActions}>
            <a href="/" target="_blank" rel="noopener noreferrer" className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}>
              View Site →
            </a>
          </div>
        </div>

        <div className={styles.content}>
          {view === "analytics" && <AnalyticsView />}
          {view === "leads"     && <LeadsView toast={showToast} />}
          {view === "call_guides" && isAllowed("call_guides") && (
            <CallCenter key={user?.id ?? "signed-out"} onDirtyChange={dirty => { callGuidesDirtyRef.current = dirty; }} />
          )}
          {view === "assistant" && (
            <AgencyAssistant
              onDirtyChange={d => { assistantDirtyRef.current = d; }}
              onOpenView={v => { if (VALID_VIEWS.includes(v as View)) guardedNavigate(v as View); }}
            />
          )}
          {view === "contacts"  && <ContactsView toast={showToast} navigate={navigate} />}
          {view === "portfolio" && <PortfolioView toast={showToast} onDirtyChange={d => { metaAdsDirtyRef.current = d; }} />}
          {view === "meta_ads"  && <MetaAdsView toast={showToast} onDirtyChange={d => { metaAdsDirtyRef.current = d; }} />}
          {view === "clients"   && <ClientsView toast={showToast} navigate={navigate} />}
          {view === "forms" && isAllowed("forms") && <FormsAdminView />}
          {view === "requests"  && <RequestsView toast={showToast} />}
          {view === "invoices"  && <InvoicesView toast={showToast} />}
          {view === "faq"       && <FaqView toast={showToast} />}
          {view === "card"          && <CardEditorView toast={showToast} />}
          {view === "notifications"  && <NotificationsView toast={showToast} />}
          {view === "team"      && <TeamView adminProfile={adminProfile} toast={showToast} />}
        </div>
      </main>

      {/* ── Toast ── */}
      {toastMsg && <div className={styles.toast}>{toastMsg}</div>}
    </div>
  );
}

async function resizeMetaImage(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 200, maxH = 200;
        let w = img.width, h = img.height;
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function MetaAdsAdminSection({ toast, onDirtyChange }: { toast: (m: string) => void; onDirtyChange?: (dirty: boolean) => void }) {
  const [rows, setRows] = useState<MetaAdsResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [discOpen, setDiscOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const imgInputRef = useRef<HTMLInputElement>(null);

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<typeof EMPTY_META_FORM>(EMPTY_META_FORM);
  // Snapshot of form values at the moment the form was opened; dirty = form !== initialForm
  const [initialForm, setInitialForm] = useState<typeof EMPTY_META_FORM>(EMPTY_META_FORM);

  // Detect unsaved changes by comparing current form to the snapshot taken when the form opened
  const isDirty = useMemo(() => {
    if (!showForm) return false;
    return JSON.stringify(form) !== JSON.stringify(initialForm);
  }, [showForm, form, initialForm]);

  // Notify parent whenever dirty state changes
  useEffect(() => { onDirtyChange?.(isDirty); }, [isDirty, onDirtyChange]);

  // Warn on browser tab close / page reload when form is dirty
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const fetchRows = useCallback(() => {
    setLoading(true);
    fetch("/api/admin/meta-ads-results", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setRows(d.rows || []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => { fetchRows(); }, [fetchRows]);

  const openAdd = () => {
    setEditId(null);
    setForm(EMPTY_META_FORM);
    setInitialForm(EMPTY_META_FORM);
    setFormError("");
    setShowForm(true);
  };

  const openEdit = (row: MetaAdsResult) => {
    const loaded = { sector: row.sector, reach: row.reach, impressions: row.impressions, clicks: row.clicks, ctr: row.ctr, conversions: row.conversions, spend: row.spend, imageUrl: row.imageUrl || "" };
    setEditId(row.id);
    setForm(loaded);
    setInitialForm(loaded);
    setFormError("");
    setShowForm(true);
  };

  const handleImageFile = async (file: File) => {
    const b64 = await resizeMetaImage(file);
    setForm(f => ({ ...f, imageUrl: b64 }));
    if (imgInputRef.current) imgInputRef.current.value = "";
  };

  const handleSave = async () => {
    if (!form.sector.trim()) { setFormError("El sector es obligatorio."); return; }
    setSaving(true); setFormError("");
    try {
      const url = editId ? `/api/admin/meta-ads-results/${editId}` : "/api/admin/meta-ads-results";
      const method = editId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method, headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...form, ...(editId ? {} : { sortOrder: rows.length }) }),
      });
      if (!res.ok) throw new Error();
      setShowForm(false);
      setEditId(null);
      setForm(EMPTY_META_FORM);
      setInitialForm(EMPTY_META_FORM);
      fetchRows();
      toast(editId ? "Fila actualizada" : "Fila agregada");
    } catch { setFormError("Error al guardar. Intenta de nuevo."); }
    finally { setSaving(false); }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditId(null);
    setForm(EMPTY_META_FORM);
    setInitialForm(EMPTY_META_FORM);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta fila?")) return;
    await fetch(`/api/admin/meta-ads-results/${id}`, { method: "DELETE", credentials: "include" });
    fetchRows();
    toast("Fila eliminada");
  };

  return (
    <div style={{ marginBottom: 32 }}>
      <style>{`@keyframes fadeInUp { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:translateY(0) } }`}</style>

      {/* Add/Edit Form */}
      {showForm && (
        <div className={styles.formPanel} style={{ marginBottom: 16 }}>
          <div className={styles.formPanelTitle}>{editId ? "Editar fila Meta Ads" : "Agregar fila Meta Ads"}</div>
          <div className={styles.formRow}>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Sector / Industria *</label>
              <input className={styles.fieldInput} placeholder="Ej: Restaurante / Food & Bev" value={form.sector} onChange={e => setForm(f => ({ ...f, sector: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Alcance</label>
              <input className={styles.fieldInput} placeholder="142,300" value={form.reach} onChange={e => setForm(f => ({ ...f, reach: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Impresiones</label>
              <input className={styles.fieldInput} placeholder="389,500" value={form.impressions} onChange={e => setForm(f => ({ ...f, impressions: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Clics</label>
              <input className={styles.fieldInput} placeholder="4,820" value={form.clicks} onChange={e => setForm(f => ({ ...f, clicks: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>CTR</label>
              <input className={styles.fieldInput} placeholder="1.24%" value={form.ctr} onChange={e => setForm(f => ({ ...f, ctr: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Conversiones</label>
              <input className={styles.fieldInput} placeholder="218" value={form.conversions} onChange={e => setForm(f => ({ ...f, conversions: e.target.value }))} />
            </div>
            <div className={styles.field}>
              <label className={styles.fieldLabel}>Inversión</label>
              <input className={styles.fieldInput} placeholder="$1,200" value={form.spend} onChange={e => setForm(f => ({ ...f, spend: e.target.value }))} />
            </div>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Imagen / Logo</label>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt="preview" style={{ width: 48, height: 48, borderRadius: 8, objectFit: "cover", border: "1px solid #333" }} />
                ) : (
                  <div style={{ width: 48, height: 48, borderRadius: 8, background: "#1a1a1a", border: "1px solid #222", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                  </div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <button type="button" className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={() => imgInputRef.current?.click()}>
                    {form.imageUrl ? "Cambiar imagen" : "Subir imagen"}
                  </button>
                  {form.imageUrl && (
                    <button type="button" className={`${styles.btn} ${styles.btnSm}`} style={{ color: "#ef4444", background: "transparent", border: "1px solid #ef4444" }} onClick={() => setForm(f => ({ ...f, imageUrl: "" }))}>
                      Quitar
                    </button>
                  )}
                </div>
                <input ref={imgInputRef} type="file" accept="image/*" style={{ display: "none" }}
                  onChange={e => { const f = e.target.files?.[0]; if (f) handleImageFile(f); }} />
              </div>
              <p style={{ fontSize: "0.72rem", color: "#6b7280", marginTop: 4 }}>Se redimensiona automáticamente a 200×200 px.</p>
            </div>
          </div>
          {formError && <p className={styles.formPanelError}>{formError}</p>}
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={handleSave} disabled={saving}>{saving ? "Guardando..." : editId ? "Actualizar" : "Agregar fila"}</button>
            <button className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`} onClick={handleCancel}>Cancelar</button>
          </div>
        </div>
      )}

      {/* Table display */}
      <div style={{ position: "relative" }}>

        {/* Header row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, position: "relative" }}>
            <span style={{ fontWeight: 700, fontSize: "0.9rem", color: "#f9fafb" }}>Meta Ads Results</span>
            <span style={{ fontSize: "0.72rem", color: "#6b7280", background: "#111", border: "1px solid #1f1f1f", borderRadius: 20, padding: "2px 10px" }}>
              {loading ? "…" : `${rows.length} campaigns`} · identities protected
            </span>
            {/* Disclaimer button */}
            <button
              onClick={() => setDiscOpen(v => !v)}
              title="Results disclaimer"
              style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 20, height: 20, borderRadius: "50%", border: "1.5px solid #374151", background: "none", cursor: "pointer", color: "#6b7280", fontSize: "0.65rem", fontWeight: 700, flexShrink: 0, transition: "border-color 0.15s, color 0.15s" }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "#f84125"; (e.currentTarget as HTMLButtonElement).style.color = "#f84125"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = "#374151"; (e.currentTarget as HTMLButtonElement).style.color = "#6b7280"; }}
            >?</button>
            {discOpen && (
              <div style={{
                position: "absolute", top: "calc(100% + 8px)", left: 0, zIndex: 30, width: 340,
                background: "#111", border: "1px solid #222", borderRadius: 12,
                padding: "14px 16px", fontSize: "0.77rem", color: "#9ca3af", lineHeight: 1.7,
                boxShadow: "0 12px 40px rgba(0,0,0,0.85)", animation: "fadeInUp 0.15s ease",
              }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, color: "#f9fafb", fontSize: "0.82rem" }}>Results Disclaimer</span>
                  <button onClick={() => setDiscOpen(false)} style={{ background: "none", border: "none", color: "#4b5563", cursor: "pointer", fontSize: "1rem", lineHeight: 1, padding: 0 }}>×</button>
                </div>
                These results were obtained with specific companies operating under their own individual market conditions. They are <strong style={{ color: "#f9fafb" }}>not a guarantee</strong> that identical outcomes are replicable with other businesses, but they are a verified showcase of real achievements by our team.
              </div>
            )}
          </div>
          <button className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={openAdd}>+ Add row</button>
        </div>

        <div style={{ border: "1px solid #1f1f1f", borderRadius: 12, overflow: "hidden", background: "#0d0d0d" }}>
          {/* Fixed header */}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
              <thead>
                <tr style={{ background: "#111", borderBottom: "1px solid #1f1f1f" }}>
                  {META_COLS_DISPLAY.map(c => (
                    <th key={c} style={{ padding: "11px 14px", textAlign: "left", fontSize: "0.68rem", fontWeight: 700, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.07em", whiteSpace: "nowrap" }}>{c}</th>
                  ))}
                </tr>
              </thead>
            </table>
          </div>

          {/* Scrollable body */}
          {loading ? (
            <div style={{ padding: "18px 14px", fontSize: "0.82rem", color: "#6b7280" }}>Cargando…</div>
          ) : rows.length === 0 ? (
            <div style={{ padding: "18px 14px", fontSize: "0.82rem", color: "#6b7280" }}>No hay filas aún. Agrega la primera arriba.</div>
          ) : (
            <div style={{ maxHeight: META_ROW_H * META_VISIBLE, overflowY: "auto", overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={row.id}
                      style={{ borderBottom: i < rows.length - 1 ? "1px solid #161616" : "none", transition: "background 0.12s" }}
                      onMouseEnter={e => (e.currentTarget.style.background = "#111")}
                      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                      <td style={{ padding: "8px 14px", whiteSpace: "nowrap" }}>
                        {row.imageUrl ? (
                          <img src={row.imageUrl} alt={row.sector} style={{ width: 36, height: 36, borderRadius: 8, objectFit: "cover", border: "1px solid #222" }} />
                        ) : (
                          <div style={{ width: 36, height: 36, borderRadius: 8, background: "#1a1a1a", border: "1px solid #222", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "8px 14px", fontSize: "0.82rem", color: "#e5e7eb", fontWeight: 500, whiteSpace: "nowrap" }}>{row.sector}</td>
                      <td style={{ padding: "8px 14px", fontSize: "0.82rem", color: "#a78bfa", fontWeight: 600, whiteSpace: "nowrap" }}>{row.reach || "—"}</td>
                      <td style={{ padding: "8px 14px", fontSize: "0.82rem", color: "#818cf8", whiteSpace: "nowrap" }}>{row.impressions || "—"}</td>
                      <td style={{ padding: "8px 14px", fontSize: "0.82rem", color: "#38bdf8", whiteSpace: "nowrap" }}>{row.clicks || "—"}</td>
                      <td style={{ padding: "8px 14px" }}>
                        <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#22c55e", background: "rgba(34,197,94,0.1)", borderRadius: 20, padding: "2px 9px" }}>{row.ctr || "—"}</span>
                      </td>
                      <td style={{ padding: "8px 14px", fontSize: "0.82rem", color: "#fb923c", fontWeight: 600, whiteSpace: "nowrap" }}>{row.conversions || "—"}</td>
                      <td style={{ padding: "8px 14px", fontSize: "0.82rem", color: "#6b7280", whiteSpace: "nowrap" }}>{row.spend || "—"}</td>
                      <td style={{ padding: "8px 14px", whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button className={`${styles.btn} ${styles.btnSm}`} style={{ fontSize: "0.72rem", padding: "3px 8px", background: "#1f1f1f", color: "#d1d5db", border: "1px solid #333" }} onClick={() => openEdit(row)}>Editar</button>
                          <button className={`${styles.btn} ${styles.btnDanger} ${styles.btnSm}`} onClick={() => handleDelete(row.id)}>Del</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Rainbow divider */}
          <div style={{ height: 2, background: "linear-gradient(90deg,#f84125 0%,#a855f7 50%,#3b82f6 100%)", opacity: 0.35 }} />
          {rows.length > META_VISIBLE && (
            <div style={{ padding: "7px 14px", fontSize: "0.68rem", color: "#374151", display: "flex", alignItems: "center", gap: 5 }}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="7 13 12 18 17 13"/><polyline points="7 6 12 11 17 6"/></svg>
              Scroll para ver las {rows.length - META_VISIBLE} filas adicionales
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
