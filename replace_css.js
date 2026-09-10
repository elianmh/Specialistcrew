const fs = require('fs');
const newCss = fs.readFileSync('/tmp/admin.module.new.css', 'utf8');
const oldCss = fs.readFileSync('artifacts/specialist-crew/src/styles/admin.module.css', 'utf8');

const mainAreaIndex = oldCss.indexOf('/* ── Main area ── */');
if (mainAreaIndex === -1) throw new Error("Could not find Main area marker");

let restCss = oldCss.substring(mainAreaIndex);

// Also we need to modify the @media (max-width: 768px) block at the bottom
// Let's replace the whole @media block for 768px
const media768Regex = /@media\s*\(max-width:\s*768px\)\s*\{[\s\S]*?(?=@media\s*\(max-width:\s*480px\))/;
const newMedia768 = `@media (max-width: 768px) {
  .sidebarSecondary {
    width: 140px; /* Narrower on mobile */
  }
  .sidebarCollapsed .sidebarSecondary {
    width: 0;
  }
  .content { padding: 16px; }
  .topbar { padding: 12px 16px; }
  .analyticsGrid { grid-template-columns: 1fr; }
  .statsGrid { grid-template-columns: repeat(2, 1fr); }
  .formRow { grid-template-columns: 1fr; }
  .tableWrap { overflow-x: auto; }
}

`;

restCss = restCss.replace(media768Regex, newMedia768);

fs.writeFileSync('artifacts/specialist-crew/src/styles/admin.module.css', newCss + '\n' + restCss);
