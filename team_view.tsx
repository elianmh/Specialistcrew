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
    try {
      const isNew = !modalUser?.id;
      const url = isNew ? "/api/admin/team-users" : `/api/admin/team-users/${modalUser.id}`;
      const method = isNew ? "POST" : "PATCH";
      
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      
      if (!res.ok) throw new Error(await res.text());
      
      toast(isNew ? "User created successfully" : "User updated successfully");
      setModalUser(null);
      fetchUsers();
    } catch (e: any) {
      alert("Error: " + e.message);
    }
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
  const [password, setPassword] = useState("");
  const [active, setActive] = useState(user.active !== false);
  const [permissions, setPermissions] = useState<string[]>(user.permissions || []);
  const [saving, setSaving] = useState(false);

  const handleToggle = (id: string) => {
    setPermissions(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  };

  const handleSave = async () => {
    if (!name.trim()) return alert("Name is required");
    if (isNew && !email.trim()) return alert("Email is required");
    if (isNew && !password.trim()) return alert("Password is required");

    setSaving(true);
    const data: any = { name: name.trim(), permissions, active };
    if (isNew) {
      data.email = email.trim();
      data.password = password;
    }
    
    await onSave(data);
    setSaving(false);
  };

  return (
    <div className={styles.modalOverlay} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={styles.modalBox} style={{ maxWidth: 500 }}>
        <div className={styles.modalHeader}>
          <span className={styles.modalTitle}>{isNew ? "New Team Member" : "Edit Team Member"}</span>
          <button className={styles.modalClose} onClick={onClose}>✕</button>
        </div>
        
        <div className={styles.modalBody}>
          <div className={styles.formRow}>
            <div className={`${styles.field} ${styles.fieldFull}`}>
              <label className={styles.fieldLabel}>Name</label>
              <input className={styles.fieldInput} value={name} onChange={e => setName(e.target.value)} placeholder="Full Name" />
            </div>
            {isNew && (
              <>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Email Address</label>
                  <input className={styles.fieldInput} type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" />
                </div>
                <div className={`${styles.field} ${styles.fieldFull}`}>
                  <label className={styles.fieldLabel}>Temporary Password</label>
                  <input className={styles.fieldInput} type="text" value={password} onChange={e => setPassword(e.target.value)} placeholder="Provide a temporary password" />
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
            Leave all unchecked to grant full access (Owner equivalent).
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
