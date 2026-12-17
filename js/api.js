(function () {
    const API_BASE = window.location.protocol === 'file:' ? 'http://127.0.0.1:5000' : '';

    function localData() {
        return window.ADRIABOATS_DATA || { boats: [], news: [], nautics_guides: [], marinas: [], services: [] };
    }

    function readLocal(key, fallback) {
        try {
            const value = JSON.parse(localStorage.getItem(key) || 'null');
            return value === null ? fallback : value;
        } catch (_) {
            return fallback;
        }
    }

    function writeLocal(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
    }

    function allLocalBoats() {
        const base = (localData().boats || []).map(b => Object.assign({}, b));
        const added = readLocal('ab_local_boats', []);
        return base.concat(Array.isArray(added) ? added : []);
    }

    function bodyObject(body) {
        if (!body) return {};
        if (body instanceof FormData) {
            const out = {};
            body.forEach((value, key) => {
                if (typeof File !== 'undefined' && value instanceof File) return;
                out[key] = value;
            });
            return out;
        }
        if (typeof body === 'string') {
            try { return JSON.parse(body); } catch (_) { return {}; }
        }
        return body;
    }

    function localBoatList(params) {
        let boats = allLocalBoats();
        const lower = v => String(v || '').toLowerCase();
        const num = v => Number(v || 0);

        const q = lower(params.get('q')).trim();
        if (q) boats = boats.filter(b => lower([b.name,b.brand,b.location_city,b.spec_summary,b.description].join(' ')).includes(q));
        if (params.get('type')) boats = boats.filter(b => lower(b.type) === lower(params.get('type')));
        if (params.get('brand')) boats = boats.filter(b => lower(b.brand) === lower(params.get('brand')));
        if (params.get('location')) boats = boats.filter(b => lower(b.location_country) === lower(params.get('location')) || lower(b.location_city).includes(lower(params.get('location'))));
        if (params.get('condition')) boats = boats.filter(b => lower(b.condition) === lower(params.get('condition')));
        if (params.get('fuel')) boats = boats.filter(b => lower(b.fuel) === lower(params.get('fuel')));
        if (params.get('drive')) boats = boats.filter(b => lower(b.drive) === lower(params.get('drive')));
        if (params.get('seller')) boats = boats.filter(b => lower(b.seller_type) === lower(params.get('seller')));
        if (params.get('seller_name')) boats = boats.filter(b => lower(b.seller_name) === lower(params.get('seller_name')));
        if (params.get('cabins')) boats = boats.filter(b => num(b.cabins) >= num(params.get('cabins')));
        if (params.get('price_min')) boats = boats.filter(b => num(b.price) >= num(params.get('price_min')));
        if (params.get('price_max')) boats = boats.filter(b => num(b.price) <= num(params.get('price_max')));
        if (params.get('year_min')) boats = boats.filter(b => num(b.year) >= num(params.get('year_min')));
        if (params.get('year_max')) boats = boats.filter(b => num(b.year) <= num(params.get('year_max')));
        if (params.get('length_min')) boats = boats.filter(b => num(b.length) >= num(params.get('length_min')));
        if (params.get('length_max')) boats = boats.filter(b => num(b.length) <= num(params.get('length_max')));
        if (params.get('is_top') === '1') boats = boats.filter(b => Number(b.is_top) === 1);
        if (params.get('newer_only') === '1') boats = boats.filter(b => num(b.year) >= 2022);

        const sort = params.get('sort') || 'newest';
        if (sort === 'price-low') boats.sort((a,b) => num(a.price)-num(b.price));
        else if (sort === 'price-high') boats.sort((a,b) => num(b.price)-num(a.price));
        else if (sort === 'year') boats.sort((a,b) => num(b.year)-num(a.year));
        else if (sort === 'length') boats.sort((a,b) => num(b.length)-num(a.length));
        else boats.sort((a,b) => Number(b.id)-Number(a.id));
        return boats;
    }

    async function localApiRequest(path, options = {}) {
        const url = new URL(path, 'http://adriaboats.local');
        const pathname = url.pathname;
        const method = String(options.method || 'GET').toUpperCase();
        const data = localData();
        const payload = bodyObject(options.body);

        if (pathname === '/api/health') return { status:'ok', service:'AdriaBoats local mode', offline:true };

        if (pathname === '/api/stats' && method === 'GET') {
            const boats = allLocalBoats();
            const sellers = new Set(boats.map(b=>b.seller_name).filter(Boolean));
            const verified = new Set(boats.filter(b=>Number(b.seller_verified)===1).map(b=>b.seller_name).filter(Boolean));
            return {
                total_boats:boats.length,
                top_boats:boats.filter(b=>Number(b.is_top)===1).length,
                total_news:(data.news||[]).length,
                total_inquiries:readLocal('ab_local_inquiries',[]).length,
                price_drops:boats.filter(b=>Number(b.old_price)>Number(b.price)).length,
                total_sellers:sellers.size, verified_sellers:verified.size,
                new_this_week:boats.filter(b=>String(b.status||'').includes('NOV')).length, offline:true
            };
        }

        if (pathname === '/api/boats' && method === 'GET') {
            const boats = localBoatList(url.searchParams);
            return { count:boats.length, boats, offline:true };
        }

        if (/^\/api\/boats\/\d+$/.test(pathname) && method === 'GET') {
            const id = Number(pathname.split('/').pop());
            const boat = allLocalBoats().find(b => Number(b.id) === id);
            if (!boat) throw new Error('Oglas ni bil najden.');
            return boat;
        }

        if (pathname === '/api/boats' && method === 'POST') {
            const existing = allLocalBoats();
            const localAdded = readLocal('ab_local_boats', []);
            const nextId = existing.reduce((m,b)=>Math.max(m,Number(b.id)||0),0) + 1;
            const user = readLocal('ab_local_user', null);
            const boat = {
                id:nextId,
                name:payload.name || 'Novo plovilo',
                brand:payload.brand || 'AdriaBoats',
                type:payload.type || 'motorni',
                location_country:payload.location_country || 'slovenija',
                location_city:payload.location_city || 'Slovenija',
                price:Number(payload.price)||0,
                year:Number(payload.year)||2026,
                length:Number(payload.length)||0,
                condition:payload.condition || 'rabljeno',
                fuel:payload.fuel || '', drive:payload.drive || '', cabins:Number(payload.cabins)||0,
                seller_type:payload.seller_type || 'private',
                is_top:Number(payload.is_top)||0,
                badge:Number(payload.is_top) ? 'TOP' : 'NOVO',
                spec_summary:(payload.length||'—')+' m · '+(payload.year||2026),
                photo_count:1,
                image_url:'assets/images/colni/BeneteauFlyer.jpg',
                description:payload.description || 'Oglas, dodan v lokalnem načinu.',
                contact_email:payload.contact_email || (user && user.email) || 'info@adriaboats.si',
                contact_phone:payload.contact_phone || '', user_id:user ? user.id : null,
                created_at:new Date().toISOString(), status:'NOV OGLAS', old_price:null,
                seller_name:(user && user.name) || 'Zasebni prodajalec', seller_verified:0, seller_rating:0, seller_since:2026,
                engine_power:payload.engine_power || '', beam:Number(payload.beam)||0, berths:Number(payload.berths)||0, views:0,
                lat:45.5481, lng:13.7302, gallery_urls:['assets/images/colni/BeneteauFlyer.jpg'], equipment:[]
            };
            localAdded.push(boat);
            writeLocal('ab_local_boats', localAdded);
            return { boat, offline:true };
        }

        if (pathname === '/api/sellers' && method === 'GET') {
            const items = data.sellers || [];
            return { count:items.length, sellers:items, offline:true };
        }

        if (pathname === '/api/saved-searches' && method === 'GET') {
            const items = readLocal('ab_saved_searches', []);
            return { count:items.length, searches:items, offline:true };
        }
        if (pathname === '/api/saved-searches' && method === 'POST') {
            const items = readLocal('ab_saved_searches', []);
            const item = { id:Date.now(), name:payload.name || 'Shranjeno iskanje', query:payload.query || '', created_at:new Date().toISOString() };
            items.unshift(item); writeLocal('ab_saved_searches', items);
            return { search:item, offline:true };
        }
        if (/^\/api\/saved-searches\/\d+$/.test(pathname) && method === 'DELETE') {
            const id = Number(pathname.split('/').pop());
            const items = readLocal('ab_saved_searches', []).filter(x=>Number(x.id)!==id);
            writeLocal('ab_saved_searches', items);
            return { deleted:true, id, offline:true };
        }

        if (pathname === '/api/messages' && method === 'GET') {
            const items = readLocal('ab_messages', []);
            return { count:items.length, messages:items, offline:true };
        }
        if (pathname === '/api/messages' && method === 'POST') {
            const items = readLocal('ab_messages', []);
            const boat = allLocalBoats().find(b=>Number(b.id)===Number(payload.boat_id));
            const now = new Date().toISOString();
            items.unshift({ id:Date.now(), boat_id:Number(payload.boat_id)||null, boat_name:boat?boat.name:'Splošno', boat_image:boat?boat.image_url:'', sender:'seller', text:'Hvala za sporočilo. Oglas je še aktualen. Za ogled se lahko dogovorimo po telefonu ali e-pošti.', created_at:now });
            items.unshift({ id:Date.now()+1, boat_id:Number(payload.boat_id)||null, boat_name:boat?boat.name:'Splošno', boat_image:boat?boat.image_url:'', sender:'user', text:payload.text || '', created_at:now });
            writeLocal('ab_messages', items);
            return { ok:true, offline:true };
        }

        if (pathname === '/api/news' && method === 'GET') return { count:(data.news||[]).length, news:data.news||[], offline:true };
        if (/^\/api\/news\/\d+$/.test(pathname) && method === 'GET') {
            const id = Number(pathname.split('/').pop());
            const item = (data.news||[]).find(n=>Number(n.id)===id);
            if (!item) throw new Error('Novica ni bila najdena.');
            return item;
        }

        if (pathname === '/api/nautics/guides' && method === 'GET') {
            let items = (data.nautics_guides||[]).slice();
            const area = String(url.searchParams.get('area')||'').toLowerCase();
            const q = String(url.searchParams.get('q')||'').toLowerCase();
            if (area) items = items.filter(g=>String(g.area).toLowerCase()===area);
            if (q) items = items.filter(g=>String([g.title,g.excerpt,g.keywords,g.content].join(' ')).toLowerCase().includes(q));
            return { count:items.length, guides:items, offline:true };
        }
        if (pathname === '/api/nautics/marinas' && method === 'GET') return { count:(data.marinas||[]).length, marinas:data.marinas||[], offline:true };
        if (pathname === '/api/nautics/services' && method === 'GET') return { count:(data.services||[]).length, services:data.services||[], offline:true };

        if (pathname === '/api/nautics/plan-route' && method === 'POST') {
            const start = payload.start || 'Koper';
            const paceMap = { relaxed:'Umirjen tempo', balanced:'Uravnotežen tempo', active:'Aktivnejša plovba' };
            const routeMap = {
                Koper:'Koper → Piran → Umag → Novigrad', Piran:'Piran → Savudrija → Umag → Novigrad', Umag:'Umag → Novigrad → Poreč → Rovinj',
                Pula:'Pula → Brioni → Rovinj → Lim', Rijeka:'Rijeka → Krk → Punat → Cres', Zadar:'Zadar → Ugljan → Dugi otok → Kornati', Split:'Split → Šolta → Brač → Hvar'
            };
            const durationMap = { day:'1 dan', weekend:'2–3 dni', tour:'4–7 dni' };
            return { start, duration:durationMap[payload.style]||'2–3 dni', pace_text:paceMap[payload.pace]||paceMap.balanced, itinerary:routeMap[start]||routeMap.Koper, offline:true };
        }

        if (pathname === '/api/inquiries' && method === 'POST') {
            const list = readLocal('ab_local_inquiries', []);
            list.push(Object.assign({ id:Date.now(), created_at:new Date().toISOString() }, payload));
            writeLocal('ab_local_inquiries', list);
            if (payload.boat_id) {
                const boat = allLocalBoats().find(b=>Number(b.id)===Number(payload.boat_id));
                const msgs = readLocal('ab_messages', []);
                const now = new Date().toISOString();
                msgs.unshift({ id:Date.now()+2, boat_id:Number(payload.boat_id), boat_name:boat?boat.name:'Plovilo', boat_image:boat?boat.image_url:'', sender:'seller', text:'Hvala za povpraševanje. Prodajalec je prejel tvoje podatke in se bo oglasil v najkrajšem možnem času.', created_at:now });
                msgs.unshift({ id:Date.now()+1, boat_id:Number(payload.boat_id), boat_name:boat?boat.name:'Plovilo', boat_image:boat?boat.image_url:'', sender:'user', text:payload.message || '', created_at:now });
                writeLocal('ab_messages', msgs);
            }
            return { ok:true, id:list[list.length-1].id, offline:true };
        }

        if (pathname === '/api/favorites' && method === 'GET') {
            const ids = readLocal('ab_favs', []).map(Number);
            return { ids, boats:allLocalBoats().filter(b=>ids.includes(Number(b.id))), offline:true };
        }
        if (pathname === '/api/favorites/toggle' && method === 'POST') {
            const id = Number(payload.boat_id);
            let ids = readLocal('ab_favs', []).map(Number);
            const favorited = !ids.includes(id);
            ids = favorited ? ids.concat(id) : ids.filter(x=>x!==id);
            writeLocal('ab_favs', ids);
            return { favorited, boat_id:id, ids, offline:true };
        }

        if (pathname === '/api/auth/me' && method === 'GET') {
            const user = readLocal('ab_local_user', null);
            return { authenticated:!!user, user, offline:true };
        }
        if (pathname === '/api/auth/logout' && (method === 'POST' || method === 'GET')) {
            writeLocal('ab_local_user', null);
            return { authenticated:false, offline:true };
        }
        if (pathname === '/api/auth/register' && method === 'POST') {
            if (!payload.name || !payload.email || !payload.password) throw new Error('Izpolni vsa obvezna polja.');
            const user = { id:Date.now(), name:payload.name, email:payload.email, role:payload.role||'user', created_at:new Date().toISOString() };
            writeLocal('ab_local_user', user);
            writeLocal('ab_local_login', { email:payload.email, password:payload.password });
            return { authenticated:true, user, offline:true };
        }
        if (pathname === '/api/auth/login' && method === 'POST') {
            const saved = readLocal('ab_local_login', null);
            if (!saved) {
                const user = { id:9001, name:'Lokalni uporabnik', email:payload.email, role:'user', created_at:new Date().toISOString() };
                writeLocal('ab_local_user', user);
                writeLocal('ab_local_login', { email:payload.email, password:payload.password });
                return { authenticated:true, user, offline:true };
            }
            if (saved.email !== payload.email || saved.password !== payload.password) throw new Error('Napačen e-poštni naslov ali geslo.');
            const user = readLocal('ab_local_user', null) || { id:9001, name:'Lokalni uporabnik', email:payload.email, role:'user' };
            writeLocal('ab_local_user', user);
            return { authenticated:true, user, offline:true };
        }

        const noRoute = new Error('NO_LOCAL_ROUTE');
        noRoute.code = 'NO_LOCAL_ROUTE';
        throw noRoute;
    }

    async function apiRequest(path, options = {}) {
        const opts = Object.assign({ credentials: 'include' }, options);
        if (opts.body && !(opts.body instanceof FormData) && typeof opts.body === 'object') {
            opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
            opts.body = JSON.stringify(opts.body);
        }

        try {
            const res = await fetch(API_BASE + path, opts);
            const type = res.headers.get('content-type') || '';
            const data = type.includes('application/json') ? await res.json().catch(() => ({})) : {};

            if (!res.ok) {
                // Live Server / drugi statični strežniki vrnejo 404/405 za /api.
                // V tem primeru stran tiho preklopi na lokalne podatke.
                if (!type.includes('application/json') || res.status === 404 || res.status === 405) {
                    return await localApiRequest(path, options);
                }
                throw new Error(data.error || 'Napaka pri komunikaciji s strežnikom.');
            }
            return data;
        } catch (networkError) {
            try {
                return await localApiRequest(path, options);
            } catch (localError) {
                if (localError && localError.code !== 'NO_LOCAL_ROUTE') throw localError;
                throw networkError;
            }
        }
    }

    function formatPrice(val) {
        const num = Number(val) || 0;
        return '€ ' + num.toLocaleString('sl-SI');
    }

    function showToast(msg, isError = false) {
        let toast = document.getElementById('abToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'abToast';
            toast.className = 'ab-toast';
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        toast.classList.toggle('error', isError);
        toast.classList.add('show');
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => toast.classList.remove('show'), 3600);
    }

    function ensureModalShell() {
        let overlay = document.getElementById('abModalOverlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'abModalOverlay';
            overlay.className = 'ab-modal-overlay';
            overlay.innerHTML = `
                <div class="ab-modal" role="dialog" aria-modal="true">
                    <button type="button" class="ab-modal-close" aria-label="Zapri">&times;</button>
                    <div class="ab-modal-body" id="abModalBody"></div>
                </div>
            `;
            document.body.appendChild(overlay);
            overlay.querySelector('.ab-modal-close').addEventListener('click', closeModal);
            overlay.addEventListener('click', function (e) {
                if (e.target === overlay) closeModal();
            });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal();
            });
        }
        return overlay;
    }

    function openModal(html) {
        const overlay = ensureModalShell();
        overlay.querySelector('#abModalBody').innerHTML = html;
        overlay.classList.add('open');
    }

    function closeModal() {
        const overlay = document.getElementById('abModalOverlay');
        if (overlay) overlay.classList.remove('open');
    }

    // State
    let favoriteIds = new Set();
    let currentUser = null;

    async function syncFavorites() {
        try {
            const data = await apiRequest('/api/favorites');
            favoriteIds = new Set(data.ids || []);
            updateFavoriteUI();
        } catch (e) {
            // Fallback localStorage if offline
            try {
                const saved = JSON.parse(localStorage.getItem('ab_favs') || '[]');
                favoriteIds = new Set(saved);
                updateFavoriteUI();
            } catch (_) {}
        }
    }

    function updateFavoriteUI() {
        document.querySelectorAll('[data-boat-id]').forEach(el => {
            const id = Number(el.dataset.boatId);
            const btn = el.querySelector('.favorite, .listing-heart');
            if (btn) {
                btn.classList.toggle('active', favoriteIds.has(id));
                const icon = btn.querySelector('i');
                if (icon) {
                    icon.className = favoriteIds.has(id) ? 'fa-solid fa-heart' : 'fa-regular fa-heart';
                }
            }
        });
        const headerHeartBtn = document.querySelector('.header-actions .header-icon:nth-child(2)');
        if (headerHeartBtn) {
            let badge = headerHeartBtn.querySelector('.ab-icon-badge');
            if (favoriteIds.size > 0) {
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'ab-icon-badge';
                    headerHeartBtn.appendChild(badge);
                }
                badge.textContent = favoriteIds.size;
            } else if (badge) {
                badge.remove();
            }
        }
    }

    async function toggleFavorite(boatId) {
        const id = Number(boatId);
        try {
            const res = await apiRequest('/api/favorites/toggle', {
                method: 'POST',
                body: { boat_id: id }
            });
            favoriteIds = new Set(res.ids || []);
            localStorage.setItem('ab_favs', JSON.stringify(Array.from(favoriteIds)));
            updateFavoriteUI();
            showToast(res.favorited ? 'Dodano med priljubljene čolne.' : 'Odstranjeno iz priljubljenih.');
        } catch (e) {
            if (favoriteIds.has(id)) favoriteIds.delete(id);
            else favoriteIds.add(id);
            localStorage.setItem('ab_favs', JSON.stringify(Array.from(favoriteIds)));
            updateFavoriteUI();
        }
    }

    // -----------------------------------------------------------------------
    // Modal: Oddaj oglas (Create Boat Listing)
    // -----------------------------------------------------------------------
    function openPostAdModal() {
        openModal(`
            <div class="ab-modal-header">
                <span class="ab-kicker">ADRIABOATS MARKET</span>
                <h2>Oddaj nov oglas za čoln</h2>
                <p>Oglas se neposredno shrani v bazo podatkov in takoj prikaže v katalogu.</p>
            </div>
            <form id="abPostAdForm" class="ab-form" enctype="multipart/form-data">
                <div class="ab-form-grid">
                    <label>
                        <span>Znamka *</span>
                        <input type="text" name="brand" placeholder="npr. Beneteau, Axopar, Jeanneau" required>
                    </label>
                    <label>
                        <span>Model *</span>
                        <input type="text" name="name" placeholder="npr. Flyer 9 Sundeck" required>
                    </label>
                    <label>
                        <span>Vrsta plovila *</span>
                        <select name="type">
                            <option value="motorni">Motorni čoln</option>
                            <option value="jadrnica">Jadrnica</option>
                            <option value="jahta">Jahta</option>
                            <option value="gumenjak">Gumenjak</option>
                            <option value="katamaran">Katamaran</option>
                        </select>
                    </label>
                    <label>
                        <span>Cena (€) *</span>
                        <input type="number" name="price" min="500" step="100" placeholder="145000" required>
                    </label>
                    <label>
                        <span>Letnik *</span>
                        <input type="number" name="year" min="1970" max="2027" value="2024" required>
                    </label>
                    <label>
                        <span>Dolžina (m) *</span>
                        <input type="number" name="length" min="2" max="60" step="0.01" placeholder="9.5" required>
                    </label>
                    <label>
                        <span>Država *</span>
                        <select name="location_country">
                            <option value="slovenija">Slovenija</option>
                            <option value="hrvaska">Hrvaška</option>
                            <option value="italija">Italija</option>
                        </select>
                    </label>
                    <label>
                        <span>Kraj / Marina *</span>
                        <input type="text" name="location_city" placeholder="npr. Koper, Slovenija" required>
                    </label>
                    <label>
                        <span>Stanje</span>
                        <select name="condition">
                            <option value="rabljeno">Rabljeno</option>
                            <option value="novo">Novo</option>
                        </select>
                    </label>
                    <label>
                        <span>Gorivo</span>
                        <select name="fuel">
                            <option value="bencin">Bencin</option>
                            <option value="diesel">Diesel</option>
                            <option value="electric">Električni</option>
                        </select>
                    </label>
                    <label>
                        <span>Pogon</span>
                        <select name="drive">
                            <option value="outboard">Izvenkrmni</option>
                            <option value="inboard">Vgrajeni motor</option>
                            <option value="sail">Jadra</option>
                        </select>
                    </label>
                    <label>
                        <span>Št. kabin</span>
                        <input type="number" name="cabins" min="0" max="12" value="1">
                    </label>
                    <label>
                        <span>Prodajalec</span>
                        <select name="seller_type">
                            <option value="private">Zasebnik</option>
                            <option value="dealer">Trgovec</option>
                        </select>
                    </label>
                    <label>
                        <span>Kontaktna e-pošta</span>
                        <input type="email" name="contact_email" value="${currentUser ? currentUser.email : ''}" placeholder="ime@email.si">
                    </label>
                </div>
                <label class="ab-full">
                    <span>Fotografija plovila (neobvezno — naloži sliko iz računalnika)</span>
                    <input type="file" name="image" accept="image/*">
                </label>
                <label class="ab-full">
                    <span>Opis plovila</span>
                    <textarea name="description" rows="3" placeholder="Oprema, motorizacija, servisna zgodovina ..."></textarea>
                </label>
                <label class="ab-checkbox">
                    <input type="checkbox" name="is_top" value="1">
                    <span>Označi kot TOP izpostavljen oglas</span>
                </label>
                <div class="ab-form-actions">
                    <button type="submit" class="ab-btn-primary">Objavi oglas v bazo</button>
                </div>
            </form>
        `);

        const form = document.getElementById('abPostAdForm');
        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            const btn = form.querySelector('button[type="submit"]');
            btn.disabled = true;
            btn.textContent = 'Shranjujem ...';
            try {
                const fd = new FormData(form);
                await apiRequest('/api/boats', { method: 'POST', body: fd });
                closeModal();
                showToast('Oglas je bil uspešno shranjen v bazo!');
                window.dispatchEvent(new CustomEvent('adriaboats:boats-updated'));
            } catch (err) {
                showToast(err.message, true);
                btn.disabled = false;
                btn.textContent = 'Objavi oglas v bazo';
            }
        });
    }

    // -----------------------------------------------------------------------
    // Modal: Podrobnosti čolna + Povpraševanje prodajalcu
    // -----------------------------------------------------------------------
    async function openBoatDetailModal(boatId) {
        try {
            const boat = await apiRequest('/api/boats/' + boatId);
            const isFav = favoriteIds.has(boat.id);
            openModal(`
                <div class="ab-boat-detail">
                    <div class="ab-detail-photo" style="background-image: url('${boat.image_url}');">
                        ${boat.badge ? `<span class="ab-detail-badge">${boat.badge}</span>` : ''}
                    </div>
                    <div class="ab-detail-content">
                        <div class="ab-detail-top">
                            <div>
                                <small>${boat.brand.toUpperCase()}</small>
                                <h2>${boat.name}</h2>
                                <p class="ab-detail-loc"><i class="fa-solid fa-location-dot"></i> ${boat.location_city}</p>
                            </div>
                            <strong class="ab-detail-price">${formatPrice(boat.price)}</strong>
                        </div>

                        <div class="ab-detail-specs">
                            <div><span>Dolžina</span><strong>${boat.length} m</strong></div>
                            <div><span>Letnik</span><strong>${boat.year}</strong></div>
                            <div><span>Vrsta</span><strong>${boat.type}</strong></div>
                            <div><span>Gorivo</span><strong>${boat.fuel || '—'}</strong></div>
                            <div><span>Kabine</span><strong>${boat.cabins}</strong></div>
                            <div><span>Stanje</span><strong>${boat.condition}</strong></div>
                        </div>

                        <p class="ab-detail-desc">${boat.description || 'Podroben opis plovila je na voljo pri prodajalcu.'}</p>

                        <div class="ab-detail-contact-bar">
                            <span><i class="fa-regular fa-envelope"></i> ${boat.contact_email || 'info@adriaboats.si'}</span>
                            ${boat.contact_phone ? `<span><i class="fa-solid fa-phone"></i> ${boat.contact_phone}</span>` : ''}
                            <div class="ab-detail-actions">
                                <button type="button" class="ab-btn-outline" id="abDetailFavBtn">
                                    <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                                    ${isFav ? 'Shranjeno' : 'Shrani'}
                                </button>
                                <a href="oglas.html?id=${boat.id}" class="ab-btn-primary">Odpri cel oglas</a>
                            </div>
                        </div>

                        <form id="abBoatInquiryForm" class="ab-inquiry-box">
                            <h3>Pošlji povpraševanje prodajalcu</h3>
                            <div class="ab-form-grid">
                                <input type="text" name="name" placeholder="Tvoje ime *" required>
                                <input type="email" name="email" placeholder="Tvoja e-pošta *" required>
                            </div>
                            <textarea name="message" rows="2" placeholder="Pozdravljeni, zanima me ${boat.brand} ${boat.name} ..." required></textarea>
                            <button type="submit" class="ab-btn-primary">Pošlji povpraševanje</button>
                        </form>
                    </div>
                </div>
            `);

            document.getElementById('abDetailFavBtn').addEventListener('click', async function () {
                await toggleFavorite(boat.id);
                const nowFav = favoriteIds.has(boat.id);
                this.innerHTML = `<i class="${nowFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i> ${nowFav ? 'Shranjeno' : 'Shrani med priljubljene'}`;
            });

            document.getElementById('abBoatInquiryForm').addEventListener('submit', async function (e) {
                e.preventDefault();
                const fd = new FormData(this);
                try {
                    await apiRequest('/api/inquiries', {
                        method: 'POST',
                        body: {
                            boat_id: boat.id,
                            name: fd.get('name'),
                            email: fd.get('email'),
                            topic: 'Povpraševanje za ' + boat.brand + ' ' + boat.name,
                            message: fd.get('message')
                        }
                    });
                    closeModal();
                    showToast('Povpraševanje je bilo uspešno poslano prodajalcu!');
                } catch (err) {
                    showToast(err.message, true);
                }
            });
        } catch (err) {
            showToast(err.message, true);
        }
    }

    // -----------------------------------------------------------------------
    // Modal: Priljubljeni čolni
    // -----------------------------------------------------------------------
    async function openFavoritesModal() {
        try {
            const data = await apiRequest('/api/favorites');
            const boats = data.boats || [];
            if (!boats.length) {
                openModal(`
                    <div class="ab-modal-header">
                        <span class="ab-kicker">PRILJUBLJENI</span>
                        <h2>Tvoj seznam priljubljenih čolnov</h2>
                        <p>Trenutno nimaš shranjenega nobenega čolna. Klikni na srček ob oglasu za shranjevanje.</p>
                    </div>
                    <div class="ab-form-actions">
                        <a href="colni.html" class="ab-btn-primary">Razišči čolne</a>
                    </div>
                `);
                return;
            }
            const rows = boats.map(b => `
                <div class="ab-fav-item">
                    <img src="${b.image_url}" alt="${b.name}">
                    <div class="ab-fav-info">
                        <strong>${b.brand} ${b.name}</strong>
                        <span>${b.location_city} · ${b.length} m · ${b.year}</span>
                        <b>${formatPrice(b.price)}</b>
                    </div>
                    <div class="ab-fav-actions">
                        <button type="button" class="ab-btn-outline" data-open-boat="${b.id}">Ogled</button>
                        <button type="button" class="ab-btn-danger" data-remove-fav="${b.id}"><i class="fa-solid fa-trash"></i></button>
                    </div>
                </div>
            `).join('');

            openModal(`
                <div class="ab-modal-header">
                    <span class="ab-kicker">PRILJUBLJENI (${boats.length})</span>
                    <h2>Shranjeni oglasi</h2>
                </div>
                <div class="ab-fav-list">${rows}</div>
            `);

            document.querySelectorAll('[data-open-boat]').forEach(btn => {
                btn.addEventListener('click', () => openBoatDetailModal(btn.dataset.openBoat));
            });
            document.querySelectorAll('[data-remove-fav]').forEach(btn => {
                btn.addEventListener('click', async () => {
                    await toggleFavorite(btn.dataset.removeFav);
                    openFavoritesModal();
                });
            });
        } catch (err) {
            showToast(err.message, true);
        }
    }

    // -----------------------------------------------------------------------
    // Modal: Hitro iskanje po portalu
    // -----------------------------------------------------------------------
    function openQuickSearchModal() {
        openModal(`
            <div class="ab-modal-header">
                <span class="ab-kicker">HITRO ISKANJE</span>
                <h2>Poišči plovilo v bazi</h2>
            </div>
            <form id="abQuickSearchForm" class="ab-form">
                <input type="text" id="abQuickSearchInput" placeholder="Vnesi znamko, model ali kraj (npr. Princess, Koper, Jadrnica)..." autofocus>
                <div id="abQuickSearchResults" class="ab-quick-results"></div>
            </form>
        `);

        const input = document.getElementById('abQuickSearchInput');
        const resultsBox = document.getElementById('abQuickSearchResults');

        async function runSearch() {
            const q = input.value.trim();
            const data = await apiRequest('/api/boats?q=' + encodeURIComponent(q));
            const list = (data.boats || []).slice(0, 6);
            if (!list.length) {
                resultsBox.innerHTML = '<p class="ab-muted">Ni zadetkov za vnesen iskalni niz.</p>';
                return;
            }
            resultsBox.innerHTML = list.map(b => `
                <div class="ab-fav-item" style="cursor:pointer" data-qs-id="${b.id}">
                    <img src="${b.image_url}" alt="${b.name}">
                    <div class="ab-fav-info">
                        <strong>${b.brand} ${b.name}</strong>
                        <span>${b.location_city} · ${b.length} m</span>
                        <b>${formatPrice(b.price)}</b>
                    </div>
                </div>
            `).join('');
            resultsBox.querySelectorAll('[data-qs-id]').forEach(el => {
                el.addEventListener('click', () => openBoatDetailModal(el.dataset.qsId));
            });
        }

        input.addEventListener('input', runSearch);
        runSearch();
    }

    // -----------------------------------------------------------------------
    // Modal: Uporabniški račun (Prijava / Registracija)
    // -----------------------------------------------------------------------
    async function syncUser() {
        try {
            const res = await apiRequest('/api/auth/me');
            currentUser = res.authenticated ? res.user : null;
        } catch (_) {
            currentUser = null;
        }
    }

    async function openAccountModal() {
        await syncUser();
        if (currentUser) {
            openModal(`
                <div class="ab-modal-header">
                    <span class="ab-kicker">UPORABNIŠKI PROFIL</span>
                    <h2>Pozdravljen, ${currentUser.name}</h2>
                    <p>${currentUser.email} · Vloga: <strong>${currentUser.role === 'dealer' ? 'Trgovec' : 'Uporabnik'}</strong></p>
                </div>
                <div class="ab-form-actions" style="justify-content:space-between;">
                    <button type="button" class="ab-btn-primary" id="abUserPostAd">+ Oddaj nov oglas</button>
                    <button type="button" class="ab-btn-outline" id="abUserLogout">Odjava</button>
                </div>
            `);
            document.getElementById('abUserPostAd').addEventListener('click', openPostAdModal);
            document.getElementById('abUserLogout').addEventListener('click', async () => {
                await apiRequest('/api/auth/logout', { method: 'POST' });
                currentUser = null;
                closeModal();
                showToast('Uspešno si se odjavil.');
            });
            return;
        }

        openModal(`
            <div class="ab-modal-header">
                <span class="ab-kicker">ADRIABOATS RAČUN</span>
                <h2>Prijava ali registracija</h2>
                <p>Demo račun: <strong>kapitan@adriaboats.si</strong> / geslo: <strong>morje2026</strong></p>
            </div>
            <div class="ab-auth-tabs">
                <button type="button" class="ab-tab active" data-tab="login">Prijava</button>
                <button type="button" class="ab-tab" data-tab="register">Registracija</button>
            </div>
            <form id="abLoginForm" class="ab-form">
                <label><span>E-pošta</span><input type="email" name="email" value="kapitan@adriaboats.si" required></label>
                <label><span>Geslo</span><input type="password" name="password" value="morje2026" required></label>
                <button type="submit" class="ab-btn-primary">Prijavi se</button>
            </form>
            <form id="abRegisterForm" class="ab-form" style="display:none;">
                <label><span>Ime in priimek</span><input type="text" name="name" placeholder="Tvoje ime" required></label>
                <label><span>E-pošta</span><input type="email" name="email" placeholder="ime@email.si" required></label>
                <label><span>Geslo</span><input type="password" name="password" placeholder="Vsaj 4 znake" required></label>
                <label><span>Vrsta računa</span>
                    <select name="role">
                        <option value="user">Zasebni uporabnik</option>
                        <option value="dealer">Navtični trgovec</option>
                    </select>
                </label>
                <button type="submit" class="ab-btn-primary">Ustvari račun</button>
            </form>
        `);

        const loginForm = document.getElementById('abLoginForm');
        const regForm = document.getElementById('abRegisterForm');
        document.querySelectorAll('.ab-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.ab-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                const isLogin = tab.dataset.tab === 'login';
                loginForm.style.display = isLogin ? 'flex' : 'none';
                regForm.style.display = isLogin ? 'none' : 'flex';
            });
        });

        loginForm.addEventListener('submit', async e => {
            e.preventDefault();
            const fd = new FormData(loginForm);
            try {
                const res = await apiRequest('/api/auth/login', {
                    method: 'POST',
                    body: { email: fd.get('email'), password: fd.get('password') }
                });
                currentUser = res.user;
                closeModal();
                showToast('Dobrodošel nazaj, ' + currentUser.name + '!');
            } catch (err) {
                showToast(err.message, true);
            }
        });

        regForm.addEventListener('submit', async e => {
            e.preventDefault();
            const fd = new FormData(regForm);
            try {
                const res = await apiRequest('/api/auth/register', {
                    method: 'POST',
                    body: {
                        name: fd.get('name'),
                        email: fd.get('email'),
                        password: fd.get('password'),
                        role: fd.get('role')
                    }
                });
                currentUser = res.user;
                closeModal();
                showToast('Račun je bil uspešno ustvarjen!');
            } catch (err) {
                showToast(err.message, true);
            }
        });
    }

    // -----------------------------------------------------------------------
    // Modal: Članek / Vodič / Marina / Servis
    // -----------------------------------------------------------------------
    function openArticleModal(kicker, title, meta, imageUrl, bodyHtml) {
        openModal(`
            <div class="ab-article-modal">
                ${imageUrl ? `<div class="ab-detail-photo" style="background-image:url('${imageUrl}'); height:220px;"></div>` : ''}
                <div class="ab-modal-header" style="margin-top:14px;">
                    <span class="ab-kicker">${kicker}</span>
                    <h2>${title}</h2>
                    ${meta ? `<p class="ab-muted">${meta}</p>` : ''}
                </div>
                <div class="ab-article-body">${bodyHtml}</div>
            </div>
        `);
    }

    // Wire global header actions across all pages
    document.addEventListener('DOMContentLoaded', function () {
        syncFavorites();
        syncUser();

        const headerIcons = document.querySelectorAll('.header-actions .header-icon');
        if (headerIcons[0]) {
            headerIcons[0].title = 'Hitro iskanje';
            headerIcons[0].addEventListener('click', openQuickSearchModal);
        }
        if (headerIcons[1]) {
            headerIcons[1].title = 'Priljubljeni čolni';
            headerIcons[1].addEventListener('click', openFavoritesModal);
        }
        if (headerIcons[2] && headerIcons[2].tagName === 'BUTTON') {
            headerIcons[2].title = 'Uporabniški račun';
            headerIcons[2].addEventListener('click', openAccountModal);
        }

        document.querySelectorAll('.post-ad').forEach(btn => {
            const href = btn.getAttribute('href') || '#';

            // Stari gumbi z # še vedno odprejo modal.
            // Novi gumbi vodijo na celotno stran za oddajo oglasa.
            if (href !== '#') return;

            btn.addEventListener('click', function (e) {
                e.preventDefault();
                openPostAdModal();
            });
        });
    });

    window.AdriaBoatsAPI = {
        request: apiRequest,
        formatPrice,
        showToast,
        openModal,
        closeModal,
        openPostAdModal,
        openBoatDetailModal,
        openFavoritesModal,
        openArticleModal,
        toggleFavorite,
        getFavoriteIds: () => favoriteIds,
        syncFavorites
    };
})();
