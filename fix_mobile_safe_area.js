const fs = require('fs');
let css = fs.readFileSync('artifacts/specialist-crew/src/styles/admin.module.css', 'utf8');

css = css.replace(
`.content { padding: 16px; }`,
`.content { padding: 16px calc(16px + env(safe-area-inset-right)) 16px 16px; }`
);

css = css.replace(
`.topbar { padding: 12px 16px; }`,
`.topbar { padding: 12px calc(16px + env(safe-area-inset-right)) 12px 16px; }`
);

css = css.replace(
`.content { padding: 12px; }`,
`.content { padding: 12px calc(12px + env(safe-area-inset-right)) 12px 12px; }`
);

css = css.replace(
`.topbar { padding: 10px 12px; }`,
`.topbar { padding: 10px calc(12px + env(safe-area-inset-right)) 10px 12px; }`
);

fs.writeFileSync('artifacts/specialist-crew/src/styles/admin.module.css', css);
