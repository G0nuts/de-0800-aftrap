import type { SourceStatus } from '../types/briefing';

interface FooterProps {
  sources: SourceStatus[];
}

export function Footer({ sources }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div style={{ maxWidth: 640 }}>
          <strong style={{ color: 'var(--ink-primary)' }}>De 08:00 Aftrap</strong>{' '}
          — Automatisch samengesteld zonder database en zonder opslag van
          persoonsgegevens. Koppen en korte samenvattingen blijven altijd
          gekoppeld aan de oorspronkelijke Nederlandse redacties en podcastmakers.
          {sources.length > 0 && (
            <div className="footer-sources" aria-label="Gebruikte Nederlandse bronnen">
              {sources.map((src) => (
                <span
                  key={src.id}
                  className="footer-source-pill"
                  title={
                    src.ok
                      ? `${src.itemCount} items geladen`
                      : `Tijdelijk onbereikbaar: ${src.error ?? ''}`
                  }
                >
                  <span className={src.ok ? 'dot-ok' : 'dot-err'} aria-hidden="true" />
                  {src.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div style={{ textAlign: 'left' }}>
          <div>Elke ochtend 08:00 ververst via GitHub Actions</div>
          <div>Gepubliceerd voor Vercel · React + TypeScript</div>
        </div>
      </div>
    </footer>
  );
}
