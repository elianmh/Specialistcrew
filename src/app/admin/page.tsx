import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "../api/auth/[...nextauth]/route";
import { redirect } from "next/navigation";
import styles from "./admin.module.css";
import AdminUserCard from "./AdminUserCard";
import { prisma } from "@/lib/prisma";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Admin Command Center | Specialist Crew",
    description: "System administration and client management.",
  };
}

export default async function AdminDashboard() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const users = await prisma.user.findMany({
    include: {
      chats: true,
      projects: {
        include: { tasks: true }
      }
    },
    orderBy: { id: "desc" },
  });

  const totalClients = users.length;
  const totalProjects = users.reduce((acc, user) => acc + user.projects.length, 0);
  const totalIdeas = users.reduce((acc, user) => acc + user.chats.length, 0);

  return (
    <div className={styles.adminLayout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <div className={styles.logoBadge}>SC</div>
          <span>Command Center</span>
        </div>
        <nav className={styles.nav}>
          <Link href="/admin" className={`${styles.navItem} ${styles.active}`}>Dashboard</Link>
          <Link href="#" className={styles.navItem}>Clients</Link>
          <Link href="#" className={styles.navItem}>Projects</Link>
          <Link href="#" className={styles.navItem}>Settings</Link>
        </nav>
        <div className={styles.adminProfile}>
          <div className={styles.avatar}>A</div>
          <div className={styles.adminInfo}>
            <span className={styles.adminName}>Admin</span>
            <span className={styles.adminRole}>Superuser</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={styles.mainContent}>
        <header className={styles.topbar}>
          <h1>Dashboard Overview</h1>
          <div className={styles.topbarActions}>
            <button className={styles.btnSecondary}>Export Report</button>
            <button className={styles.btnPrimary}>+ New Client</button>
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
              users.map((user) => (
                <AdminUserCard key={user.id} user={user} />
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
