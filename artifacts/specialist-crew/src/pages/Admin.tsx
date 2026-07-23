import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "../context/AuthContext";
import styles from "../styles/admin.module.css";
import AdminPipeline from "../components/AdminPipeline";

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
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  service: string | null;
  notes: string | null;
  budget: string | null;
  timeframe: string | null;
  stage: string;
  source: string;
  createdAt: string;
};

type PortfolioItem = {
  id: string;
  title: string;
  description: string;
  url: string;
  category: string;
  tags: string;
  featured: boolean;
  active: boolean;
  sortOrder: string;
};

type AdminData = { users: UserRecord[] };

const STAGES = ["NEW", "CONTACTED", "QUALIFIED", "WON", "LOST"] as const;
const STAGE_LABELS: Record<string, string> = {
  NEW: "Nuevo",
  CONTACTED: "Contactado",
  QUALIFIED: "Calificado",
  WON: "Ganado",
  LOST: "Perdido",
};
const TIMEFRAME_LABELS: Record<string, string> = {
  ASAP: "Lo antes posible",
  "1_MONTH": "1 mes",
  "3_MONTHS": "1-3 meses",
  "6_MONTHS": "3-6 meses",
  FLEXIBLE: "Flexible",
};

function AdminUserCard({ user, onRefresh }: { user: UserRecord; onRefresh: () => void }) {
  const [loading, setLoading] = useState(false);

  const handleCreateProject = async () => {
    setLoading(true);
    await fetch("/api/admin/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ userId: user.id, title: "Standard Project Template" }),
    });
    setLoading(false);
    onRefresh();
  };

  const handleToggle = async (taskId: string, current: boolean) => {
    await fetch(`/api/admin/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ completed: !current }),
    });
    onRefresh();
  };

  return (
    <div className={styles.userCard}>
      <div className={styles.userCardHeader}>
        <div className={styles.userAvatar}>{user.name ? user.name.charAt(0).toUpperCase() : "?"}</div>
        <div className={styles.userInfo}>
          <h3>{user.name || "Anonymous User"}</h3>
          <p className={styles.userEmail}>{user.email || "No email"}</p>
        </div>
      </div>
      <div className={styles.userStats}>
        <div className={styles.badge}><span>💡 Ideas:</span> <strong>{user.chats.length}</strong></div>
        <div className={styles.badge}><span>📁 Projects:</span> <strong>{user.projects.length}</strong></div>
      </div>
      <div className={styles.projectsSection}>
        {user.projects.length === 0 ? (
          <button className={styles.createProjectBtn} onClick={handleCreateProject} disabled={loading}>
            {loading ? "Initializing..." : "+ Create Project"}
          </button>
        ) : (
          <div className={styles.projectList}>
            {user.projects.map((proj) => (
              <div key={proj.id} className={styles.projectBox}>
                <div className={styles.projectHeader}>
                  <h4>{proj.title || "Unnamed Project"}</h4>
                  <span className={styles.statusDot}></span>
                </div>
                <div className={styles.taskList}>
                  {proj.tasks.map((task) => (
                    <label key={task.id} className={styles.taskItem}>
                      <input
                        type="checkbox"
                        className={styles.taskCheckbox}
                        checked={task.completed}
                        onChange={() => handleToggle(task.id, task.completed)}
                      />
                      <span className={task.completed ? styles.taskDone : ""}>{task.title}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PortfolioView() {
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", url: "", description: "", category: "", tags: "", featured: false });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const fetchItems = () => {
    setLoading(true);
    fetch("/api/portfolio/admin", { credentials: "include" })
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => { fetchItems(); }, []);

  const handleAdd = async () => {
    if (!form.title.trim()) { setFormError("Title is required."); return; }
    if (!form.url.trim()) { setFormError("URL is required."); return; }
    setSaving(true); setFormError("");
    try {
      const res = await fetch("/api/portfolio/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error();
      setForm({ title: "", url: "", description: "", category: "", tags: "", featured: false });
      setShowForm(false);
      fetchItems();
    } catch { setFormError("Failed to save. Try again."); }
    finally { setSaving(false); }
  };

  const handleToggle = async (id: string, field: "active" | "featured", val: boolean) => {
    await fetch(`/api/portfolio/admin/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ [field]: !val }),
    });
    fetchItems();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this project?")) return;
    await fetch(`/api/portfolio/admin/${id}`, { method: "DELETE", credentials: "include" });
    fetchItems();
  };

  return (
    <div className={styles.leadsView}>
      <header className={styles.topbar}>
        <h1>Portfolio</h1>
        <div className={styles.topbarActions}>
          <span className={styles.leadsTotal}>{items.length} projects</span>
          <button className={styles.btnPrimary} onClick={() => setShowForm(v => !v)}>
            {showForm ? "Cancel" : "+ Add Project"}
          </button>
        </div>
      </header>

      <div className={styles.leadsContent}>
        {showForm && (
          <div className={styles.portfolioForm}>
            <h3 className={styles.portfolioFormTitle}>Add New Project</h3>
            <div className={styles.portfolioFormGrid}>
              <input className={styles.funnelInputDark} placeholder="Project title *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              <input className={styles.funnelInputDark} placeholder="URL (https://...) *" value={form.url} onChange={e => setForm(f => ({ ...f, url: e.target.value }))} />
              <input className={styles.funnelInputDark} placeholder="Category (e.g. Web App, AI, Mobile)" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} />
              <input className={styles.funnelInputDark} placeholder="Tags (comma separated: React, GSAP, Stripe)" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))} />
              <textarea className={`${styles.funnelInputDark} ${styles.portfolioTextarea}`} placeholder="Short description (optional)" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={3} />
              <label className={styles.portfolioToggleRow}>
                <input type="checkbox" checked={form.featured} onChange={e => setForm(f => ({ ...f, featured: e.target.checked }))} />
                <span>Mark as Featured</span>
              </label>
            </div>
            {formError && <p className={styles.portfolioFormError}>{formError}</p>}
            <button className={styles.btnPrimary} onClick={handleAdd} disabled={saving}>
              {saving ? "Saving..." : "Save Project"}
            </button>
          </div>
        )}

        {loading ? (
          <div className={styles.emptyState}>Loading projects...</div>
        ) : items.length === 0 ? (
          <div className={styles.emptyState}>No projects yet. Add your first one above.</div>
        ) : (
          <div className={styles.portfolioList}>
            {items.map(item => (
              <div key={item.id} className={`${styles.portfolioItem} ${!item.active ? styles.portfolioItemInactive : ""}`}>
                <div className={styles.portfolioItemLeft}>
                  <div className={styles.portfolioItemHeader}>
                    <span className={styles.portfolioItemTitle}>{item.title}</span>
                    {item.featured && <span className={styles.portfolioFeaturedBadge}>★ Featured</span>}
                    {!item.active && <span className={styles.portfolioHiddenBadge}>Hidden</span>}
                  </div>
                  {item.category && <span className={styles.portfolioItemCat}>{item.category}</span>}
                  {item.description && <p className={styles.portfolioItemDesc}>{item.description}</p>}
                  {item.tags && <p className={styles.portfolioItemTags}>{item.tags}</p>}
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className={styles.portfolioItemUrl}>{item.url}</a>
                </div>
                <div className={styles.portfolioItemActions}>
                  <button className={styles.portfolioActionBtn} onClick={() => handleToggle(item.id, "featured", item.featured)}>
                    {item.featured ? "Unfeature" : "Feature"}
                  </button>
                  <button className={styles.portfolioActionBtn} onClick={() => handleToggle(item.id, "active", item.active)}>
                    {item.active ? "Hide" : "Show"}
                  </button>
                  <button className={`${styles.portfolioActionBtn} ${styles.portfolioActionDanger}`} onClick={() => handleDelete(item.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function LeadsView() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [expandedLead, setExpandedLead] = useState<string | null>(null);

  const fetchLeads = () => {
    setLoading(true);
    fetch("/api/admin/leads", { credentials: "include" })
      .then(r => r.json())
      .then(data => { setLeads(data.leads || []); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => { fetchLeads(); }, []);

  const handleStageChange = async (id: string, stage: string) => {
    await fetch(`/api/admin/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ stage }),
    });
    fetchLeads();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar este lead?")) return;
    await fetch(`/api/admin/leads/${id}`, { method: "DELETE", credentials: "include" });
    fetchLeads();
  };

  const filtered = leads.filter(l => {
    const matchStage = stageFilter === "ALL" || l.stage === stageFilter;
    const q = search.toLowerCase();
    const matchSearch = !q || l.name.toLowerCase().includes(q) || (l.email || "").toLowerCase().includes(q) || (l.service || "").toLowerCase().includes(q);
    return matchStage && matchSearch;
  });

  const counts = STAGES.reduce((acc, s) => ({ ...acc, [s]: leads.filter(l => l.stage === s).length }), {} as Record<string, number>);

  return (
    <div className={styles.leadsView}>
      <header className={styles.topbar}>
        <h1>Leads CRM</h1>
        <div className={styles.topbarActions}>
          <span className={styles.leadsTotal}>{leads.length} leads totales</span>
          <button className={styles.btnSecondary} onClick={fetchLeads}>↻ Refresh</button>
        </div>
      </header>

      <div className={styles.leadsContent}>
        <div className={styles.leadsStatRow}>
          {STAGES.map(s => (
            <div
              key={s}
              className={`${styles.leadsStat} ${stageFilter === s ? styles.leadsStatActive : ""}`}
              onClick={() => setStageFilter(stageFilter === s ? "ALL" : s)}
            >
              <div className={styles.leadsStatNum}>{counts[s] || 0}</div>
              <div className={styles.leadsStatLabel}>{STAGE_LABELS[s]}</div>
            </div>
          ))}
        </div>

        <div className={styles.leadsFilters}>
          <input
            className={styles.searchInput}
            placeholder="Buscar por nombre, correo o servicio..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select
            className={styles.stageFilterSelect}
            value={stageFilter}
            onChange={e => setStageFilter(e.target.value)}
          >
            <option value="ALL">Todas las etapas</option>
            {STAGES.map(s => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
          </select>
        </div>

        {loading ? (
          <div className={styles.emptyState}>Cargando leads...</div>
        ) : filtered.length === 0 ? (
          <div className={styles.emptyState}>No hay leads que coincidan.</div>
        ) : (
          <div className={styles.leadsTable}>
            <table>
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Contacto</th>
                  <th>Servicio</th>
                  <th>Presupuesto</th>
                  <th>Tiempo</th>
                  <th>Etapa</th>
                  <th>Fecha</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(lead => (
                  <>
                    <tr
                      key={lead.id}
                      className={`${styles.leadRow} ${expandedLead === lead.id ? styles.leadRowExpanded : ""}`}
                      onClick={() => setExpandedLead(expandedLead === lead.id ? null : lead.id)}
                    >
                      <td>
                        <div className={styles.leadName}>{lead.name}</div>
                        {lead.source === "ADVERTISING" && (
                          <span className={styles.leadSourceBadge}>Web</span>
                        )}
                      </td>
                      <td>
                        <div className={styles.leadContact}>{lead.email || "—"}</div>
                        <div className={styles.leadContactSub}>{lead.phone || "—"}</div>
                      </td>
                      <td>
                        <span className={styles.leadService}>{lead.service || "—"}</span>
                      </td>
                      <td className={styles.leadMuted}>{lead.budget || "—"}</td>
                      <td className={styles.leadMuted}>
                        {lead.timeframe ? (TIMEFRAME_LABELS[lead.timeframe] || lead.timeframe) : "—"}
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <select
                          className={`${styles.stageSelect} ${styles[`stage${lead.stage}`]}`}
                          value={lead.stage}
                          onChange={e => handleStageChange(lead.id, e.target.value)}
                        >
                          {STAGES.map(s => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
                        </select>
                      </td>
                      <td className={styles.leadMuted}>
                        {new Date(lead.createdAt).toLocaleDateString("es", { day: "2-digit", month: "short" })}
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <button className={styles.leadDeleteBtn} onClick={() => handleDelete(lead.id)}>✕</button>
                      </td>
                    </tr>
                    {expandedLead === lead.id && (
                      <tr key={`${lead.id}-exp`} className={styles.leadExpandRow}>
                        <td colSpan={8}>
                          <div className={styles.leadExpandBody}>
                            <strong>Situación / Necesidad:</strong>
                            <p>{lead.notes || "Sin descripción."}</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();
  const [data, setData] = useState<AdminData | null>(null);
  const [view, setView] = useState<"dashboard" | "pipeline" | "leads" | "portfolio">("dashboard");

  const fetchData = () => {
    fetch("/api/admin/users", { credentials: "include" })
      .then(r => r.json())
      .then(setData)
      .catch(() => setData({ users: [] }));
  };

  useEffect(() => {
    if (!loading && !user) setLocation("/login");
  }, [user, loading]);

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  if (loading || !user) return null;

  const users = data?.users || [];
  const totalClients = users.length;
  const totalProjects = users.reduce((acc, u) => acc + u.projects.length, 0);
  const totalIdeas = users.reduce((acc, u) => acc + u.chats.length, 0);

  return (
    <div className={styles.adminLayout}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.logoBadge}>SC</div>
          <span>Command Center</span>
        </div>
        <nav className={styles.nav}>
          <a
            href="#"
            onClick={e => { e.preventDefault(); setView("dashboard"); }}
            className={`${styles.navItem} ${view === "dashboard" ? styles.active : ""}`}
          >
            📊 Dashboard
          </a>
          <a
            href="#"
            onClick={e => { e.preventDefault(); setView("leads"); }}
            className={`${styles.navItem} ${view === "leads" ? styles.active : ""}`}
          >
            🎯 Leads CRM
          </a>
          <a
            href="#"
            onClick={e => { e.preventDefault(); setView("portfolio"); }}
            className={`${styles.navItem} ${view === "portfolio" ? styles.active : ""}`}
          >
            🗂️ Portfolio
          </a>
          <a
            href="#"
            onClick={e => { e.preventDefault(); setView("pipeline"); }}
            className={`${styles.navItem} ${view === "pipeline" ? styles.active : ""}`}
          >
            👥 Clients
          </a>
          <a href="#" className={styles.navItem}>⚙️ Settings</a>
        </nav>
        <div className={styles.adminProfile}>
          <div className={styles.avatar}>A</div>
          <div className={styles.adminInfo}>
            <span className={styles.adminName}>Admin</span>
            <span className={styles.adminRole}>Superuser</span>
          </div>
        </div>
      </aside>

      <main className={styles.mainContent}>
        {view === "leads" ? (
          <LeadsView />
        ) : view === "portfolio" ? (
          <PortfolioView />
        ) : view === "pipeline" ? (
          <AdminPipeline />
        ) : (
          <>
            <header className={styles.topbar}>
              <h1>Dashboard Overview</h1>
              <div className={styles.topbarActions}>
                <button className={styles.btnSecondary}>Export Report</button>
                <button className={styles.btnPrimary} onClick={() => setView("leads")}>+ New Lead</button>
              </div>
            </header>

            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <h3>Total Clients</h3>
                <div className={styles.statValue}>{totalClients}</div>
              </div>
              <div className={styles.statCard}>
                <h3>Active Projects</h3>
                <div className={styles.statValue}>{totalProjects}</div>
              </div>
              <div className={styles.statCard}>
                <h3>Ideas Generated</h3>
                <div className={styles.statValue}>{totalIdeas}</div>
              </div>
            </div>

            <section className={styles.clientsSection}>
              <div className={styles.sectionHeader}>
                <h2>Client Roster</h2>
                <input type="text" placeholder="Search clients..." className={styles.searchInput} />
              </div>
              <div className={styles.usersGrid}>
                {users.length === 0 ? (
                  <div className={styles.emptyState}>No clients registered yet.</div>
                ) : (
                  users.map(u => <AdminUserCard key={u.id} user={u} onRefresh={fetchData} />)
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
