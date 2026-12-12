import { buildLiveBriefing } from '../lib/feedEngine.mjs';

export default async function handler(req, res) {
  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Alleen GET-verzoeken worden ondersteund.' });
  }

  try {
    const edition = await buildLiveBriefing({ editionType: 'live' });
    const activeSources = edition.sources.filter((s) => s.ok);

    if (activeSources.length === 0) {
      return res.status(502).json({
        error: 'Geen enkele Nederlandse voetbalbron is momenteel bereikbaar.',
        sources: edition.sources,
      });
    }

    res.setHeader(
      'Cache-Control',
      'public, s-maxage=300, stale-while-revalidate=600'
    );
    return res.status(200).json(edition);
  } catch (error) {
    return res.status(502).json({
      error:
        error instanceof Error
          ? error.message
          : 'Kon live voetbalnieuws niet ophalen.',
    });
  }
}
