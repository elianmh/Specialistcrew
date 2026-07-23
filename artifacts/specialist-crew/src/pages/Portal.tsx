import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "../context/AuthContext";
import styles from "../styles/portal.module.css";

type Task = { id: string; title: string; completed: boolean };
type Project = { id: string; title: string; tasks: Task[] };
type Chat = { id: string; title: string; createdAt: string };

type PortalData = {
  projects: Project[];
  chats: Chat[];
};

type Tab = "overview" | "projects" | "ideas";

export default function ClientPortal() {
  const { user, loading, signOut } = useAuth();
  const [, setLocation] = useLocation();
  const [data, setData] = useState<PortalData | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  useEffect(() => {
    if (!loading && !user) setLocation("/login");
  }, [user, loading]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/portal/data", { credentials: "include" })
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ projects: [], chats: [] }));
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    setLocation("/login");
  };

  if (loading || !user) return null;

  const mainProject = data?.projects?.[0];
  const totalTasks = mainProject?.tasks?.length || 0;
  const completedTasks = mainProject?.tasks?.filter((t) => t.completed).length || 0;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const tabLabels: Record<Tab, string> = {
    overview: "Overview",
    projects: "Projects",
    ideas: "Idea History",
  };

  return (
    <div className={styles.notionLayout}>
      <aside className={styles.sidebar}>
        <div className={styles.workspaceSwitcher}>
          <div className={styles.avatar}>{user.name?.charAt(0).toUpperCase()}</div>
          <div className={styles.workspaceInfo}>
            <span className={styles.workspaceName}>{user.name}'s Space</span>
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
        </nav>

        <div className={styles.sidebarFooter}>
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
              <h1 className={styles.docTitle}>
                <span className={styles.pageIcon}>🚀</span>
                Dashboard Overview
              </h1>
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
                    <span className={styles.statNum}>{data?.chats?.length ?? 0}</span>
                    <span className={styles.statLabel}>Saved Ideas</span>
                  </div>
                </div>

                <h2 className={styles.blockTitle}>Active Project</h2>
                {!mainProject ? (
                  <div className={styles.callout}>
                    <span className={styles.calloutIcon}>💡</span>
                    <p>No active projects yet. Your unfair digital advantage is being mapped out.</p>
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
              </div>
            </>
          )}

          {/* PROJECTS TAB */}
          {activeTab === "projects" && (
            <>
              <h1 className={styles.docTitle}>
                <span className={styles.pageIcon}>📋</span>
                Projects
              </h1>
              <div className={styles.docBody}>
                {!data?.projects?.length ? (
                  <div className={styles.callout}>
                    <span className={styles.calloutIcon}>🛠️</span>
                    <p>No projects assigned yet. Your Specialist Crew team will add your project here shortly.</p>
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
              <h1 className={styles.docTitle}>
                <span className={styles.pageIcon}>💡</span>
                Idea History
              </h1>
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

        </div>
      </main>
    </div>
  );
}
