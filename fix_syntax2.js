const fs = require('fs');
let content = fs.readFileSync('artifacts/specialist-crew/src/pages/Admin.tsx', 'utf8');

content = content.replace(
`  leads: FolderKanban,
  Folder,
  FolderOpen,`,
`  leads: FolderKanban,`
);

fs.writeFileSync('artifacts/specialist-crew/src/pages/Admin.tsx', content);
