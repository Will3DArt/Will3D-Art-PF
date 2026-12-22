import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const portfolioPath = path.join(root, 'data', 'portfolio.json');
const projectRoot = path.join(root, 'assets', 'projects');
const folderNames = ['thumbnail', 'images', 'videos', 'music'];

if (!fs.existsSync(portfolioPath)) {
  console.error('Missing data/portfolio.json; project folders were not created.');
  process.exit(1);
}

const projects = JSON.parse(fs.readFileSync(portfolioPath, 'utf8'));
if (!Array.isArray(projects)) {
  console.error('data/portfolio.json must contain an array.');
  process.exit(1);
}

let created = 0;
for (const project of projects) {
  const slug = String(project?.slug || '').trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    if (slug) console.warn(`Skipped unsafe project slug: ${slug}`);
    continue;
  }

  for (const folder of folderNames) {
    const directory = path.join(projectRoot, slug, folder);
    fs.mkdirSync(directory, { recursive: true });
    const keepFile = path.join(directory, '.gitkeep');
    if (!fs.existsSync(keepFile)) {
      fs.writeFileSync(keepFile, '');
      created += 1;
    }
  }
}

console.log(`Project media folders are ready. Added ${created} folder marker(s).`);
