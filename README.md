# AdriaBoats — Polna spletna aplikacija (Frontend + Python Backend + SQLite)

## Struktura projekta
- `index.html`, `colni.html`, `navtika.html`, `onas.html`, `kontakt.html` — predstavitveni del (HTML/CSS/JS)
- `js/api.js` — povezava med vsemi stranmi in REST API strežnikom (modalna okna, oddaja oglasov, priljubljeni, prijava, podrobnosti čolnov)
- `backend/app.py` — Python REST API strežnik in streženje statičnih datotek (združljiv s Python 3.8–3.13+, brez zunanjih paketov)
- `backend/database.py` — SQLite shema podatkovne baze (`adriaboats.db`) in začetni podatki
- `backend/adriaboats.db` — pripravljena SQLite podatkovna baza

## Zagon aplikacije
1. Zaženi strežnik:
   - **Windows:** dvoklikni `start.bat` (ali v terminalu `cd backend && python app.py`)
   - **macOS / Linux:** zaženi `./start.sh` (ali v terminalu `cd backend && python3 app.py`)
2. Odpri brskalnik na naslovu: **http://127.0.0.1:5000**

## Glavne funkcionalnosti zaledja (API)
- `GET /api/boats` — iskanje, filtriranje (vrsta, znamka, lokacija, cena, letnik, dolžina, stanje, gorivo, pogon, kabine, TOP oglasi) in razvrščanje oglasov iz baze
- `POST /api/boats` — oddaja novega oglasa z možnostjo nalaganja fotografije (`multipart/form-data` ali JSON)
- `GET /api/boats/<id>` — podrobnosti izbranega plovila
- `POST /api/favorites/toggle` & `GET /api/favorites` — shranjevanje priljubljenih čolnov
- `POST /api/inquiries` — shranjevanje kontaktnih obrazcev in povpraševanj za čolne v bazo
- `POST /api/auth/login` & `POST /api/auth/register` — uporabniški računi (demo: `kapitan@adriaboats.si` / `morje2026`)
- `GET /api/news`, `GET /api/nautics/guides`, `GET /api/nautics/marinas`, `GET /api/nautics/services`, `POST /api/nautics/plan-route`
