const fs = require('fs');
let css = fs.readFileSync('artifacts/specialist-crew/src/styles/admin.module.css', 'utf8');

css = css.replace(
`.content {
  padding: 24px 28px;`,
`.content {
  padding: 24px calc(28px + env(safe-area-inset-right)) 24px 28px;`
);

css = css.replace(
`.topbar {
  padding: 14px 28px;`,
`.topbar {
  padding: 14px calc(28px + env(safe-area-inset-right)) 14px 28px;`
);

fs.writeFileSync('artifacts/specialist-crew/src/styles/admin.module.css', css);
