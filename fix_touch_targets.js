const fs = require('fs');
let css = fs.readFileSync('artifacts/specialist-crew/src/styles/admin.module.css', 'utf8');

// Increase primary nav item size
css = css.replace('width: 40px;\n  height: 40px;', 'width: 44px;\n  height: 44px;');

// Increase secondary nav item padding
css = css.replace('padding: 10px 12px;\n  cursor: pointer;', 'padding: 12px 14px;\n  cursor: pointer;');

fs.writeFileSync('artifacts/specialist-crew/src/styles/admin.module.css', css);
