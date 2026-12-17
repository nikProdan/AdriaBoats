import email
import email.policy
import http.cookies
import json
import mimetypes
import os
import secrets
import urllib.parse
import unicodedata
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from database import get_db, hash_password, init_db, verify_password

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOAD_FOLDER = os.path.join(BASE_DIR, "assets", "images", "uploads")
ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp", "gif"}

os.makedirs(UPLOAD_FOLDER, exist_ok=True)


def allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def sanitize_filename(filename: str) -> str:
    base = os.path.basename(filename)
    clean = "".join(c if (c.isalnum() or c in "._-") else "_" for c in base)
    return clean or "upload.jpg"


def row_to_dict(row):
    if row is None:
        return None
    item = dict(row)
    if "gallery_json" in item:
        try:
            item["gallery_urls"] = json.loads(item.get("gallery_json") or "[]")
        except Exception:
            item["gallery_urls"] = []
    if "equipment_json" in item:
        try:
            item["equipment"] = json.loads(item.get("equipment_json") or "[]")
        except Exception:
            item["equipment"] = []
    return item


def normalize_search_text(value):
    text = unicodedata.normalize("NFKD", str(value or "")).lower()
    text = "".join(char for char in text if not unicodedata.combining(char))
    replacements = {
        "č": "c",
        "ć": "c",
        "š": "s",
        "ž": "z",
        "đ": "d",
    }
    return "".join(replacements.get(char, char) for char in text).strip()


def parse_multipart_form(content_type: str, body_bytes: bytes):
    """Python 3.13+ compatible multipart/form-data parser without deprecated cgi module."""
    fields = {}
    files = {}
    raw_msg = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8") + body_bytes
    msg = email.message_from_bytes(raw_msg, policy=email.policy.default)
    if not msg.is_multipart():
        return fields, files
    for part in msg.iter_parts():
        cd = part.get("Content-Disposition", "")
        if "form-data" not in cd:
            continue
        name = part.get_param("name", header="content-disposition")
        filename = part.get_param("filename", header="content-disposition")
        if not name:
            continue
        payload = part.get_payload(decode=True) or b""
        if filename:
            files[name] = (filename, payload)
        else:
            charset = part.get_content_charset() or "utf-8"
            fields[name] = payload.decode(charset, errors="replace")
    return fields, files


class AdriaBoatsRequestHandler(BaseHTTPRequestHandler):
    server_version = "AdriaBoatsHTTP/1.1"

    def log_message(self, format, *args):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {self.address_string()} - {format % args}")

    # ------------------------------------------------------------------
    # Session & Cookie Helpers
    # ------------------------------------------------------------------
    def _init_session(self):
        cookie_header = self.headers.get("Cookie", "")
        cookies = http.cookies.SimpleCookie()
        try:
            cookies.load(cookie_header)
        except Exception:
            pass
        sid = cookies["ab_sid"].value if "ab_sid" in cookies else None

        conn = get_db()
        cur = conn.cursor()
        user_id = None
        new_cookie = False

        if sid:
            cur.execute("SELECT user_id FROM sessions WHERE token = ?", (sid,))
            row = cur.fetchone()
            if row:
                user_id = row["user_id"]
            else:
                sid = None

        if not sid:
            sid = secrets.token_hex(24)
            cur.execute("INSERT INTO sessions (token, user_id) VALUES (?, NULL)", (sid,))
            conn.commit()
            new_cookie = True

        conn.close()
        self._sid = sid
        self._user_id = user_id
        self._set_cookie_token = sid if new_cookie else None

    def _send_cors_and_session_headers(self):
        origin = self.headers.get("Origin")
        if origin:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Credentials", "true")
        else:
            self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        if getattr(self, "_set_cookie_token", None):
            self.send_header("Set-Cookie", f"ab_sid={self._set_cookie_token}; Path=/; HttpOnly; SameSite=Lax")

    def _send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._send_cors_and_session_headers()
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", 0))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8", errors="replace")
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            return {}

    # ------------------------------------------------------------------
    # HTTP Methods
    # ------------------------------------------------------------------
    def do_OPTIONS(self):
        self.send_response(204)
        self._send_cors_and_session_headers()
        self.end_headers()

    def do_GET(self):
        self._init_session()
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        def qget(key, default=""):
            vals = qs.get(key)
            return vals[0] if vals else default

        if path == "/api/health":
            return self._send_json({"status": "ok", "service": "AdriaBoats Backend API", "host": "127.0.0.1", "year": 2026})

        if path == "/api/stats":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT COUNT(*) FROM boats")
            total_boats = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM boats WHERE is_top = 1")
            top_boats = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM news")
            total_news = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM inquiries")
            total_inquiries = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM boats WHERE old_price IS NOT NULL AND old_price > price")
            price_drops = cur.fetchone()[0]
            cur.execute("SELECT COUNT(DISTINCT seller_name) FROM boats WHERE seller_name <> ''")
            total_sellers = cur.fetchone()[0]
            cur.execute("SELECT COUNT(DISTINCT seller_name) FROM boats WHERE seller_verified = 1 AND seller_name <> ''")
            verified_sellers = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM boats WHERE upper(status) LIKE '%NOV%'")
            new_this_week = cur.fetchone()[0]
            conn.close()
            return self._send_json({
                "total_boats": total_boats,
                "top_boats": top_boats,
                "total_news": total_news,
                "total_inquiries": total_inquiries,
                "price_drops": price_drops,
                "total_sellers": total_sellers,
                "verified_sellers": verified_sellers,
                "new_this_week": new_this_week,
            })

        if path == "/api/auth/me":
            if not self._user_id:
                return self._send_json({"authenticated": False, "user": None})
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT id, name, email, role, created_at FROM users WHERE id = ?", (self._user_id,))
            user = row_to_dict(cur.fetchone())
            conn.close()
            if not user:
                return self._send_json({"authenticated": False, "user": None})
            return self._send_json({"authenticated": True, "user": user})

        if path == "/api/boats":
            return self._handle_list_boats(qget)

        if path.startswith("/api/boats/"):
            boat_id_str = path.split("/api/boats/", 1)[1].strip("/")
            if boat_id_str.isdigit():
                conn = get_db()
                cur = conn.cursor()
                cur.execute("SELECT * FROM boats WHERE id = ?", (int(boat_id_str),))
                boat = row_to_dict(cur.fetchone())
                conn.close()
                if not boat:
                    return self._send_json({"error": "Oglas ni bil najden."}, 404)
                return self._send_json(boat)

        if path == "/api/favorites":
            conn = get_db()
            cur = conn.cursor()
            cur.execute(
                """
                SELECT b.* FROM boats b
                INNER JOIN favorites f ON f.boat_id = b.id
                WHERE f.session_id = ?
                ORDER BY f.created_at DESC
                """,
                (self._sid,),
            )
            boats = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"ids": [b["id"] for b in boats], "boats": boats})

        if path == "/api/inquiries":
            conn = get_db()
            cur = conn.cursor()
            cur.execute(
                """
                SELECT i.*, b.name AS boat_name
                FROM inquiries i
                LEFT JOIN boats b ON b.id = i.boat_id
                ORDER BY i.created_at DESC
                """
            )
            items = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"count": len(items), "inquiries": items})

        if path == "/api/saved-searches":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM saved_searches WHERE session_id = ? ORDER BY created_at DESC", (self._sid,))
            items = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"count": len(items), "searches": items})

        if path == "/api/messages":
            conn = get_db()
            cur = conn.cursor()
            cur.execute(
                """
                SELECT m.*, b.name AS boat_name, b.image_url AS boat_image
                FROM messages m
                LEFT JOIN boats b ON b.id = m.boat_id
                WHERE m.session_id = ?
                ORDER BY m.created_at DESC, m.id DESC
                """, (self._sid,)
            )
            items = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"count": len(items), "messages": items})

        if path == "/api/sellers":
            conn = get_db()
            cur = conn.cursor()
            cur.execute(
                """
                SELECT seller_name AS name, MAX(seller_type) AS type, MAX(contact_email) AS email, MAX(contact_phone) AS phone,
                       MAX(seller_verified) AS verified, MAX(seller_rating) AS rating, MIN(seller_since) AS since,
                       COUNT(*) AS active_ads, MIN(location_city) AS location
                FROM boats
                WHERE seller_name <> ''
                GROUP BY seller_name
                ORDER BY verified DESC, active_ads DESC, name ASC
                """
            )
            sellers = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"count": len(sellers), "sellers": sellers})

        if path == "/api/news":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM news ORDER BY id ASC")
            items = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"count": len(items), "news": items})

        if path.startswith("/api/news/"):
            nid = path.split("/api/news/", 1)[1].strip("/")
            if nid.isdigit():
                conn = get_db()
                cur = conn.cursor()
                cur.execute("SELECT * FROM news WHERE id = ?", (int(nid),))
                item = row_to_dict(cur.fetchone())
                conn.close()
                if not item:
                    return self._send_json({"error": "Novica ni bila najdena."}, 404)
                return self._send_json(item)

        if path == "/api/nautics/guides":
            area = qget("area").strip().lower()
            q = qget("q").strip().lower()
            conn = get_db()
            cur = conn.cursor()
            query = "SELECT * FROM nautics_guides WHERE 1=1"
            params = []
            if area:
                query += " AND LOWER(area) = ?"
                params.append(area)
            if q:
                query += " AND (LOWER(title) LIKE ? OR LOWER(excerpt) LIKE ? OR LOWER(keywords) LIKE ?)"
                like_q = f"%{q}%"
                params.extend([like_q, like_q, like_q])
            query += " ORDER BY id ASC"
            cur.execute(query, params)
            guides = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"count": len(guides), "guides": guides})

        if path == "/api/nautics/marinas":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM marinas ORDER BY id ASC")
            marinas = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"count": len(marinas), "marinas": marinas})

        if path == "/api/nautics/services":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM services ORDER BY id ASC")
            services = [row_to_dict(r) for r in cur.fetchall()]
            conn.close()
            return self._send_json({"count": len(services), "services": services})

        return self._serve_static_file(path)

    def do_POST(self):
        self._init_session()
        path = urllib.parse.urlparse(self.path).path

        if path == "/api/auth/register":
            data = self._read_json_body()
            name = (data.get("name") or "").strip()
            email_addr = (data.get("email") or "").strip().lower()
            password = data.get("password") or ""
            role = data.get("role") if data.get("role") in ("user", "dealer") else "user"

            if not name or not email_addr or len(password) < 4:
                return self._send_json({"error": "Vnesi ime, veljaven e-poštni naslov in geslo (vsaj 4 znake)."}, 400)

            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT id FROM users WHERE email = ?", (email_addr,))
            if cur.fetchone():
                conn.close()
                return self._send_json({"error": "Uporabnik s tem e-poštnim naslovom že obstaja."}, 409)

            cur.execute(
                "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
                (name, email_addr, hash_password(password), role),
            )
            uid = cur.lastrowid
            cur.execute("UPDATE sessions SET user_id = ? WHERE token = ?", (uid, self._sid))
            conn.commit()
            cur.execute("SELECT id, name, email, role, created_at FROM users WHERE id = ?", (uid,))
            user = row_to_dict(cur.fetchone())
            conn.close()
            return self._send_json({"authenticated": True, "user": user}, 201)

        if path == "/api/auth/login":
            data = self._read_json_body()
            email_addr = (data.get("email") or "").strip().lower()
            password = data.get("password") or ""
            if not email_addr or not password:
                return self._send_json({"error": "Vnesi e-pošto in geslo."}, 400)

            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT * FROM users WHERE email = ?", (email_addr,))
            row = cur.fetchone()
            if not row or not verify_password(password, row["password_hash"]):
                conn.close()
                return self._send_json({"error": "Napačen e-poštni naslov ali geslo."}, 401)

            cur.execute("UPDATE sessions SET user_id = ? WHERE token = ?", (row["id"], self._sid))
            conn.commit()
            conn.close()
            user = {
                "id": row["id"],
                "name": row["name"],
                "email": row["email"],
                "role": row["role"],
                "created_at": row["created_at"],
            }
            return self._send_json({"authenticated": True, "user": user})

        if path == "/api/auth/logout":
            conn = get_db()
            cur = conn.cursor()
            cur.execute("UPDATE sessions SET user_id = NULL WHERE token = ?", (self._sid,))
            conn.commit()
            conn.close()
            return self._send_json({"authenticated": False})

        if path == "/api/boats":
            return self._handle_create_boat()

        if path == "/api/favorites/toggle":
            data = self._read_json_body()
            boat_id = data.get("boat_id")
            if not boat_id:
                return self._send_json({"error": "Manjka boat_id."}, 400)

            conn = get_db()
            cur = conn.cursor()
            cur.execute("SELECT id FROM boats WHERE id = ?", (int(boat_id),))
            if not cur.fetchone():
                conn.close()
                return self._send_json({"error": "Čoln ne obstaja."}, 404)

            cur.execute("SELECT id FROM favorites WHERE session_id = ? AND boat_id = ?", (self._sid, int(boat_id)))
            existing = cur.fetchone()
            if existing:
                cur.execute("DELETE FROM favorites WHERE id = ?", (existing["id"],))
                favorited = False
            else:
                cur.execute("INSERT INTO favorites (session_id, boat_id) VALUES (?, ?)", (self._sid, int(boat_id)))
                favorited = True

            conn.commit()
            cur.execute("SELECT boat_id FROM favorites WHERE session_id = ?", (self._sid,))
            fav_ids = [r["boat_id"] for r in cur.fetchall()]
            conn.close()
            return self._send_json({"favorited": favorited, "boat_id": int(boat_id), "ids": fav_ids})

        if path == "/api/saved-searches":
            data = self._read_json_body()
            name = (data.get("name") or "Shranjeno iskanje").strip()[:80]
            query = (data.get("query") or "").strip()[:1200]
            conn = get_db()
            cur = conn.cursor()
            cur.execute("INSERT INTO saved_searches (session_id, name, query) VALUES (?, ?, ?)", (self._sid, name, query))
            new_id = cur.lastrowid
            conn.commit()
            cur.execute("SELECT * FROM saved_searches WHERE id = ?", (new_id,))
            item = row_to_dict(cur.fetchone())
            conn.close()
            return self._send_json({"search": item}, 201)

        if path == "/api/messages":
            data = self._read_json_body()
            text = (data.get("text") or "").strip()[:1200]
            boat_id = data.get("boat_id")
            if not text:
                return self._send_json({"error": "Sporočilo je prazno."}, 400)
            conn = get_db()
            cur = conn.cursor()
            cur.execute("INSERT INTO messages (session_id, boat_id, sender, text) VALUES (?, ?, ?, ?)",
                        (self._sid, int(boat_id) if boat_id else None, "user", text))
            mid = cur.lastrowid
            # Demo odgovor prodajalca, da je uporabniški tok viden tudi brez zunanjega sistema.
            if boat_id:
                cur.execute("INSERT INTO messages (session_id, boat_id, sender, text) VALUES (?, ?, ?, ?)",
                            (self._sid, int(boat_id), "seller", "Hvala za sporočilo. Oglas je še aktualen. Za ogled se lahko dogovorimo po telefonu ali e-pošti."))
            conn.commit()
            conn.close()
            return self._send_json({"message": "Sporočilo je poslano.", "id": mid}, 201)

        if path == "/api/inquiries":
            data = self._read_json_body()
            name = (data.get("name") or "").strip()
            email_addr = (data.get("email") or "").strip()
            phone = (data.get("phone") or "").strip()
            topic = (data.get("topic") or "Splošno vprašanje").strip()
            message = (data.get("message") or "").strip()
            boat_id = data.get("boat_id")

            if not name or not email_addr or not message:
                return self._send_json({"error": "Izpolni ime, e-pošto in vsebino sporočila."}, 400)
            if "@" not in email_addr:
                return self._send_json({"error": "Vnesi veljaven e-poštni naslov."}, 400)
            if len(message) > 800:
                return self._send_json({"error": "Sporočilo je lahko dolgo največ 800 znakov."}, 400)

            conn = get_db()
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO inquiries (boat_id, name, email, phone, topic, message)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (int(boat_id) if boat_id else None, name, email_addr, phone, topic, message),
            )
            inq_id = cur.lastrowid
            if boat_id:
                cur.execute("INSERT INTO messages (session_id, boat_id, sender, text) VALUES (?, ?, ?, ?)",
                            (self._sid, int(boat_id), "user", message))
                cur.execute("INSERT INTO messages (session_id, boat_id, sender, text) VALUES (?, ?, ?, ?)",
                            (self._sid, int(boat_id), "seller", "Hvala za povpraševanje. Prodajalec je prejel tvoje podatke in se bo oglasil v najkrajšem možnem času."))
            conn.commit()
            conn.close()
            return self._send_json({
                "message": "Sporočilo je bilo uspešno poslano in shranjeno v bazo.",
                "id": inq_id,
            }, 201)

        if path == "/api/nautics/plan-route":
            return self._handle_plan_route()

        return self._send_json({"error": "Neznana API pot."}, 404)

    def do_DELETE(self):
        self._init_session()
        path = urllib.parse.urlparse(self.path).path
        if path.startswith("/api/saved-searches/"):
            search_id = path.split("/api/saved-searches/", 1)[1].strip("/")
            if search_id.isdigit():
                conn = get_db()
                cur = conn.cursor()
                cur.execute("DELETE FROM saved_searches WHERE id = ? AND session_id = ?", (int(search_id), self._sid))
                deleted = cur.rowcount
                conn.commit()
                conn.close()
                return self._send_json({"deleted": bool(deleted), "id": int(search_id)})

        if path.startswith("/api/boats/"):
            boat_id_str = path.split("/api/boats/", 1)[1].strip("/")
            if boat_id_str.isdigit():
                conn = get_db()
                cur = conn.cursor()
                cur.execute("DELETE FROM boats WHERE id = ?", (int(boat_id_str),))
                deleted = cur.rowcount
                conn.commit()
                conn.close()
                if not deleted:
                    return self._send_json({"error": "Oglas ni bil najden."}, 404)
                return self._send_json({"message": "Oglas je bil izbrisan.", "id": int(boat_id_str)})
        return self._send_json({"error": "Neznana API pot."}, 404)

    # ------------------------------------------------------------------
    # Handlers
    # ------------------------------------------------------------------
    def _handle_list_boats(self, qget):
        conn = get_db()
        cur = conn.cursor()

        query = "SELECT * FROM boats WHERE 1=1"
        params = []

        q = normalize_search_text(qget("q"))
        if q:
            searchable = (
                "LOWER(COALESCE(name, '') || ' ' || "
                "COALESCE(brand, '') || ' ' || "
                "COALESCE(type, '') || ' ' || "
                "COALESCE(location_country, '') || ' ' || "
                "COALESCE(location_city, '') || ' ' || "
                "COALESCE(description, '') || ' ' || "
                "COALESCE(spec_summary, '') || ' ' || "
                "COALESCE(badge, '') || ' ' || "
                "COALESCE(condition, '') || ' ' || "
                "COALESCE(fuel, '') || ' ' || "
                "COALESCE(drive, '') || ' ' || "
                "COALESCE(seller_type, ''))"
            )
            normalized = searchable
            for char, replacement in (
                ("č", "c"), ("ć", "c"), ("š", "s"), ("ž", "z"), ("đ", "d")
            ):
                normalized = f"REPLACE({normalized}, '{char}', '{replacement}')"

            for term in q.split():
                query += f" AND {normalized} LIKE ?"
                params.append(f"%{term}%")

        boat_type = qget("type").strip().lower()
        if boat_type:
            query += " AND LOWER(type) = ?"
            params.append(boat_type)

        brand = qget("brand").strip().lower()
        if brand:
            query += " AND LOWER(brand) = ?"
            params.append(brand)

        location = qget("location").strip().lower()
        if location:
            query += " AND (LOWER(location_country) = ? OR LOWER(location_city) LIKE ?)"
            params.extend([location, f"%{location}%"])

        condition = qget("condition").strip().lower()
        if condition:
            query += " AND LOWER(condition) = ?"
            params.append(condition)

        fuel = qget("fuel").strip().lower()
        if fuel:
            query += " AND LOWER(fuel) = ?"
            params.append(fuel)

        drive = qget("drive").strip().lower()
        if drive:
            query += " AND LOWER(drive) = ?"
            params.append(drive)

        seller = qget("seller").strip().lower()
        if seller:
            query += " AND LOWER(seller_type) = ?"
            params.append(seller)

        seller_name = qget("seller_name").strip().lower()
        if seller_name:
            query += " AND LOWER(seller_name) = ?"
            params.append(seller_name)

        cabins = qget("cabins")
        if cabins and cabins.isdigit():
            query += " AND cabins >= ?"
            params.append(int(cabins))

        for key, op in [("price_min", ">="), ("price_max", "<=")]:
            val = qget(key)
            if val:
                try:
                    query += f" AND price {op} ?"
                    params.append(float(val))
                except ValueError:
                    pass

        for key, op in [("year_min", ">="), ("year_max", "<=")]:
            val = qget(key)
            if val and val.isdigit():
                query += f" AND year {op} ?"
                params.append(int(val))

        for key, op in [("length_min", ">="), ("length_max", "<=")]:
            val = qget(key)
            if val:
                try:
                    query += f" AND length {op} ?"
                    params.append(float(val))
                except ValueError:
                    pass

        is_top = qget("is_top").lower()
        if is_top in ("1", "true", "yes"):
            query += " AND is_top = 1"
        elif is_top in ("0", "false", "no"):
            query += " AND is_top = 0"

        if qget("newer_only").lower() in ("1", "true", "yes"):
            query += " AND year >= 2022"

        sort = qget("sort", "newest")
        if sort == "price-low":
            query += " ORDER BY price ASC"
        elif sort == "price-high":
            query += " ORDER BY price DESC"
        elif sort == "year":
            query += " ORDER BY year DESC, id DESC"
        elif sort == "length":
            query += " ORDER BY length DESC, id DESC"
        else:
            query += " ORDER BY year DESC, id DESC"

        cur.execute(query, params)
        boats = [row_to_dict(r) for r in cur.fetchall()]
        conn.close()
        return self._send_json({"count": len(boats), "boats": boats})

    def _handle_create_boat(self):
        ctype = self.headers.get("Content-Type", "")
        data = {}
        saved_image_url = ""

        if "multipart/form-data" in ctype:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length) if length > 0 else b""
            fields, files = parse_multipart_form(ctype, raw_body)
            data.update(fields)
            if "image" in files:
                filename, payload = files["image"]
                if filename and payload and allowed_file(filename):
                    safe_name = f"{datetime.utcnow().strftime('%Y%m%d%H%M%S')}_{sanitize_filename(filename)}"
                    out_path = os.path.join(UPLOAD_FOLDER, safe_name)
                    with open(out_path, "wb") as out_f:
                        out_f.write(payload)
                    saved_image_url = f"assets/images/uploads/{safe_name}"
        else:
            data = self._read_json_body()

        name = (data.get("name") or "").strip()
        brand = (data.get("brand") or "").strip()
        boat_type = (data.get("type") or "motorni").strip().lower()
        location_country = (data.get("location_country") or "slovenija").strip().lower()
        location_city = (data.get("location_city") or "Koper, Slovenija").strip()

        try:
            price = float(data.get("price", 0))
            year = int(data.get("year", 2024))
            length = float(data.get("length", 8.0))
            cabins = int(data.get("cabins") or 0)
        except (TypeError, ValueError):
            return self._send_json({"error": "Cena, letnik, dolžina in kabine morajo biti veljavna števila."}, 400)

        if not name or not brand or price <= 0 or length <= 0:
            return self._send_json({"error": "Izpolni obvezna polja: ime modela, znamka, cena in dolžina."}, 400)

        condition = (data.get("condition") or "rabljeno").strip().lower()
        fuel = (data.get("fuel") or "bencin").strip().lower()
        drive = (data.get("drive") or "outboard").strip().lower()
        seller_type = (data.get("seller_type") or "private").strip().lower()
        is_top = 1 if str(data.get("is_top", "0")).lower() in ("1", "true", "on") else 0
        badge = "TOP" if is_top else ("NOVO" if condition == "novo" else "NOV OGLAS")
        description = (data.get("description") or "").strip()
        contact_email = (data.get("contact_email") or "info@adriaboats.si").strip()
        contact_phone = (data.get("contact_phone") or "").strip()

        image_url = saved_image_url or (data.get("image_url") or "").strip()
        if not image_url:
            default_images = {
                "motorni": "assets/images/colni/BeneteauFlyer.jpg",
                "jadrnica": "assets/images/colni/jadarnica.jpg",
                "jahta": "assets/images/colni/princessv50.jpg",
                "gumenjak": "assets/images/colni/GumenjakMenu.jpg",
                "katamaran": "assets/images/colni/Lagoon42.jpg",
            }
            image_url = default_images.get(boat_type, "assets/images/colni/BeneteauFlyer.jpg")

        fuel_label = {"diesel": "Diesel", "bencin": "Bencin", "electric": "Električni", "sail": "Jadra"}.get(
            fuel, fuel.capitalize()
        )
        spec_summary = f"{length} m · {year} · {fuel_label}"

        conn = get_db()
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO boats (
                name, brand, type, location_country, location_city, price, year, length,
                condition, fuel, drive, cabins, seller_type, is_top, badge, spec_summary,
                photo_count, image_url, description, contact_email, contact_phone, user_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                name, brand, boat_type, location_country, location_city, price, year, length,
                condition, fuel, drive, cabins, seller_type, is_top, badge, spec_summary,
                1, image_url, description, contact_email, contact_phone, self._user_id
            ),
        )
        new_id = cur.lastrowid
        conn.commit()
        cur.execute("SELECT * FROM boats WHERE id = ?", (new_id,))
        created = row_to_dict(cur.fetchone())
        conn.close()
        return self._send_json({"message": "Oglas je bil uspešno objavljen!", "boat": created}, 201)

    def _handle_plan_route(self):
        data = self._read_json_body()
        start = (data.get("start") or "Koper").strip()
        style = (data.get("style") or "day").strip()
        pace = (data.get("pace") or "relaxed").strip()

        routes_db = {
            "Koper": {
                "day": "Koper → Izola → Strunjan (Mesečev zaliv) → Piran → Koper (cca 18 NM)",
                "weekend": "Dan 1: Koper → Piran → Umag · Dan 2: Novigrad → Savudrija → Koper (cca 52 NM)",
                "tour": "Koper → Rovinj → Brioni → Pula → Cres → Koper (cca 165 NM)",
            },
            "Piran": {
                "day": "Piran → Portorož → Savudrija → Kanegra → Piran (cca 16 NM)",
                "weekend": "Dan 1: Piran → Poreč · Dan 2: Vrsar → Limski kanal → Piran (cca 64 NM)",
                "tour": "Piran → Rovinj → Mali Lošinj → Susak → Pula → Piran (cca 185 NM)",
            },
            "Umag": {
                "day": "Umag → Dajla → Novigrad → Karigador → Umag (cca 20 NM)",
                "weekend": "Dan 1: Umag → Rovinj · Dan 2: Brioni → Poreč → Umag (cca 75 NM)",
                "tour": "Umag → Pula → Unije → Mali Lošinj → Silba → Umag (cca 210 NM)",
            },
            "Pula": {
                "day": "Pula → Brioni → Rt Kamenjak (Premantura) → Medulin → Pula (cca 26 NM)",
                "weekend": "Dan 1: Pula → Unije → Susak · Dan 2: Mali Lošinj → Pula (cca 82 NM)",
                "tour": "Pula → Cres → Rab → Pag → Dugi otok → Pula (cca 230 NM)",
            },
            "Rijeka": {
                "day": "Rijeka → Opatija → Mošćenička Draga → Njivice (Krk) → Rijeka (cca 28 NM)",
                "weekend": "Dan 1: Rijeka → Punat (Krk) · Dan 2: Baška → Cres → Rijeka (cca 78 NM)",
                "tour": "Rijeka → Krk → Rab → Lošinj → Ilovik → Rijeka (cca 190 NM)",
            },
            "Zadar": {
                "day": "Zadar → Ugljan (Preko) → Ošljak → Iž → Zadar (cca 24 NM)",
                "weekend": "Dan 1: Zadar → Dugi otok (Sali / Telašćica) · Dan 2: Kornati → Zadar (cca 70 NM)",
                "tour": "Zadar → Kornati → Skradin (Krka) → Primošten → Murter → Zadar (cca 175 NM)",
            },
            "Split": {
                "day": "Split → Šolta (Maslinica) → Drvenik Veli (Plava laguna) → Split (cca 28 NM)",
                "weekend": "Dan 1: Split → Brač (Milna) → Hvar (Pakleni otoci) · Dan 2: Vis → Split (cca 85 NM)",
                "tour": "Split → Hvar → Vis → Korčula → Lastovo → Mljet → Split (cca 240 NM)",
            },
        }

        days_map = {"day": "1 dan", "weekend": "2–3 dni", "tour": "4+ dni"}
        pace_map = {
            "relaxed": "umirjen tempo z več postanki za kopanje",
            "balanced": "uravnotežen tempo plovbe in raziskovanja",
            "active": "aktivnejši tempo z daljšimi dnevnimi etapami",
        }

        itinerary = routes_db.get(start, routes_db["Koper"]).get(style, routes_db["Koper"]["day"])
        return self._send_json({
            "start": start,
            "duration": days_map.get(style, "1 dan"),
            "pace_text": pace_map.get(pace, pace_map["relaxed"]),
            "itinerary": itinerary,
            "checklist": [
                "Preveri vremensko napoved (ARSO / DHMZ) in opozorila za burjo/jugo",
                "Rezerva goriva vsaj 1/3 rezervoarja",
                "VHF kanal 16 vklopljen, dokumenti in vinjeta na krovu",
            ],
        })

    def _serve_static_file(self, url_path: str):
        clean_rel = url_path.lstrip("/") or "index.html"
        safe_path = os.path.normpath(os.path.join(BASE_DIR, clean_rel))
        if not safe_path.startswith(BASE_DIR) or not os.path.isfile(safe_path):
            safe_path = os.path.join(BASE_DIR, "index.html")

        mime_type, _ = mimetypes.guess_type(safe_path)
        if not mime_type:
            mime_type = "application/octet-stream"
        if mime_type.startswith("text/") or mime_type in ("application/javascript", "image/svg+xml"):
            mime_type += "; charset=utf-8"

        with open(safe_path, "rb") as f:
            content = f.read()

        self.send_response(200)
        self.send_header("Content-Type", mime_type)
        self.send_header("Content-Length", str(len(content)))
        self._send_cors_and_session_headers()
        self.end_headers()
        self.wfile.write(content)


def run_server(host="127.0.0.1", port=5000):
    init_db()
    server = ThreadingHTTPServer((host, port), AdriaBoatsRequestHandler)
    print(f"AdriaBoats strežnik teče na http://{host}:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nZaustavitev strežnika...")
        server.server_close()


if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", 5000))
    run_server(host, port)
