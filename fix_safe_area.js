const fs = require('fs');
let css = fs.readFileSync('artifacts/specialist-crew/src/styles/admin.module.css', 'utf8');

css = css.replace(
`.sidebarPrimary {
  width: 56px;
  background: #0d0d0d;`,
`.sidebarPrimary {
  width: calc(56px + env(safe-area-inset-left));
  padding-left: env(safe-area-inset-left);
  background: #0d0d0d;`
);

css = css.replace(
`.sidebarPrimary {
  width: 56px;`, 
  `.sidebarPrimary {
  width: calc(56px + env(safe-area-inset-left));
  padding-left: env(safe-area-inset-left);`
); // fallback if it was different

fs.writeFileSync('artifacts/specialist-crew/src/styles/admin.module.css', css);
