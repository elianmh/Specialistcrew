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

type AdminData = {
  users: UserRecord[];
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
        <div className={styles.badge}>
          <span>💡 Ideas:</span> <strong>{user.chats.length}</strong>
        </div>
        <div className={styles.badge}>
          <span>📁 Projects:</span> <strong>{user.projects.length}</strong>
        </div>
      </div>

      <div className={styles.projectsSection}>
        {user.projects.length === 0 ? (
          <button
            className={styles.createProjectBtn}
            onClick={handleCreateProject}
            disabled={loading}
          >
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

export default function AdminDashboard() {
  const { user, loading } = useAuth();
  const [, setLocation] = useLocation();
  const [data, setData] = useState<AdminData | null>(null);
  const [view, setView] = useState<"dashboard" | "pipeline">("dashboard");

  const fetchData = () => {
    fetch("/api/admin/users", { credentials: "include" })
      .then((r) => r.json())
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
            onClick={(e) => { e.preventDefault(); setView("dashboard"); }}
            className={`${styles.navItem} ${view === "dashboard" ? styles.active : ""}`}
          >
            Dashboard
          </a>
          <a
            href="#"
            onClick={(e) => { e.preventDefault(); setView("pipeline"); }}
            className={`${styles.navItem} ${view === "pipeline" ? styles.active : ""}`}
          >
            Clients
          </a>
          <a href="#" className={styles.navItem}>Projects</a>
          <a href="#" className={styles.navItem}>Settings</a>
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
        {view === "pipeline" ? (
          <AdminPipeline />
        ) : (
          <>
            <header className={styles.topbar}>
              <h1>Dashboard Overview</h1>
              <div className={styles.topbarActions}>
                <button className={styles.btnSecondary}>Export Report</button>
                <button className={styles.btnPrimary} onClick={() => setView("pipeline")}>+ New Client</button>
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
                  users.map((u) => (
                    <AdminUserCard key={u.id} user={u} onRefresh={fetchData} />
                  ))
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
