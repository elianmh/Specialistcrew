const fs = require('fs');
let content = fs.readFileSync('artifacts/specialist-crew/src/pages/Admin.tsx', 'utf8');

const replacement = `
  const handleNavClick = (v: any) => {
    guardedNavigate(v);
    if (typeof window !== "undefined" && window.innerWidth <= 768) {
      setSidebarCollapsed(true);
    }
  };
`;

// Insert it right before "return (" inside Admin function
const returnIndex = content.indexOf('  return (\n    <div className={styles.adminLayout}>');
if (returnIndex !== -1) {
  content = content.substring(0, returnIndex) + replacement + content.substring(returnIndex);
  
  // Replace onClick={() => guardedNavigate(n.view)} with onClick={() => handleNavClick(n.view)}
  content = content.replace(/onClick=\{\(\) => guardedNavigate\(n\.view\)\}/g, 'onClick={() => handleNavClick(n.view)}');
  
  fs.writeFileSync('artifacts/specialist-crew/src/pages/Admin.tsx', content);
}
