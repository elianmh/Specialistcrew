const fs = require('fs');
let css = fs.readFileSync('artifacts/specialist-crew/src/styles/admin.module.css', 'utf8');

css = css.replace(
`.navItem.active {
  color: #fff;
  background: rgba(248, 65, 37, 0.15);
}`,
`.navItem.active {
  color: #fff;
  background: rgba(248, 65, 37, 0.15);
  border-left: 3px solid var(--orange, #f84125);
  padding-left: 11px; /* 14px - 3px */
}`
);

fs.writeFileSync('artifacts/specialist-crew/src/styles/admin.module.css', css);
