const fs = require('fs');
const content = fs.readFileSync('artifacts/specialist-crew/src/pages/Admin.tsx', 'utf8');

const replacement = `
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

  return (
    <div className={styles.adminLayout}>
      {/* ── Sidebar ── */}
      <aside className={\`\${styles.sidebar} \${sidebarCollapsed ? styles.sidebarCollapsed : ""}\`}>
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
                className={\`\${styles.primaryNavItem} \${isActive ? styles.active : ""}\`}
                onClick={() => handleSectionClick(sec)}
                title={sec}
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
        <div className={styles.sidebarSecondary}>
          <div className={styles.secondaryHeader}>{activeSection}</div>
          <div className={styles.secondaryNav}>
            {allowedNav.filter(n => n.section === activeSection).map(n => (
              <button
                key={n.view}
                className={\`\${styles.navItem} \${view === n.view ? styles.active : ""}\`}
                onClick={() => guardedNavigate(n.view)}
                title={n.label}
              >
                {(() => {
                  const Icon = NAV_ICONS[n.view];
                  return <Icon className={styles.navIco} size={15} strokeWidth={1.8} />;
                })()}
                <span className={styles.navLabel}>{n.label}</span>
              </button>
            ))}
          </div>

          <div className={styles.secondaryFooter}>
            <div className={styles.sidebarUser}>{user.fullName || user.firstName || user.emailAddresses[0]?.emailAddress}</div>
            <div className={styles.sidebarRole}>Administrator</div>
            <button className={styles.btnLogout} onClick={handleSignOut}>
              <LogOut size={15} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main ── */}`;

const startIndex = content.indexOf('  const allowedNav = NAV.filter(n => isAllowed(n.view));');
const endIndex = content.indexOf('      {/* ── Main ── */}');

if (startIndex === -1 || endIndex === -1) {
    throw new Error("Could not find replacement points");
}

const newContent = content.substring(0, startIndex) + replacement + content.substring(endIndex + 24);
fs.writeFileSync('artifacts/specialist-crew/src/pages/Admin.tsx', newContent);
