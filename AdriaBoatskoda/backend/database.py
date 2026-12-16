import hashlib
import os
import secrets
import sqlite3

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "adriaboats.db")


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000).hex()
    return f"pbkdf2_sha256${salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt, digest = stored_hash.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        check = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000).hex()
        return secrets.compare_digest(check, digest)
    except Exception:
        return False


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db():
    conn = get_db()
    cur = conn.cursor()

    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'user',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS boats (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            brand TEXT NOT NULL,
            type TEXT NOT NULL,
            location_country TEXT NOT NULL,
            location_city TEXT NOT NULL,
            price REAL NOT NULL,
            year INTEGER NOT NULL,
            length REAL NOT NULL,
            condition TEXT NOT NULL DEFAULT 'rabljeno',
            fuel TEXT DEFAULT '',
            drive TEXT DEFAULT '',
            cabins INTEGER DEFAULT 0,
            seller_type TEXT DEFAULT 'dealer',
            is_top INTEGER DEFAULT 0,
            badge TEXT DEFAULT '',
            spec_summary TEXT DEFAULT '',
            photo_count INTEGER DEFAULT 10,
            image_url TEXT NOT NULL,
            description TEXT DEFAULT '',
            contact_email TEXT DEFAULT 'info@adriaboats.si',
            contact_phone TEXT DEFAULT '+386 40 123 456',
            user_id INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS favorites (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT NOT NULL,
            boat_id INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(session_id, boat_id),
            FOREIGN KEY (boat_id) REFERENCES boats(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS inquiries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            boat_id INTEGER,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT DEFAULT '',
            topic TEXT DEFAULT 'Splošno vprašanje',
            message TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (boat_id) REFERENCES boats(id) ON DELETE SET NULL
        );

        CREATE TABLE IF NOT EXISTS news (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            slug TEXT UNIQUE NOT NULL,
            date_label TEXT NOT NULL,
            excerpt TEXT NOT NULL,
            content TEXT NOT NULL,
            image_url TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS nautics_guides (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            area TEXT NOT NULL,
            category_label TEXT NOT NULL,
            read_time TEXT NOT NULL,
            title TEXT NOT NULL,
            excerpt TEXT NOT NULL,
            content TEXT NOT NULL,
            keywords TEXT DEFAULT '',
            image_url TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS marinas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            region TEXT NOT NULL,
            title TEXT NOT NULL,
            excerpt TEXT NOT NULL,
            details TEXT NOT NULL,
            berths INTEGER DEFAULT 200,
            vhf_channel TEXT DEFAULT '17',
            image_url TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            title TEXT NOT NULL,
            subtitle TEXT NOT NULL,
            provider_name TEXT NOT NULL,
            location TEXT NOT NULL,
            phone TEXT NOT NULL,
            email TEXT NOT NULL,
            description TEXT NOT NULL
        );
        """
    )

    cur.execute("SELECT COUNT(*) FROM users")
    if cur.fetchone()[0] == 0:
        cur.execute(
            "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
            ("Kapitan Luka", "kapitan@adriaboats.si", hash_password("morje2026"), "dealer"),
        )

    cur.execute("SELECT COUNT(*) FROM boats")
    if cur.fetchone()[0] == 0:
        boats_seed = [
            (
                "Axopar 37 XC Cross Cabin",
                "Axopar",
                "motorni",
                "slovenija",
                "Koper, Slovenija",
                245000,
                2024,
                11.5,
                "novo",
                "bencin",
                "outboard",
                2,
                "dealer",
                1,
                "TOP",
                "11.5 m · 2024 · Bencin",
                18,
                "assets/images/colni/2024-axopar-37-xc-cross-cabin-power-10255067-20260717093630956-2.jpg",
                "Vsestranski skandinavski križar za vse vremenske razmere z zaprto kabino, odličnimi plovnimi lastnostmi in bogato navigacijsko opremo.",
                "prodaja@adriaboats.si",
                "+386 40 210 310",
            ),
            (
                "Princess V50",
                "Princess",
                "jahta",
                "slovenija",
                "Portorož, Slovenija",
                1250000,
                2022,
                15.5,
                "rabljeno",
                "diesel",
                "inboard",
                3,
                "dealer",
                1,
                "TOP",
                "15.5 m · 2022 · Diesel",
                26,
                "assets/images/colni/princessv50.jpg",
                "Luksuzna športna jahta z zmogljivimi dizelskimi motorji Volvo Penta IPS, prostornim salonom in tremi udobnimi kabinami.",
                "premium@adriaboats.si",
                "+386 40 550 900",
            ),
            (
                "Jeanneau Sun Odyssey 410",
                "Jeanneau",
                "jadrnica",
                "hrvaska",
                "Pula, Hrvaška",
                185000,
                2023,
                12.4,
                "rabljeno",
                "diesel",
                "sail",
                3,
                "dealer",
                1,
                "TOP",
                "12.4 m · 2023 · Jadra",
                21,
                "assets/images/colni/jadarnica.jpg",
                "Moderna potovalna jadrnica s spuščenimi stranskimi prehodi, dvojnim krmilom in izjemno stabilnostjo v močnejšem vetru.",
                "charter-sales@adriaboats.si",
                "+385 91 442 110",
            ),
            (
                "Pardo 43",
                "Pardo",
                "motorni",
                "hrvaska",
                "Rovinj, Hrvaška",
                690000,
                2024,
                13.45,
                "novo",
                "diesel",
                "inboard",
                2,
                "dealer",
                1,
                "TOP",
                "13.45 m · 2024 · Diesel",
                32,
                "assets/images/colni/pardo43.jpg",
                "Ikonični italijanski walkaround z obrnjeno premčno linijo, tikovo palubo, hidravlično kopalno ploščadjo in vrhunskim dizajnom.",
                "rovinj@adriaboats.si",
                "+385 98 331 789",
            ),
            (
                "Beneteau Flyer 10",
                "Beneteau",
                "motorni",
                "slovenija",
                "Izola, Slovenija",
                320000,
                2023,
                10.1,
                "rabljeno",
                "bencin",
                "outboard",
                2,
                "dealer",
                0,
                "PREVERJEN",
                "10.1 m · 2023 · 2 × 300 KM",
                16,
                "assets/images/colni/BeneteauFlyer.jpg",
                "Prostoren dnevni križar z ležišči za štiri osebe, zunanjo kuhinjo in dvema izvenkrmnima motorjema 300 KM.",
                "izola@adriaboats.si",
                "+386 41 612 700",
            ),
            (
                "Lagoon 42",
                "Lagoon",
                "katamaran",
                "hrvaska",
                "Split, Hrvaška",
                520000,
                2022,
                12.8,
                "rabljeno",
                "diesel",
                "sail",
                4,
                "dealer",
                0,
                "KATAMARAN",
                "12.8 m · 2022 · 4 kabine",
                28,
                "assets/images/colni/Lagoon42.jpg",
                "Priljubljen katamaran s štirimi kabinami, lastniškimi kopalnicami, sončnimi celicami in generatorjem.",
                "split@adriaboats.si",
                "+385 91 700 220",
            ),
            (
                "Zodiac Medline 9",
                "Zodiac",
                "gumenjak",
                "hrvaska",
                "Zadar, Hrvaška",
                89000,
                2021,
                9.0,
                "rabljeno",
                "bencin",
                "outboard",
                1,
                "private",
                0,
                "",
                "9.0 m · 2021 · 2 × 250 KM",
                12,
                "assets/images/colni/2022-zodiac-medline-9-power-9517490-20240823014053759-1_XLARGE.jpg",
                "Vrhunski gumenjak za celodnevne izlete, z veliko sončno ploščadjo, kabino in dvojnim pogonom 2 × 250 KM.",
                "marko.k@adriaboats.si",
                "+385 95 811 404",
            ),
            (
                "Bavaria C42",
                "Bavaria",
                "jadrnica",
                "slovenija",
                "Koper, Slovenija",
                210000,
                2021,
                12.9,
                "rabljeno",
                "diesel",
                "sail",
                3,
                "private",
                0,
                "",
                "12.9 m · 2021 · 3 kabine",
                19,
                "assets/images/colni/2020-bavaria-c42-sail-9627331-971485062-0-031220242102-1.jpg",
                "Odlično ohranjena jadrnica prvega lastnika, nikoli v čarterju, redno servisirana v Marini Koper.",
                "janez.n@adriaboats.si",
                "+386 31 445 890",
            ),
            (
                "Fairline Targa 45",
                "Fairline",
                "jahta",
                "italija",
                "Trieste, Italija",
                980000,
                2023,
                14.5,
                "rabljeno",
                "diesel",
                "inboard",
                2,
                "dealer",
                0,
                "PREMIUM",
                "14.5 m · 2023 · Diesel",
                24,
                "assets/images/colni/targa45.jpg",
                "Britanska eleganca z garažo za pomožni čoln, električno pomično streho in nizkim številom delovnih ur.",
                "trieste@adriaboats.si",
                "+39 040 551 290",
            ),
            (
                "Quicksilver Activ 805 Cruiser",
                "Quicksilver",
                "motorni",
                "slovenija",
                "Piran, Slovenija",
                78500,
                2022,
                7.88,
                "rabljeno",
                "bencin",
                "outboard",
                1,
                "dealer",
                0,
                "",
                "7.88 m · 2022 · 300 KM",
                14,
                "assets/images/colni/activ805cruiser.jpg",
                "Okreten vikend križar z motorjem Mercury Verado 300 KM, premčnim propelerjem in bimini tendo.",
                "piran@adriaboats.si",
                "+386 40 998 112",
            ),
            (
                "Sea Ray Sundancer 320",
                "Sea Ray",
                "motorni",
                "hrvaska",
                "Opatija, Hrvaška",
                349000,
                2024,
                10.2,
                "novo",
                "bencin",
                "outboard",
                2,
                "dealer",
                0,
                "NOVO",
                "10.2 m · 2024 · 2 × 300 KM",
                20,
                "assets/images/colni/searaySunDancer320.jpg",
                "Nov model 2024 s premčnim ležiščem, prostornim kokpitom in digitalno armaturno ploščo Simrad.",
                "opatija@adriaboats.si",
                "+385 51 602 330",
            ),
            (
                "Fjord 41 XL",
                "Fjord",
                "motorni",
                "hrvaska",
                "Dubrovnik, Hrvaška",
                735000,
                2023,
                13.27,
                "rabljeno",
                "diesel",
                "inboard",
                2,
                "dealer",
                0,
                "PREVERJEN",
                "13.27 m · 2023 · Diesel",
                27,
                "assets/images/colni/fjord-41-xl-exterior-7.jpg",
                "Prepoznaven odprt dizajn s T-top streho, modularnim kokpitom in izjemnimi pospeški.",
                "dubrovnik@adriaboats.si",
                "+385 20 412 880",
            ),
        ]

        cur.executemany(
            """
            INSERT INTO boats (
                name, brand, type, location_country, location_city, price, year, length,
                condition, fuel, drive, cabins, seller_type, is_top, badge, spec_summary,
                photo_count, image_url, description, contact_email, contact_phone
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            boats_seed,
        )

    cur.execute("SELECT COUNT(*) FROM news")
    if cur.fetchone()[0] == 0:
        news_seed = [
            (
                "Kako izbrati pravo sidro?",
                "kako-izbrati-pravo-sidro",
                "12. avg 2026",
                "Praktični nasveti za varno in brezskrbno sidranje.",
                "Izbira sidra je odvisna od teže plovila, prevladujočega morskega dna (pesek, mulj, trava ali kamenje) ter dolžine verige. V Jadranu se odlično obnesejo sodobna plug ali lopatasta sidra (npr. Bruce, Delta, Mantus, Rocna). Priporočena dolžina izpuščene verige je vsaj 3- do 5-kratnik globine morja, v močnejšem vetru pa še več.",
                "assets/images/navtika/sidro.jpg",
            ),
            (
                "Najlepši otočki v Jadranu",
                "najlepsi-otocki-v-jadranu",
                "5. avg 2026",
                "Naš izbor skritih biserov, ki jih moraš obiskati.",
                "Od Kornatov in Telašćice pa vse do Paklenih otokov, Visa, Lastova in Mljeta – Jadran ponuja nešteto varnih zalivov s kristalno čistim morjem. Načrtuj postanek zgodaj popoldne, preveri smer napovedanega vetra in uživaj v miru neokrnjene narave.",
                "assets/images/navtika/otoki.jpg",
            ),
            (
                "10 nasvetov za prvo plovbo",
                "10-nasvetov-za-prvo-plovbo",
                "28. jul 2026",
                "Vse, kar moraš vedeti pred odhodom na morje.",
                "Pred prvo samostojno plovbo preveri vremensko napoved (posebej burjo in jugo), nivo goriva po pravilu tretjine, delovanje VHF postaje ter seznam obvezne varnostne opreme. V marino vpluj počasi in imej pripravljene bokobrane ter vrvi na obeh straneh.",
                "assets/images/navtika/slikaColnaZaNasvet.jpg",
            ),
            (
                "Najboljše poletne navtične poti",
                "najboljse-poletne-navticne-poti",
                "20. jul 2026",
                "Ideje za krajše in daljše plovbe po Jadranu.",
                "Za vikend izlet iz slovenske obale priporočamo pot do Rovinja in Brionov. Če imaš na voljo teden dni, pa je ruta Zadar – Kornati – Šibenik – Skradin ena najlepših kombinacij otoškega jadranja in kulinaričnih postankov.",
                "assets/images/navtika/morje.jpg",
            ),
            (
                "Kaj mora biti vedno na čolnu?",
                "kaj-mora-biti-vedno-na-colnu",
                "14. jul 2026",
                "Osnovna varnostna oprema, ki je ne smeš pozabiti.",
                "Na vsakem plovilu morajo biti rešilni jopiči za vse osebe na krovu, komplet prve pomoči, gasilni aparat, signalne rakete oziroma bakle, vodoodporna svetilka, rezervne vrvi, bokobrani in veljavni dokumenti plovila.",
                "assets/images/navtika/OpremaZaColn.jpg",
            ),
            (
                "Kako spremljati vreme na morju",
                "kako-spremljati-vreme-na-morju",
                "7. jul 2026",
                "Veter, valovi in napovedi razloženi preprosto.",
                "Spremljaj uradne pomorske prognoze (ARSO, DHMZ, Aladin) in pazi na nenaden padec zračnega tlaka ali temne oblake na zahodu, ki poleti pogosto napovedujejo nevihto (neverin). Na VHF kanalu 16 in lokalnih delovnih kanalih se redno oddajajo vremenska opozorila.",
                "assets/images/navtika/vreme.jpg",
            ),
            (
                "Marine, ki jih je vredno obiskati",
                "marine-ki-jih-je-vredno-obiskati",
                "1. jul 2026",
                "Izbor priljubljenih marin vzdolž jadranske obale.",
                "Marina Portorož, Marina Punat, D-Marin Dalmacija in ACI Marina Split slovijo po odlični infrastrukturi, zaščiti pred vetrovi ter bližini servisov in restavracij. V visoki sezoni priporočamo rezervacijo priveza vnaprej.",
                "assets/images/navtika/marnia.jpg",
            ),
            (
                "Osnove vzdrževanja čolna",
                "osnove-vzdrzevanja-colna",
                "23. jun 2026",
                "Majhne stvari, s katerimi podaljšaš življenjsko dobo plovila.",
                "Po vsaki plovbi plovilo speri s sladko vodo, očisti inox dele, preveri cinkove anode in redno kontroliraj nivo olja ter hladilne tekočine. Vsako pomlad obnovi antivegetativni premaz (antifouling).",
                "assets/images/navtika/vzdrzevanjeColna.jpg",
            ),
        ]
        cur.executemany(
            "INSERT INTO news (title, slug, date_label, excerpt, content, image_url) VALUES (?, ?, ?, ?, ?, ?)",
            news_seed,
        )

    cur.execute("SELECT COUNT(*) FROM nautics_guides")
    if cur.fetchone()[0] == 0:
        guides_seed = [
            (
                "oprema",
                "OPREMA",
                "6 MIN",
                "Kako izbrati pravo sidro?",
                "Vrsta dna, teža plovila in dolžina verige niso samo podrobnosti.",
                "Pravilno dimenzionirano sidro in veriga sta ključna za miren spanec v zalivu. Za peščeno in muljasto dno priporočamo sidra tipa Delta ali Mantus, za travnato in kamnito pa težja plug sidra z dovolj dolgo verigo (najmanj 30–50 m).",
                "sidro izbira sidra oprema veriga",
                "assets/images/navtika/sidro.jpg",
            ),
            (
                "varnost",
                "VARNOST",
                "8 MIN",
                "Kaj mora biti vedno na čolnu?",
                "Preprost seznam osnovne opreme pred vsakim odhodom na morje.",
                "Preveri veljavnost signalnih sredstev, stanje rešilnih jopičev, delovanje kalužne črpalke, napolnjenost akumulatorjev in shranjeno pitno vodo za posadko.",
                "varnost oprema pred plovbo rešilni jopič",
                "assets/images/navtika/NavticnaOpremaMenu.jpg",
            ),
            (
                "navigacija",
                "NAVIGACIJA",
                "7 MIN",
                "GPS ni edina stvar, ki jo potrebuješ",
                "Kako združiti elektroniko, karte in zdravo presojo na morju.",
                "Plotter in navtične aplikacije so izjemno priročni, a vedno imej na krovu tudi papirnate pomorske karte, kompas in daljnogled za primer izpada elektrike.",
                "gps navigacija karte elektronika sonar radar vhf",
                "assets/images/navtika/navigacija.jpg",
            ),
            (
                "servis",
                "SERVIS",
                "10 MIN",
                "Priprava čolna na novo sezono",
                "Pregled motorja, trupa, akumulatorjev in pomembnih sistemov.",
                "Pred spustom v vodo zamenjaj olje in filtre, preveri impeler vodne črpalke, tesnila pete/osi, žrtvene anode in nanesi svež antifouling.",
                "vzdrževanje servis sezona trup motor antifouling",
                "assets/images/navtika/vzdrzevanjeColna.jpg",
            ),
            (
                "marine",
                "MARINE",
                "5 MIN",
                "Prvi prihod v neznano marino",
                "Kaj preveriti pred prihodom in kako si olajšati privez.",
                "Pred vplutjem pokliči recepcijo marine na VHF kanalu 17, pripravi muring kavelj, krmne vrvi in bokobrane na pravi višini ter se dogovori za vlogo vsakega člana posadke.",
                "marina privez pristajanje marina bonton",
                "assets/images/navtika/marnia.jpg",
            ),
            (
                "motorji",
                "MOTORJI",
                "9 MIN",
                "Osnovni pregled motorja pred plovbo",
                "Nekaj minut pregleda lahko prepreči precej neprijetnosti na vodi.",
                "Preveri nivo motornega olja, separator goriva za morebitno vodo, napetost jermenov in po zagonu preveri kontrolni curek hladilne vode.",
                "motor olje filtri servis motorja propeler",
                "assets/images/navtika/outboard.jpg",
            ),
        ]
        cur.executemany(
            "INSERT INTO nautics_guides (area, category_label, read_time, title, excerpt, content, keywords, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            guides_seed,
        )

    cur.execute("SELECT COUNT(*) FROM marinas")
    if cur.fetchone()[0] == 0:
        marinas_seed = [
            (
                "Slovenija",
                "Portorož in Piran",
                "Odlično izhodišče za severni Jadran.",
                "Marina Portorož ponuja več kot 1.000 privezov v morju in na kopnem, polnilnice, bencinsko črpalko, tehnični servis in neposredno bližino Pirana.",
                1000,
                "17",
                "assets/images/navtika/Portoroz_Marina_12.jpg",
            ),
            (
                "Kvarner",
                "Krk in Punat",
                "Priljubljeno območje z veliko možnostmi za plovbo.",
                "Marina Punat v zaščitenem zalivu na otoku Krku je ena najstarejših in najbolje opremljenih marin na Jadranu z vrhunskim servisnim centrom.",
                850,
                "17",
                "assets/images/navtika/MarinaPunatBay.jpg",
            ),
            (
                "Dalmacija",
                "Zadar in otoki",
                "Odlično za raziskovanje zalivov in otokov.",
                "Zadar in bližnja D-Marin Dalmacija sta popolna izhodiščna točka za Dugi otok, Ugljan, Pašman in Nacionalni park Kornati.",
                1200,
                "17",
                "assets/images/navtika/Zadar_Marina_01.jpg",
            ),
            (
                "Dalmacija",
                "Split in okolica",
                "Izhodišče za daljše poti proti srednji Dalmaciji.",
                "ACI Marina Split ponuja razgled na Dioklecijanovo palačo in hiter dostop do otokov Šolta, Brač, Hvar in Vis.",
                318,
                "17",
                "assets/images/navtika/Split_ACI_Marina_01.jpg",
            ),
        ]
        cur.executemany(
            "INSERT INTO marinas (region, title, excerpt, details, berths, vhf_channel, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)",
            marinas_seed,
        )

    cur.execute("SELECT COUNT(*) FROM services")
    if cur.fetchone()[0] == 0:
        services_seed = [
            (
                "motor",
                "Motor in pogon",
                "servis, diagnostika, deli",
                "AdriaMarine Servis Koper",
                "Koper / Izola, Slovenija",
                "+386 40 321 654",
                "servis-motor@adriaboats.si",
                "Pooblaščeni servis za izvenkrmne in vgrajene ladijske motorje (Yamaha, Mercury, Volvo Penta, Yanmar), računalniška diagnostika in originalni rezervni deli.",
            ),
            (
                "elektrika",
                "Elektrika in elektronika",
                "akumulatorji, polnjenje, naprave",
                "Navtična Elektronika Jadran",
                "Portorož / Pula",
                "+386 41 789 012",
                "elektronika@adriaboats.si",
                "Vgradnja GPS plotterjev, radarjev, avtopilotov, sončnih sistemov, LiFePO4 akumulatorjev in VHF postaj.",
            ),
            (
                "trup",
                "Trup in nega",
                "čiščenje, poliranje, zaščita",
                "Gelcoat & Yacht Care",
                "Izola / Rovinj",
                "+386 31 555 210",
                "nega@adriaboats.si",
                "Profesionalno poliranje gelcoata, nanos antifouling premazov, popravila poliestra in obnova tikovih palub.",
            ),
            (
                "transport",
                "Transport in dvig",
                "prevoz in priprava plovila",
                "Adria Yacht Transport",
                "Cel Jadran in EU",
                "+386 40 888 777",
                "transport@adriaboats.si",
                "Specializirani cestni prevozi plovil do 18 m, organizacija dviga z avtodvigalom ali travel liftom in carinska dokumentacija.",
            ),
        ]
        cur.executemany(
            "INSERT INTO services (category, title, subtitle, provider_name, location, phone, email, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            services_seed,
        )

    conn.commit()
    conn.close()


if __name__ == "__main__":
    init_db()
    print("Database initialized at:", DB_PATH)
