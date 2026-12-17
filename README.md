# AdriaBoats

**Spletni portal za čolne in navtiko**

AdriaBoats je uporabniku prijazna spletna aplikacija za iskanje, primerjanje in objavljanje plovil. Poleg kataloga čolnov ponuja navtične vodiče, informacije o marinah in servisih ter možnost priprave informativnega predloga plovne poti.

> ⚓ Projekt je izdelalo učeno ekipo AdriaBoats v okviru programa **Računalniški tehnik**, 5. letnik.

---

## Kazalo

- [O projektu](#o-projektu)
- [Zahteve](#zahteve)
- [Namestitev in zagon](#namestitev-in-zagon)
- [Domača stran](#domača-stran)
- [Iskanje čolnov](#iskanje-čolnov)
- [Podrobnosti in povpraševanje](#podrobnosti-in-povpraševanje)
- [Priljubljeni čolni](#priljubljeni-čolni)
- [Uporabniški račun](#uporabniški-račun)
- [Oddaja oglasa](#oddaja-oglasa)
- [Navtični center](#navtični-center)
- [Kontakt in O nas](#kontakt-in-o-nas)
- [Pogoste težave](#pogoste-težave)

---

## O projektu

AdriaBoats združuje:

- iskanje in filtriranje čolnov,
- podrobne oglase in neposredno povpraševanje prodajalcu,
- osebni seznam priljubljenih plovil,
- registracijo in prijavo uporabnikov,
- oddajo novih oglasov,
- praktične navtične vodiče,
- pregled marin, servisov in prilagodljivih predlogov poti.

## Zahteve

- **Python 3.8 ali novejši**
- sodoben spletni brskalnik:
  - Google Chrome
  - Microsoft Edge
  - Mozilla Firefox
  - Safari
- internetna povezava za nekatere zunanje elemente, kot so pisave in ikone

## Namestitev in zagon

1. Razširite datoteko `AdriaBoatskoda.zip`.
2. Na sistemu **Windows** dvokliknite `start.bat`.
3. Na sistemu **macOS** ali **Linux** odprite terminal in zaženite:

   ```bash
   ./start.sh
   ```

4. V brskalniku odprite:

   ```text
   http://127.0.0.1:5000
   ```

> [!IMPORTANT]
> Med uporabo pustite okno strežnika odprto. Če ga zaprete, spletna stran preneha delovati.

## Domača stran

Na vrhu strani je glavni meni:

| Povezava | Vsebina |
|---|---|
| **Domov** | Predstavitev portala, hitro iskanje in izbrani čolni |
| **Čolni** | Vsi oglasi z iskanjem, filtri in razvrščanjem |
| **Navtika** | Vodiči, marine, servisi in predlog plovne poti |
| **Novice** | Nasveti in novice |
| **O nas** | Predstavitev projekta |
| **Kontakt** | Obrazec za sporočila in pogosta vprašanja |
| **+ Oddaj oglas** | Obrazec za objavo novega plovila |

Domača stran ponuja hitro iskanje po vrsti plovila, lokaciji, ceni in dolžini. Nižje so izpostavljeni izbrani čolni, nasveti in novice. Med karticami se pomikate s puščicami.

Na voljo sta še ikona priljubljenih čolnov in ikona uporabniškega računa.

## Iskanje čolnov

### Napredno iskanje

1. V polje za iskanje vpišite znamko, model ali ključno besedo.
2. Izberite vrsto plovila, znamko, lokacijo, razpon cene, letnik, dolžino ali stanje.
3. Gumb **Dodatni filtri** odpre še:
   - gorivo,
   - pogon,
   - število kabin,
   - vrsto prodajalca.
4. Kliknite **Prikaži oglase**.
5. Z gumbom **Ponastavi filtre** počistite vse izbrane pogoje.

### Kategorije in razvrščanje

Hitro lahko izberete kategorijo:

- Vsi čolni
- Motorni
- Jadrnice
- Jahte
- Gumenjaki
- Katamarani

Rezultate razvrstite po ceni, letniku ali dolžini. Oglasi z oznako **TOP** so dodatno izpostavljeni. Če rezultata ni, sprostite ali ponastavite filtre.

## Podrobnosti in povpraševanje

### Ogled oglasa

Kliknite oglas, da odprete okno s fotografijo, ceno, tehničnimi podatki, opisom in kontaktom prodajalca. Okno zaprete z znakom **×** v zgornjem desnem kotu.

### Povpraševanje prodajalcu

1. Odprite podrobnosti oglasa.
2. Pomaknite se do razdelka **Pošlji povpraševanje prodajalcu**.
3. Vpišite ime, e-pošto in sporočilo.
4. Kliknite **Pošlji povpraševanje**.
5. Počakajte na potrditev.

## Priljubljeni čolni

Čoln shranite z ikono srca na kartici ali z gumbom **Shrani med priljubljene**.

Seznam priljubljenih odprete z ikono srca v zgornjem delu strani.

> [!NOTE]
> Priljubljeni čolni so shranjeni v brskalniku, ne na uporabniški račun. Po uporabi drugega brskalnika ali po brisanju piškotkov se seznam lahko izbriše.

## Uporabniški račun

Kliknite ikono računa na domači strani, da odprete okno za prijavo ali registracijo.

### Registracija

1. Izberite zavihek **Registracija**.
2. Vpišite ime, priimek, e-pošto in geslo.
3. Geslo mora imeti najmanj 4 znake.
4. Izberite vrsto računa.
5. Potrdite registracijo.

**Priporočilo:** uporabite geslo z vsaj 12 znaki.

### Prijava in odjava

Za prijavo vpišite e-pošto in geslo. Za preizkus aplikacije lahko uporabite demo račun:

```text
E-pošta: kapitan@adriaboats.si
Geslo:   morje2026
```

Odjavite se v istem oknu računa.

## Oddaja oglasa

Odprite **+ Oddaj oglas** v zgornjem desnem kotu strani.

1. Izpolnite obvezna polja, označena z `*`:
   - znamko,
   - model,
   - vrsto,
   - ceno,
   - letnik,
   - dolžino,
   - državo,
   - kraj.
2. Izberite stanje, gorivo, pogon, število kabin in vrsto prodajalca.
3. Vpišite kontaktno e-pošto in opis.
4. Po želji dodajte fotografijo v enem od podprtih formatov:
   - PNG
   - JPG
   - WEBP
   - GIF
5. Po želji označite oglas kot **TOP**.
6. Kliknite **Objavi oglas v bazo**.

Oglas se takoj prikaže v katalogu. Brez lastne fotografije se prikaže privzeta slika glede na vrsto plovila.

> [!WARNING]
> Pred objavo preverite vse podatke. Vmesnik trenutnega portala ne podpira urejanja oglasa po objavi. Ne objavljajte osebnih ali drugih podatkov, ki jih ne želite javno deliti.

## Navtični center

V razdelku **Navtika** imate na voljo:

- **Iskanje:** Vpišite pojem, na primer `sidro`, `marina` ali `GPS`. Izberite področje, območje in vrsto plovila ter kliknite **Poišči**.
- **Praktični vodiči:** Kratki članki o sidranju, opremi, navigaciji in vzdrževanju.
- **Marine in servisi:** Pregled marin in ponudnikov storitev po območjih.
- **Predlog poti:** Izberite začetno pristanišče, trajanje in tempo ter kliknite **Pripravi predlog**.

Predlagane poti so informativne in pripravljene vnaprej. Pred izplutjem vedno preverite vremensko napoved in uradne pomorske karte.

## Kontakt in O nas

Na strani **Kontakt**:

1. Izberite namen sporočila:
   - Kupujem čoln
   - Prodajam čoln
   - Navtika in pomoč
   - Sodelovanje
2. Vpišite ime, e-pošto in po želji telefon.
3. Vpišite sporočilo, dolgo največ 800 znakov.
4. Potrdite potrditveno polje.
5. Kliknite **Pošlji sporočilo**.
6. Počakajte na potrdilo s številko sporočila.

Na strani **O nas** sta predstavljena namen in vrednote projekta AdriaBoats.

## Pogoste težave

| Težava | Rešitev |
|---|---|
| Stran se ne odpre | Preverite, ali strežnik teče, nato odprite `http://127.0.0.1:5000`. Če uporabljate drugačen Port ga uredite v api.js| 
| Oglasi se ne naložijo | Strani ne odpirajte z neposrednim dvoklikom na HTML; zaženite jo prek strežnika. |
| `start.bat` javi, da Python ni najden | Namestite Python in med namestitvijo izberite **Add to PATH**. |
| Ikone se ne prikažejo | Preverite internetno povezavo in osvežite stran. |
| Sporočilo se ne pošlje | Preverite obvezna polja, obliko e-pošte in omejitev dolžine sporočila. |
| Priljubljeni čolni so izginili | Uporabite isti brskalnik in ne brišite piškotkov. |

---

**Srednja tehniška šola Koper**  
Šmarska cesta 4e, 6000 Koper

**Avtorji:** Ekipa AdriaBoats  
**Mentor:** prof. Blaž Bizjak  
**Koper, December 2026**
