const fs = require('fs');
let content = fs.readFileSync('artifacts/specialist-crew/src/pages/Admin.tsx', 'utf8');

// The sed command I ran was: 
// sed -i 's/FolderKanban,/FolderKanban,\n  Folder,\n  FolderOpen,/g'
// Let's replace the broken part in SECTION_ICONS
content = content.replace(
`    "CRM": FolderKanban,
  Folder,
  FolderOpen,
    "Billing": Receipt,`,
`    "CRM": FolderKanban,
    "Billing": Receipt,`
);

fs.writeFileSync('artifacts/specialist-crew/src/pages/Admin.tsx', content);
