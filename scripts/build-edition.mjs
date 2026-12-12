import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLiveBriefing } from '../lib/feedEngine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const editionsDir = path.join(rootDir, 'public', 'editions');

async function main() {
  await mkdir(editionsDir, { recursive: true });

  const edition = await buildLiveBriefing({ editionType: 'morning-0800' });
  const editionPath = path.join(editionsDir, `${edition.id}.json`);
  const latestPath = path.join(editionsDir, 'latest.json');
  const indexPath = path.join(editionsDir, 'index.json');

  const serialized = `${JSON.stringify(edition, null, 2)}\n`;
  await writeFile(editionPath, serialized, 'utf8');
  await writeFile(latestPath, serialized, 'utf8');

  let existingIndex = [];
  try {
    const rawIndex = await readFile(indexPath, 'utf8');
    const parsed = JSON.parse(rawIndex);
    if (Array.isArray(parsed)) {
      existingIndex = parsed;
    }
  } catch {
    existingIndex = [];
  }

  const entry = {
    id: edition.id,
    dateDisplay: edition.dateDisplay,
    editionLabel: edition.editionLabel,
    generatedAt: edition.generatedAt,
    newsCount: edition.newsItems.length,
    podcastCount: edition.podcastEpisodes.length,
    path: `/editions/${edition.id}.json`,
  };

  const merged = [
    entry,
    ...existingIndex.filter((item) => item && item.id && item.id !== edition.id),
  ].sort((a, b) => String(b.id).localeCompare(String(a.id)));

  const kept = merged.slice(0, 7);
  const expired = merged.slice(7);

  for (const old of expired) {
    const oldFile = path.join(editionsDir, `${old.id}.json`);
    await rm(oldFile, { force: true });
  }

  await writeFile(indexPath, `${JSON.stringify(kept, null, 2)}\n`, 'utf8');

  console.log(
    `[De 08:00 Aftrap] Editie ${edition.id} opgeslagen: ${edition.newsItems.length} nieuwsberichten, ${edition.podcastEpisodes.length} podcastafleveringen.`
  );
  const okCount = edition.sources.filter((s) => s.ok).length;
  console.log(
    `[De 08:00 Aftrap] Bronnen actief: ${okCount}/${edition.sources.length}`
  );
}

main().catch((error) => {
  console.error('[De 08:00 Aftrap] Fout bij bouwen ochtendeditie:', error);
  process.exit(1);
});
