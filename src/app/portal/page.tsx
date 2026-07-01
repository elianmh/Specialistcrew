import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "../api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import styles from "./portal.module.css";
import { prisma } from "@/lib/prisma";

export async function generateMetadata(): Promise<Metadata> {
  const session = await getServerSession(authOptions);
  return {
    title: session?.user?.name ? `${session.user.name}'s Workspace | Specialist Crew` : "Client Portal | Specialist Crew",
    description: "Manage your projects, ideas, and digital advantages in one place.",
  };
}

export default async function ClientPortal() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { 
      chats: true,
      projects: {
        include: { tasks: true }
      }
    },
  });

  const mainProject = user?.projects?.[0];
  const totalTasks = mainProject?.tasks?.length || 0;
  const completedTasks = mainProject?.tasks?.filter(t => t.completed).length || 0;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  return (
    <div className={styles.notionLayout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.workspaceSwitcher}>
          <div className={styles.avatar}>{session.user.name?.charAt(0).toUpperCase()}</div>
          <div className={styles.workspaceInfo}>
            <span className={styles.workspaceName}>{session.user.name}'s Space</span>
            <span className={styles.workspacePlan}>Premium Client</span>
          </div>
        </div>

        <nav className={styles.navMenu}>
          <div className={styles.navGroup}>
            <p className={styles.navGroupTitle}>Workspace</p>
            <a href="#" className={`${styles.navItem} ${styles.active}`}>
              <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>
              Overview
            </a>
            <a href="#" className={styles.navItem}>
              <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
              Projects
            </a>
            <a href="#" className={styles.navItem}>
              <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              Idea History
            </a>
          </div>
        </nav>
      </aside>

      {/* Main Document Area */}
      <main className={styles.mainDoc}>
        <header className={styles.docHeader}>
          <div className={styles.breadcrumbs}>
            <span>Workspace</span> / <span>Overview</span>
          </div>
        </header>

        <div className={styles.docContent}>
          <h1 className={styles.docTitle}>
            <span className={styles.pageIcon}>🚀</span>
            Dashboard Overview
          </h1>
          
          <div className={styles.docBody}>
            <h2 className={styles.blockTitle}>Active Project</h2>
            {!mainProject ? (
              <div className={styles.callout}>
                <span className={styles.calloutIcon}>💡</span>
                <p>No active projects yet. Your unfair digital advantage is being mapped out.</p>
              </div>
            ) : (
              <div className={styles.projectBlock}>
                <h3>{mainProject.name || "Main Project"}</h3>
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
                  {mainProject.tasks.map((task) => (
                    <div key={task.id} className={styles.todoItem}>
                      <input type="checkbox" className={styles.checkbox} checked={task.completed} readOnly />
                      <span className={task.completed ? styles.completedText : ''}>{task.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <h2 className={styles.blockTitle}>Saved Ideas</h2>
            {user?.chats.length === 0 ? (
              <p className={styles.emptyText}>You haven't brainstormed any ideas yet.</p>
            ) : (
              <div className={styles.tableBlock}>
                <div className={styles.tableHeader}>
                  <div className={styles.colTitle}>Title</div>
                  <div className={styles.colDate}>Date Created</div>
                </div>
                {user?.chats.map(chat => (
                  <div key={chat.id} className={styles.tableRow}>
                    <div className={styles.rowTitle}>
                      <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                      {chat.title}
                    </div>
                    <div className={styles.rowDate}>{new Date(chat.createdAt).toLocaleDateString()}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
