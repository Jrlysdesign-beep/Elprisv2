# Elpris – udvikling i mindre spor
## Valg: modulær monolit, ikke mange små servere
Én enkel PWA, ét versionsnummer, en lille Cloudflare Worker til offentlig prisovervågning og push, samt et privat Home Assistant-system. Del koden efter funktion (ES-moduler), ikke efter antallet af skærme/servere. Ingen frameworks eller betalte tjenester er nødvendige for start.

| Spor | Ansvar | Status |
| --- | --- | --- |
| App-shell | Navigering, design, PWA-cache, mobiloplevelse | 14.8.7 er live; flyttes først efter regressionstest |
| prices | Officielle DK2 data, validering, estimater, historik | Eksisterende kode; separat udtræk senere |
| tariffs | Priser inkl. moms, leverandør, Radius, historiske satser | Én delt datostyret beregning til UI og Worker; afstem eksisterende feature/price-alerts før udtræk |
| charging | Bilberegner og estimeret omkostning | Behold eksisterende beregner; ingen ny intelligent ladeplan |
| alerts | Klokkemenu og push, D1 og per-telefon indstillinger | feature/price-alerts; testserver, ikke produktion |
| vehicle | Normaliseret batteriprocent, rækkevidde og ladestatus | Denne gren: kontrakt, mock, HA-adapter og demo |
| charger | Separat Zaptec-adapter; ingen direkte styring endnu | Eksisterende privat API-spor skal undersøges før ændring |
| home | Eventuel solcelle/batteri/varmepumpe-integration via HA | Senere, kun efter validering |
| settings | Lokale præferencer og private forbindelser adskilt | Bevar eksisterende elprispræferencer |

```
Browser (PWA)
  +-- app-shell / fælles design
  +-- prices -> tariffs (rene funktioner)
  +-- charging -> tariffs + prices
  +-- alerts -> public Worker + D1
  +-- vehicle -> provider interface -> demo eller privat HA-bro
  +-- charger -> egen provider interface -> Zaptec/HA (senere)
```

Hver funktion har egne filer og tests, tydelige input/output og så vidt muligt ingen afhængighed af DOM eller netværk. Del kun det der virkelig er fælles. UI må aldrig selv kende adgangskoder, HA tokens eller Stellantis API-detaljer. Undgå duplikerede tariffunktioner i frontend og server på længere sigt. Del dem først, når de datostyrede satser og historikken er dækket af fælles regressionstests.

## GitHub-arbejdsgang
- `main` er brugerens aktive version. Beskyt den ved at udvikle på korte branches `feature/...`; ingen direkte ændringer i main for ny udvikling. Prisalarmer bliver i den allerede eksisterende gren, bilmodulet er et andet spor.
- Et afgrænset mål pr. ændring og egen test/demo. Opdater grenen fra main før sammenlægning. Ingen automatiske deploy af feature-branches.
- Før release: prisberegning (DK2, vinter/sommer, årsskifte, DST, manglende data), historik/valg bevares, mobil/iPhone/Android og ikke-brudte offline-forløb. Brug et versionsnummer for hele PWA'en.
- Hvis vi senere flytter eksisterende index.html-kode ud, gør det modul for modul med sammenligning af før/efter. Første sikre skridt er nye moduler uden at ændre den eksisterende fil.

## Sikker privat elbilforbindelse
Github-repositoriet og den offentlige Elpris-side er ikke et sikkert sted at gemme biloplysninger. Officiel HA REST API håndterer autentificering. HACS Stellantis Vehicles er en uofficiel integration; verificér den på rigtig bil. Kør først HA på lokal Pi. Test aflæsning i HA, og afklar hvilke entiteter der dokumenterer bilens egen måletid. Forbind kun enheden gennem en privat autentificeret bro eller HA's egen UI; ingen offentlige biltelemetridata, port-forwarding eller HA token i frontend, GitHub eller Cloudflare-log. En offentlig HTTPS-app kan ikke bare kalde en intern HTTP-adresse. En gratis arkitektur og en sikker adgangsvej skal godkendes før deployment. Brugerlogin til offentlige priser er stadig ikke påkrævet; privat bilvisning kræver passende adgangskontrol.
 
For dette spor er der ingen netværksadgang til HA eller bil og ingen kommandoendpoints. Mock-data er fiktive; kommando-evaluering er en ren simulering, aldrig afsendelse. Rigtige kommandoer kræver særskilt eksplicit godkendelse af Jacob, faktisk verificeret status, korrekt bilenhed og bekræftelse af udfald. Ingen automatiske wakeups eller ladeplan.

Kilder:
- https://developers.home-assistant.io/docs/api/rest/
- https://developers.home-assistant.io/docs/auth_api/
- https://github.com/andreadegiovine/homeassistant-stellantis-vehicles

## Test før Raspberry Pi ankommer
Kør `node --test modules/vehicle/tests/*.test.mjs`. Fra repository root start `python3 -m http.server 8080` og åbn `http://localhost:8080/preview/vehicle/`. Preview er udelukkende mock og ikke offentliggjort.

Offline-testen dækker også preview-entry point med simuleret DOM, ikke en rigtig browser. Den separate GitHub Actions-test har kun læseadgang og ingen deployment. 12 tests bestået lokalt pr. 24/12; rigtig HA, telefonbrowser og bil er endnu ikke testet.
