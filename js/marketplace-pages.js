document.addEventListener('DOMContentLoaded', function () {
    const page = document.body.dataset.page;
    if (!window.AdriaboatsMarket || !window.AdriaBoatsAPI) return;

    const market = window.AdriaboatsMarket;
    const api = window.AdriaBoatsAPI;

    function price(v) { return api.formatPrice(v); }

    function card(b) {
        return `
            <a class="fresh-card" href="oglas.html?id=${b.id}">
                <div class="fresh-photo" style="background-image:url('${b.image_url}')"><span>${b.status || b.badge || 'OGLAS'}</span></div>
                <div class="fresh-copy"><small>${String(b.brand || '').toUpperCase()}</small><h3>${b.name}</h3><p>${b.year} · ${b.length} m · ${b.location_city}</p><strong>${price(b.price)}</strong></div>
            </a>`;
    }


    // ------------------------------------------------------------
    // PRIMERJAVA
    // ------------------------------------------------------------
    if (page === 'compare') {
        const wrap = document.getElementById('compareTableWrap');
        const countText = document.getElementById('compareCountText');
        const suggestions = document.getElementById('compareSuggestions');

        function render() {
            const ids = market.getCompareIds();
            const boats = ids.map(market.boatById).filter(Boolean);
            countText.textContent = boats.length
                ? `${boats.length} ${boats.length === 1 ? 'plovilo' : 'plovila'} v primerjavi.`
                : 'Nimaš še izbranih plovil.';

            if (!boats.length) {
                wrap.innerHTML = `<div style="padding:65px 25px;text-align:center;color:#718795"><i class="fa-solid fa-code-compare" style="font-size:36px;color:#0a8fc7"></i><h2 style="color:#17394f">Dodaj plovila iz kataloga</h2><p>Na kartici čolna klikni »Primerjaj«. Izbereš lahko do štiri.</p><a class="ab-page-button" href="colni.html" style="display:inline-block;margin-top:12px">Odpri katalog</a></div>`;
                suggestions.innerHTML = market.allBoats().slice(0, 4).map(card).join('');
                return;
            }

            const rows = [
                ['Cena', b => Number(b.old_price) > Number(b.price) ? `<span class="old-price">${price(b.old_price)}</span><strong>${price(b.price)}</strong>` : `<strong>${price(b.price)}</strong>`],
                ['Letnik', b => b.year],
                ['Dolžina', b => b.length + ' m'],
                ['Širina', b => (b.beam || '—') + (b.beam ? ' m' : '')],
                ['Motor', b => b.engine_power || '—'],
                ['Gorivo', b => b.fuel || '—'],
                ['Pogon', b => b.drive || '—'],
                ['Kabine', b => b.cabins || 0],
                ['Ležišča', b => b.berths || 0],
                ['Stanje', b => b.condition || '—'],
                ['Lokacija', b => b.location_city || '—'],
                ['Prodajalec', b => `${b.seller_name || 'Prodajalec'}${Number(b.seller_verified) === 1 ? ' ✓' : ''}`],
                ['Ocena prodajalca', b => Number(b.seller_rating) ? b.seller_rating + ' / 5' : '—'],
                ['Status', b => b.status || b.badge || 'Aktiven'],
                ['Oprema', b => (b.equipment || []).slice(0, 5).join(', ') || '—'],
            ];

            wrap.innerHTML = `
                <table class="compare-table">
                    <thead><tr><th>Podatek</th>${boats.map(b => `<th class="compare-boat-head"><div class="compare-boat-image" style="background-image:url('${b.image_url}')"></div><small>${String(b.brand).toUpperCase()}</small><strong>${b.name}</strong><b>${price(b.price)}</b><br><a href="oglas.html?id=${b.id}" style="font-size:8px;color:#078bc7">Odpri oglas →</a><br><button class="compare-remove" data-remove="${b.id}" type="button">Odstrani</button></th>`).join('')}</tr></thead>
                    <tbody>${rows.map(row => `<tr><td>${row[0]}</td>${boats.map(b => `<td>${row[1](b)}</td>`).join('')}</tr>`).join('')}</tbody>
                </table>`;

            wrap.querySelectorAll('[data-remove]').forEach(btn => {
                btn.addEventListener('click', function () {
                    market.toggleCompare(btn.dataset.remove);
                    render();
                });
            });

            const types = new Set(boats.map(b => b.type));
            suggestions.innerHTML = market.allBoats()
                .filter(b => !ids.includes(Number(b.id)) && types.has(b.type))
                .slice(0, 4).map(card).join('');
        }

        render();
        document.addEventListener('adriaboats:compare-updated', render);
    }


    // ------------------------------------------------------------
    // PRODAJALEC
    // ------------------------------------------------------------
    if (page === 'seller') {
        const name = new URLSearchParams(location.search).get('name') || '';

        Promise.all([
            api.request('/api/sellers'),
            api.request('/api/boats?seller_name=' + encodeURIComponent(name))
        ]).then(function (results) {
            const sellers = results[0].sellers || [];
            let boats = results[1].boats || [];
            let seller = sellers.find(s => String(s.name).toLowerCase() === name.toLowerCase());

            if (!seller && boats[0]) {
                const b = boats[0];
                seller = {
                    name:b.seller_name, type:b.seller_type, email:b.contact_email, phone:b.contact_phone,
                    verified:b.seller_verified, rating:b.seller_rating, since:b.seller_since,
                    active_ads:boats.length, location:b.location_city
                };
            }

            if (!seller) {
                seller = sellers[0] || { name:'AdriaBoats prodajalec', active_ads:0, since:2026, rating:0, location:'Jadran' };
                boats = market.allBoats().filter(b => b.seller_name === seller.name);
            }

            const initials = String(seller.name).split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
            document.title = seller.name + ' | AdriaBoats';
            document.getElementById('sellerPageAvatar').textContent = initials;
            document.getElementById('sellerPageName').innerHTML = seller.name + (Number(seller.verified) === 1 ? ' <i class="fa-solid fa-circle-check" style="font-size:17px;color:#67dcce"></i>' : '');
            document.getElementById('sellerPageSub').textContent = `${seller.location || 'Jadran'} · ${seller.type === 'dealer' ? 'navtični trgovec' : 'zasebni prodajalec'}`;
            document.getElementById('sellerPageRating').textContent = Number(seller.rating) ? seller.rating : '—';
            document.getElementById('sellerPageAds').textContent = boats.length || seller.active_ads || 0;
            document.getElementById('sellerPageSince').textContent = seller.since || 2026;
            document.getElementById('sellerAboutTitle').textContent = Number(seller.verified) === 1 ? 'Preverjen partner za nakup plovila.' : 'Zasebna ponudba na AdriaBoats.';
            document.getElementById('sellerAboutText').textContent = Number(seller.verified) === 1
                ? 'Prodajalec ima preverjene kontaktne podatke, aktivne oglase in zgodovino na AdriaBoats. Pred ogledom se lahko dogovoriš neposredno po telefonu ali e-pošti.'
                : 'Zasebni prodajalec uporablja AdriaBoats za neposredno prodajo svojega plovila.';
            document.getElementById('sellerContactList').innerHTML = `<div><i class="fa-solid fa-location-dot"></i> ${seller.location || 'Jadran'}</div><div><i class="fa-solid fa-phone"></i> ${seller.phone || 'Po dogovoru'}</div><div><i class="fa-solid fa-envelope"></i> ${seller.email || 'info@adriaboats.si'}</div>`;
            document.getElementById('sellerBoats').innerHTML = boats.length ? boats.map(card).join('') : '<p style="color:#718694">Trenutno ni aktivnih oglasov.</p>';
        }).catch(function () {
            document.getElementById('sellerBoats').innerHTML = '<p>Podatkov prodajalca ni bilo mogoče naložiti.</p>';
        });
    }


    // ------------------------------------------------------------
    // SPOROČILA
    // ------------------------------------------------------------
    if (page === 'messages') {
        const listEl = document.getElementById('threadList');
        const countEl = document.getElementById('threadCount');
        const chatTitle = document.getElementById('chatTitle');
        const chatMeta = document.getElementById('chatMeta');
        const chatMessages = document.getElementById('chatMessages');
        const chatBoatLink = document.getElementById('chatBoatLink');
        const form = document.getElementById('chatForm');
        const input = document.getElementById('chatInput');
        const wantedBoat = Number(new URLSearchParams(location.search).get('boat')) || null;
        let messages = [];
        let currentBoatId = wantedBoat;

        function groupThreads() {
            const map = new Map();
            messages.forEach(m => {
                const key = Number(m.boat_id || 0);
                if (!map.has(key)) map.set(key, []);
                map.get(key).push(m);
            });
            return [...map.entries()].map(([boatId, items]) => ({ boatId, items:items.sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))) }));
        }

        function renderThreads() {
            const threads = groupThreads();
            countEl.textContent = `${threads.length} ${threads.length === 1 ? 'pogovor' : 'pogovorov'}`;

            if (!threads.length) {
                listEl.innerHTML = '<div style="padding:25px;color:#84949e;font-size:10px">Še nimaš sporočil. Odpri oglas in pošlji povpraševanje prodajalcu.</div>';
                if (wantedBoat) openThread(wantedBoat);
                return;
            }

            listEl.innerHTML = threads.map(t => {
                const boat = market.boatById(t.boatId);
                const last = t.items[t.items.length - 1];
                return `<div class="thread-item ${Number(currentBoatId) === Number(t.boatId) ? 'active' : ''}" data-thread="${t.boatId}"><div class="thread-thumb" style="background-image:url('${boat ? boat.image_url : (last.boat_image || '')}')"></div><div class="thread-copy"><strong>${boat ? boat.name : (last.boat_name || 'Splošno')}</strong><span>${last.text}</span></div></div>`;
            }).join('');

            listEl.querySelectorAll('[data-thread]').forEach(item => item.addEventListener('click', () => openThread(Number(item.dataset.thread))));
            if (!currentBoatId && threads[0]) openThread(threads[0].boatId);
        }

        function openThread(boatId) {
            currentBoatId = Number(boatId);
            const boat = market.boatById(currentBoatId);
            const thread = messages.filter(m => Number(m.boat_id) === currentBoatId).sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
            chatTitle.textContent = boat ? boat.name : 'Pogovor s prodajalcem';
            chatMeta.textContent = boat ? `${boat.seller_name || 'Prodajalec'} · ${boat.location_city}` : 'AdriaBoats';
            chatBoatLink.href = boat ? `oglas.html?id=${boat.id}` : 'colni.html';
            chatMessages.innerHTML = thread.length ? thread.map(m => `<div class="chat-bubble ${m.sender === 'seller' ? 'seller' : 'user'}">${m.text}<small>${new Date(m.created_at).toLocaleString('sl-SI')}</small></div>`).join('') : '<div style="margin:auto;text-align:center;color:#84959f"><p>Začni pogovor s prodajalcem tega plovila.</p></div>';
            chatMessages.scrollTop = chatMessages.scrollHeight;
            listEl.querySelectorAll('.thread-item').forEach(item => item.classList.toggle('active', Number(item.dataset.thread) === currentBoatId));
        }

        async function reload() {
            try {
                const res = await api.request('/api/messages');
                messages = res.messages || [];
                renderThreads();
                if (currentBoatId) openThread(currentBoatId);
            } catch (_) {
                messages = market.readLocal('ab_messages', []);
                renderThreads();
            }
        }

        form.addEventListener('submit', async function (event) {
            event.preventDefault();
            const text = input.value.trim();
            if (!text || !currentBoatId) return;
            input.value = '';
            try {
                await api.request('/api/messages', { method:'POST', body:{ boat_id:currentBoatId, text } });
                await reload();
            } catch (err) {
                api.showToast(err.message, true);
            }
        });

        reload();
    }
});
