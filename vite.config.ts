import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { buildLiveBriefing } from './lib/feedEngine.mjs';

function localBriefingApiPlugin(): Plugin {
  return {
    name: 'local-briefing-api',
    configureServer(server) {
      server.middlewares.use('/api/briefing', async (req, res) => {
        if (req.method && req.method !== 'GET') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Alleen GET toegestaan.' }));
          return;
        }
        try {
          const edition = await buildLiveBriefing({ editionType: 'live' });
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(edition));
        } catch (error) {
          res.statusCode = 502;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error:
                error instanceof Error
                  ? error.message
                  : 'Kon live voetbalnieuws niet ophalen.',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localBriefingApiPlugin()],
});
