cat << 'CSS_EOF' > /tmp/admin.module.new.css
.adminLayout {
  display: flex;
  height: 100vh;
  background: #fff;
  color: #111827;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, sans-serif;
  overflow: hidden;
}

/* ── Sidebar Dual Pane ── */
.sidebar {
  display: flex;
  flex-direction: row;
  height: 100vh;
  flex-shrink: 0;
  z-index: 50;
  background: #0d0d0d;
}

.sidebarPrimary {
  width: 56px;
  background: #0d0d0d;
  border-right: 1px solid rgba(255,255,255,0.08);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 16px 0;
  flex-shrink: 0;
}

.sidebarSecondary {
  width: 170px;
  background: #141414;
  border-right: 1px solid rgba(255,255,255,0.08);
  display: flex;
  flex-direction: column;
  transition: width 0.22s ease, opacity 0.22s ease;
  overflow: hidden;
  flex-shrink: 0;
}

.sidebarCollapsed .sidebarSecondary {
  width: 0;
  opacity: 0;
  border-right: none;
}

.sidebarLogo {
  width: 32px;
  height: 32px;
  margin-bottom: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.primaryNavItem {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  color: #9ca3af;
  margin-bottom: 8px;
  cursor: pointer;
  background: transparent;
  border: none;
  transition: all 0.15s;
}

.primaryNavItem:hover {
  color: #fff;
  background: rgba(255,255,255,0.1);
}

.primaryNavItem.active {
  color: #fff;
  background: rgba(248, 65, 37, 0.15);
  position: relative;
}

.primaryNavItem.active::before {
  content: "";
  position: absolute;
  left: -8px;
  top: 50%;
  transform: translateY(-50%);
  height: 20px;
  width: 3px;
  background: var(--orange, #f84125);
  border-radius: 0 4px 4px 0;
}

.primaryBottom {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.sidebarToggle {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  color: #9ca3af;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  cursor: pointer;
  transition: all 0.15s;
}

.sidebarToggle:hover {
  color: #fff;
  background: rgba(255,255,255,0.1);
}

.secondaryHeader {
  padding: 20px 16px 12px;
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: rgba(255,255,255,0.4);
  font-weight: 700;
  flex-shrink: 0;
}

.secondaryNav {
  flex: 1;
  overflow-y: auto;
  padding: 0 8px;
}

.navItem {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  cursor: pointer;
  font-size: 0.82rem;
  font-weight: 500;
  color: #9ca3af;
  transition: all 0.15s;
  border: none;
  background: none;
  width: 100%;
  text-align: left;
  border-radius: 6px;
  margin-bottom: 4px;
}

.navItem:hover {
  color: #fff;
  background: rgba(255,255,255,0.05);
}

.navItem.active {
  color: #fff;
  background: rgba(248, 65, 37, 0.15);
}

.navIco {
  flex-shrink: 0;
}

.navLabel {
  white-space: nowrap;
}

/* User footer in secondary sidebar */
.secondaryFooter {
  padding: 16px;
  border-top: 1px solid rgba(255,255,255,0.08);
  flex-shrink: 0;
}

.sidebarUser {
  color: #fff;
  font-weight: 600;
  font-size: 0.84rem;
  margin-bottom: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebarRole {
  color: rgba(255,255,255,0.3);
  font-size: 0.62rem;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  margin-bottom: 12px;
}

.btnLogout {
  width: 100%;
  padding: 7px;
  background: none;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 6px;
  color: #9ca3af;
  font-family: inherit;
  font-size: 0.78rem;
  cursor: pointer;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
}

.btnLogout:hover {
  border-color: var(--orange, #f84125);
  color: var(--orange, #f84125);
}

CSS_EOF
