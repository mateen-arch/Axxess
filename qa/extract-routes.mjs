import fs from 'node:fs';

function extract(file, prefix = '') {
  const txt = fs.readFileSync(file, 'utf8');
  const routes = [];
  const re = /\b(?:app|router|adminRouter)\.(get|post|put|patch|delete)\s*\(\s*['"`]([^'"`]+)['"`]/gi;
  let m;
  while ((m = re.exec(txt)) !== null) {
    const line = txt.slice(0, m.index).split('\n').length;
    routes.push({
      file: file.replace('D:\\Axxess\\', ''),
      line,
      method: m[1].toUpperCase(),
      path: prefix + m[2]
    });
  }
  return routes;
}

const idx = extract('D:\\Axxess\\backend\\src\\index.ts');
const adm = extract('D:\\Axxess\\backend\\src\\adminRoutes.ts', '/api/admin');
const all = [...idx, ...adm];
fs.writeFileSync('D:\\Axxess\\qa\\real-routes.json', JSON.stringify(all, null, 2));
console.log('index:', idx.length, 'admin:', adm.length, 'total:', all.length);
