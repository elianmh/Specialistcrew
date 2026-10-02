import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useUser, useClerk } from "@clerk/react";
import styles from "../styles/portal.module.css";
import CompanyProfileView from "../components/onboarding/CompanyProfileView";

type Task = { id: string; title: string; completed: boolean };
type Project = { id: string; title: string; tasks: Task[] };
type Chat = { id: string; title: string; createdAt: string };
type ProjectRequest = {
  id: string;
  title: string;
  type: string;
  description: string;
  budget: string;
  timeline: string;
  status: string;
  createdAt: string;
};

type PortalData = {
  projects: Project[];
  chats: Chat[];
  requests: ProjectRequest[];
};

type Tab = "overview" | "projects" | "ideas" | "request" | "company";

const PROJECT_TYPES = [
  { value: "webapp", label: "Web Application" },
  { value: "mobile", label: "Mobile App" },
  { value: "ai", label: "AI / Automation" },
  { value: "ecommerce", label: "E-commerce" },
  { value: "design", label: "UI/UX Design" },
  { value: "other", label: "Other" },
  { value: "social_media", label: "Redes sociales" },
  { value: "video", label: "Video" },
  { value: "advertising", label: "Publicidad" },
  { value: "website", label: "Sitio web" },
  { value: "whatsapp_ai", label: "WhatsApp con IA" },
  { value: "email_automation", label: "Automatizacion de email" },
  { value: "social_automation", label: "Automatizacion de redes" },
  { value: "blog", label: "Blog" },
  { value: "seo", label: "SEO" },
  { value: "crm", label: "CRM" },
];

const BUDGETS = [
  { value: "under_5k", label: "Under $5,000" },
  { value: "5k_15k", label: "$5,000 – $15,000" },
  { value: "15k_50k", label: "$15,000 – $50,000" },
  { value: "50k_plus", label: "$50,000+" },
  { value: "discuss", label: "Let's discuss" },
];

const TIMELINES = [
  { value: "asap", label: "ASAP" },
  { value: "1_month", label: "Within 1 month" },
  { value: "1_3_months", label: "1 – 3 months" },
  { value: "3_6_months", label: "3 – 6 months" },
  { value: "flexible", label: "Flexible" },
];

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending Review",
  REVIEWED: "Under Review",
  APPROVED: "Approved",
  REJECTED: "Not Proceeding",
};

const STATUS_COLORS: Record<string, string> = {
  PENDING: "#f59e0b",
  REVIEWED: "#3b82f6",
  APPROVED: "#22c55e",
  REJECTED: "#ef4444",
};

export default function ClientPortal() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [, setLocation] = useLocation();
  const [data, setData] = useState<PortalData | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [isAdmin, setIsAdmin] = useState(false);

  // Request form state
  const [form, setForm] = useState({
    title: "",
    type: "webapp",
    description: "",
    budget: "discuss",
    timeline: "flexible",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isLoaded && !user) setLocation("/sign-in");
  }, [user, isLoaded]);

  const fetchData = () => {
    if (!user) return;
    fetch("/api/portal/data", { credentials: "include" })
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ projects: [], chats: [], requests: [] }));
  };

  useEffect(() => {
    fetchData();
    if (user) {
      fetch("/api/admin/me", { credentials: "include" })
        .then(r => r.json())
        .then(d => { if (d.user?.role === "ADMIN") setIsAdmin(true); })
        .catch(() => {});
    }
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    setLocation("/sign-in");
  };

  const handleFormChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setSubmitError("");
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    try {
      const res = await fetch("/api/portal/request-project", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setSubmitError(json.error || "Something went wrong. Try again.");
      } else {
        setSubmitted(true);
        setForm({ title: "", type: "webapp", description: "", budget: "discuss", timeline: "flexible" });
        fetchData();
      }
    } catch {
      setSubmitError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!isLoaded || !user) return null;
  const displayName = user.fullName || user.firstName || user.emailAddresses[0]?.emailAddress || "";

  const mainProject = data?.projects?.[0];
  const totalTasks = mainProject?.tasks?.length || 0;
  const completedTasks = mainProject?.tasks?.filter((t) => t.completed).length || 0;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const tabLabels: Record<Tab, string> = {
    overview: "Overview",
    projects: "Projects",
    ideas: "Idea History",
    request: "Request a Project",
    company: "Mi empresa",
  };

  const requestService = (type: string, title: string) => {
    setForm((p) => ({ ...p, type, title, description: "" }));
    setSubmitted(false);
    setActiveTab("request");
  };

  return (
    <div className={styles.notionLayout}>
      <aside className={styles.sidebar}>
        <div className={styles.workspaceSwitcher}>
          <div className={styles.avatar}>{displayName.charAt(0).toUpperCase()}</div>
          <div className={styles.workspaceInfo}>
            <span className={styles.workspaceName}>{displayName}'s Space</span>
            <span className={styles.workspacePlan}>Premium Client</span>
          </div>
        </div>

        <nav className={styles.navMenu}>
          <div className={styles.navGroup}>
            <p className={styles.navGroupTitle}>Workspace</p>
            <button
              onClick={() => setActiveTab("overview")}
              className={`${styles.navItem} ${activeTab === "overview" ? styles.active : ""}`}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
              Overview
            </button>
            <button
              onClick={() => setActiveTab("projects")}
              className={`${styles.navItem} ${activeTab === "projects" ? styles.active : ""}`}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
              Projects
            </button>
            <button
              onClick={() => setActiveTab("ideas")}
              className={`${styles.navItem} ${activeTab === "ideas" ? styles.active : ""}`}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              Idea History
            </button>
          </div>
          <div className={styles.navGroup}>
            <p className={styles.navGroupTitle}>Actions</p>
            <button
              onClick={() => setActiveTab("company")}
              data-testid="tab-company"
              className={`${styles.navItem} ${activeTab === "company" ? styles.active : ""}`}
            >
              Mi empresa
            </button>
            <button
              onClick={() => { setActiveTab("request"); setSubmitted(false); }}
              className={`${styles.navItem} ${styles.navItemAccent} ${activeTab === "request" ? styles.active : ""}`}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              Request a Project
            </button>
          </div>
        </nav>

        <div className={styles.sidebarFooter}>
          {isAdmin && (
            <a
              href="/admin"
              style={{
                display: "flex", alignItems: "center", gap: 7, padding: "7px 10px",
                marginBottom: 6, borderRadius: 6, background: "#f59e0b22",
                color: "#f59e0b", fontSize: "0.8rem", fontWeight: 600,
                textDecoration: "none", border: "1px solid #f59e0b44",
              }}
            >
              <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
              Panel de administración
            </a>
          )}
          <button className={styles.signOutSidebar} onClick={handleSignOut}>
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
            Sign out
          </button>
        </div>
      </aside>

      <main className={styles.mainDoc}>
        <header className={styles.docHeader}>
          <div className={styles.breadcrumbs}>
            <span>Workspace</span> / <span>{tabLabels[activeTab]}</span>
          </div>
          <button className={styles.signOutBtn} onClick={handleSignOut}>Sign out</button>
        </header>

        <div className={styles.docContent}>

          {/* OVERVIEW TAB */}
          {activeTab === "overview" && (
            <>
              <h1 className={styles.docTitle}>Dashboard Overview</h1>
              <div className={styles.docBody}>
                <div className={styles.statsRow}>
                  <div className={styles.statCard}>
                    <span className={styles.statNum}>{data?.projects?.length ?? 0}</span>
                    <span className={styles.statLabel}>Active Projects</span>
                  </div>
                  <div className={styles.statCard}>
                    <span className={styles.statNum}>{progressPercent}%</span>
                    <span className={styles.statLabel}>Completion</span>
                  </div>
                  <div className={styles.statCard}>
                    <span className={styles.statNum}>{data?.requests?.length ?? 0}</span>
                    <span className={styles.statLabel}>Requests Sent</span>
                  </div>
                </div>

                <h2 className={styles.blockTitle}>Active Project</h2>
                {!mainProject ? (
                  <div className={styles.callout}>
                    <p>No active projects yet. <button className={styles.inlineLink} onClick={() => setActiveTab("request")}>Request your first project →</button></p>
                  </div>
                ) : (
                  <div className={styles.projectBlock}>
                    <h3>{mainProject.title || "Main Project"}</h3>
                    <div className={styles.progressSection}>
                      <div className={styles.progressHeader}>
                        <span>Completion</span>
                        <span>{progressPercent}%</span>
                      </div>
                      <div className={styles.progressBar}>
                        <div className={styles.progressFill} style={{ width: `${progressPercent}%` }}></div>
                      </div>
                    </div>
                    <div className={styles.todoList}>
                      {mainProject.tasks.slice(0, 5).map((task) => (
                        <div key={task.id} className={styles.todoItem}>
                          <input type="checkbox" className={styles.checkbox} checked={task.completed} readOnly />
                          <span className={task.completed ? styles.completedText : ""}>{task.title}</span>
                        </div>
                      ))}
                      {mainProject.tasks.length > 5 && (
                        <button className={styles.viewAllBtn} onClick={() => setActiveTab("projects")}>
                          View all {mainProject.tasks.length} tasks →
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {!!data?.requests?.length && (
                  <>
                    <h2 className={styles.blockTitle}>Recent Requests</h2>
                    <div className={styles.requestList}>
                      {data.requests.slice(0, 3).map((r) => (
                        <div key={r.id} className={styles.requestRow}>
                          <div className={styles.requestInfo}>
                            <span className={styles.requestTitle}>{r.title}</span>
                            <span className={styles.requestType}>{PROJECT_TYPES.find(t => t.value === r.type)?.label ?? r.type}</span>
                          </div>
                          <span
                            className={styles.requestBadge}
                            style={{ background: STATUS_COLORS[r.status] + "20", color: STATUS_COLORS[r.status] }}
                          >
                            {STATUS_LABELS[r.status] ?? r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {activeTab === "company" && (
            <>
              <h1 className={styles.docTitle}>Mi empresa</h1>
              <div className={styles.docBody}>
                <CompanyProfileView onRequest={requestService} />
              </div>
            </>
          )}

          {/* PROJECTS TAB */}
          {activeTab === "projects" && (
            <>
              <h1 className={styles.docTitle}>Projects</h1>
              <div className={styles.docBody}>
                {!data?.projects?.length ? (
                  <div className={styles.callout}>
                    <p>No projects assigned yet. <button className={styles.inlineLink} onClick={() => setActiveTab("request")}>Submit a project request →</button></p>
                  </div>
                ) : (
                  data.projects.map((project) => {
                    const total = project.tasks.length;
                    const done = project.tasks.filter((t) => t.completed).length;
                    const pct = total === 0 ? 0 : Math.round((done / total) * 100);
                    return (
                      <div key={project.id} className={styles.projectBlock}>
                        <h3>{project.title}</h3>
                        <div className={styles.progressSection}>
                          <div className={styles.progressHeader}>
                            <span>{done}/{total} tasks</span>
                            <span>{pct}%</span>
                          </div>
                          <div className={styles.progressBar}>
                            <div className={styles.progressFill} style={{ width: `${pct}%` }}></div>
                          </div>
                        </div>
                        <div className={styles.todoList}>
                          {project.tasks.map((task) => (
                            <div key={task.id} className={styles.todoItem}>
                              <input type="checkbox" className={styles.checkbox} checked={task.completed} readOnly />
                              <span className={task.completed ? styles.completedText : ""}>{task.title}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {/* IDEAS TAB */}
          {activeTab === "ideas" && (
            <>
              <h1 className={styles.docTitle}>Idea History</h1>
              <div className={styles.docBody}>
                {!data?.chats?.length ? (
                  <p className={styles.emptyText}>You haven't saved any ideas yet. Use the chatbot on the home page to brainstorm.</p>
                ) : (
                  <div className={styles.tableBlock}>
                    <div className={styles.tableHeader}>
                      <div>Title</div>
                      <div>Date Created</div>
                    </div>
                    {data.chats.map((chat) => (
                      <div key={chat.id} className={styles.tableRow}>
                        <div className={styles.rowTitle}>
                          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                          {chat.title}
                        </div>
                        <div className={styles.rowDate}>{new Date(chat.createdAt).toLocaleDateString()}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* REQUEST A PROJECT TAB */}
          {activeTab === "request" && (
            <>
              <h1 className={styles.docTitle}>Request a Project</h1>
              <div className={styles.docBody}>

                {submitted ? (
                  <div className={styles.successCard}>
                    <div className={styles.successIcon}>
                      <svg viewBox="0 0 24 24" width="32" height="32" stroke="currentColor" strokeWidth="2" fill="none"><polyline points="20 6 9 17 4 12"></polyline></svg>
                    </div>
                    <h2>Request Submitted!</h2>
                    <p>Your project request has been sent to the Specialist Crew team. We'll review it and reach out within 24–48 hours.</p>
                    <div className={styles.successActions}>
                      <button className={styles.primaryBtn} onClick={() => setSubmitted(false)}>Submit Another</button>
                      <button className={styles.ghostBtn} onClick={() => setActiveTab("overview")}>Back to Overview</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className={styles.formIntro}>
                      Tell us about your idea and we'll put together a custom proposal. All fields marked with * are required.
                    </p>

                    <form className={styles.requestForm} onSubmit={handleSubmitRequest}>
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Project Name *</label>
                        <input
                          className={styles.fieldInput}
                          type="text"
                          name="title"
                          value={form.title}
                          onChange={handleFormChange}
                          placeholder="e.g. Customer Portal Redesign"
                          required
                        />
                      </div>

                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Project Type *</label>
                        <select
                          className={styles.fieldSelect}
                          name="type"
                          value={form.type}
                          onChange={handleFormChange}
                        >
                          {PROJECT_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>{t.label}</option>
                          ))}
                        </select>
                      </div>

                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Description *</label>
                        <textarea
                          className={styles.fieldTextarea}
                          name="description"
                          value={form.description}
                          onChange={handleFormChange}
                          placeholder="Describe what you want to build, who it's for, and any specific requirements or features you have in mind..."
                          rows={6}
                          required
                        />
                      </div>

                      <div className={styles.fieldRow}>
                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel}>Budget Range</label>
                          <select
                            className={styles.fieldSelect}
                            name="budget"
                            value={form.budget}
                            onChange={handleFormChange}
                          >
                            {BUDGETS.map((b) => (
                              <option key={b.value} value={b.value}>{b.label}</option>
                            ))}
                          </select>
                        </div>

                        <div className={styles.fieldGroup}>
                          <label className={styles.fieldLabel}>Timeline</label>
                          <select
                            className={styles.fieldSelect}
                            name="timeline"
                            value={form.timeline}
                            onChange={handleFormChange}
                          >
                            {TIMELINES.map((t) => (
                              <option key={t.value} value={t.value}>{t.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {submitError && (
                        <div className={styles.errorMsg}>{submitError}</div>
                      )}

                      <button
                        type="submit"
                        className={styles.primaryBtn}
                        disabled={submitting}
                      >
                        {submitting ? "Submitting…" : "Send Request"}
                      </button>
                    </form>

                    {!!data?.requests?.length && (
                      <>
                        <h2 className={styles.blockTitle} style={{ marginTop: "2rem" }}>Your Previous Requests</h2>
                        <div className={styles.requestList}>
                          {data.requests.map((r) => (
                            <div key={r.id} className={styles.requestRow}>
                              <div className={styles.requestInfo}>
                                <span className={styles.requestTitle}>{r.title}</span>
                                <span className={styles.requestType}>
                                  {PROJECT_TYPES.find(t => t.value === r.type)?.label ?? r.type}
                                  {r.budget ? ` · ${BUDGETS.find(b => b.value === r.budget)?.label ?? r.budget}` : ""}
                                </span>
                              </div>
                              <span
                                className={styles.requestBadge}
                                style={{ background: STATUS_COLORS[r.status] + "20", color: STATUS_COLORS[r.status] }}
                              >
                                {STATUS_LABELS[r.status] ?? r.status}
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </>
          )}

        </div>
      </main>
    </div>
  );
}
