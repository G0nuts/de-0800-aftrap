# De 08:00 Aftrap

Elke ochtend om **08:00 Nederlandse tijd** een fris, overzichtelijk voetbaljournaal én de nieuwste afleveringen van bekende Nederlandse voetbalpodcasts — **zonder database** en **zonder opslag van persoonsgegevens**.

## Wat zit er in deze webapp?

- **Dagelijks 08:00 ochtendjournaal (6 rubrieken):**
  1. Ajax
  2. Nederlands voetbal
  3. Champions League
  4. Europa League
  5. Conference League
  6. Nederlands elftal (Oranje)
- **Bekende Nederlandse voetbalbronnen (nieuws & podcasts):**
  - *Nieuws:* NOS Voetbal, Voetbal International (VI), VoetbalPrimeur, AD Voetbal, De Telegraaf en NU.nl Sport (streng gefilterd op voetbal)
  - *Podcasts (direct afspeelbare audio):* NOS Voetbalpodcast, AD Voetbalpodcast, Kick-off (De Telegraaf), Ajax Life Podcast en Pantelic Podcast
- **Volledig interactief & responsief:**
  - Licht & fris ochtendkrant-ontwerp voor laptop, tablet en smartphone
  - Vlotte radiostijl met een kort voorproefje in de opening, automatische hoofdpunt-selectie (hitte-score), uitgesproken afkortingen en een bron-aftiteling
  - Voorleesstand in de browser (Nederlandse stem + radio-jingles tussen rubrieken + zacht ochtend-muziekbedje met automatische ducking) én automatische *Meelees-modus* als het apparaat geen spreekstem heeft
  - Rubriek **Wat bespreken de podcasts vandaag?** direct in het journaal met een springknop naar de echte MP3-aflevering
  - Vaste audiospeler onderaan met snelheidsregelaar (`0.8×` tot `1.5×`), 15 seconden terug/vooruit en live meelezend draaiboek
  - Knop **Ververs live nieuws** via `/api/briefing`
  - **08:00 Wekker:** dagelijkse `.ics` agenda-herinnering + optionele browsermelding
  - **7-dagen archief** zonder database (opgeslagen als lichte statische JSON-bestanden in `public/editions/`)

> *Radiovormgeving, hitte-selectie, muziekbedje met ducking en bronvermelding zijn mede geïnspireerd op [`jeroenwollaars/gisteren-gehoord`](https://github.com/jeroenwollaars/gisteren-gehoord) (MIT-licentie).*

## Hoe werkt de automatische 08:00-update zonder database?

1. **Elke ochtend rond 07:50 Nederlandse tijd** draait automatisch de GitHub Action [`.github/workflows/morning-edition.yml`](.github/workflows/morning-edition.yml).
2. Het script [`scripts/build-edition.mjs`](scripts/build-edition.mjs) haalt het laatste voetbalnieuws en de nieuwste podcastafleveringen op via [`lib/feedEngine.mjs`](lib/feedEngine.mjs).
3. De nieuwe editie wordt opgeslagen in `public/editions/` (maximaal de laatste 7 dagen worden bewaard).
4. **Vercel** detecteert die update direct en zet de verse editie vóór **08:00 uur** live.

## Privacy

- **Geen database**
- **Geen gebruikersaccounts en geen opslag van persoonsgegevens van leerlingen of bezoekers**
- Alleen niet-persoonlijke voorkeuren (rubriekvolgorde, lengte, afspeelsnelheid) worden lokaal in je eigen browser bewaard en zijn met één klik te resetten.

## Zelf publiceren op Vercel (3 simpele stappen)

1. Zorg dat deze code op jouw GitHub-account staat in de repository `de-0800-aftrap`.
2. Ga naar [vercel.com](https://vercel.com), kies **Add New → Project** en selecteer `de-0800-aftrap`.
3. Klik op **Deploy** (Vercel herkent Vite, `vercel.json` en `/api/briefing` automatisch — er zijn geen geheime sleutels of databases nodig).

## Lokaal draaien

```bash
npm install
node scripts/build-edition.mjs   # Optioneel: ververs lokale ochtendeditie
npm run dev
```
