const fs = require('fs');
let css = fs.readFileSync('artifacts/specialist-crew/src/styles/admin.module.css', 'utf8');

css = css.replace(
`.primaryNavItem.active::before {
  content: "";
  position: absolute;
  left: -8px;
  top: 50%;
  transform: translateY(-50%);
  height: 20px;
  width: 3px;
  background: var(--orange, #f84125);
  border-radius: 0 4px 4px 0;
}`,
`.primaryNavItem.active::before {
  content: "";
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  height: 20px;
  width: 3px;
  background: var(--orange, #f84125);
  border-radius: 4px;
}`
);

fs.writeFileSync('artifacts/specialist-crew/src/styles/admin.module.css', css);
