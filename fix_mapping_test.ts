import fs from 'fs';

let content = fs.readFileSync('src/excel/mapping.test.ts', 'utf-8');
content = content.replace(/sheet\.getCell\('A1'\)\.formula =/g, 'sheet.getCell(\'A1\').value = { formula:');
// Add ending '}' for the object assignments.
// Actually let's just do it cleanly with a script:
