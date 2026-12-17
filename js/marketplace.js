(function () {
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

    function allBoats() {
        const data = window.ADRIABOATS_DATA || {};
        const base = Array.isArray(data.boats) ? data.boats : [];
        const added = readLocal('ab_local_boats', []);
        return base.concat(Array.isArray(added) ? added : []);
    }

    function boatById(id) {
        return allBoats().find(b => Number(b.id) === Number(id));
    }

    function formatPrice(value) {
        if (window.AdriaBoatsAPI) return window.AdriaBoatsAPI.formatPrice(value);
        return '€ ' + Number(value || 0).toLocaleString('sl-SI');
    }

    // ------------------------------------------------------------------
    // Primerjava
    // ------------------------------------------------------------------
    function getCompareIds() {
        return readLocal('ab_compare', []).map(Number).filter(Boolean).slice(0, 4);
    }

    function setCompareIds(ids) {
        const clean = [...new Set(ids.map(Number).filter(Boolean))].slice(0, 4);
        writeLocal('ab_compare', clean);
        renderCompareBar();
        document.dispatchEvent(new CustomEvent('adriaboats:compare-updated', { detail: clean }));
        return clean;
    }

    function toggleCompare(id) {
        id = Number(id);
        let ids = getCompareIds();
        if (ids.includes(id)) ids = ids.filter(x => x !== id);
        else {
            if (ids.length >= 4) {
                if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.showToast('Primerjaš lahko največ 4 plovila.', true);
                return ids;
            }
            ids.push(id);
        }
        return setCompareIds(ids);
    }

    function renderCompareBar() {
        let bar = document.getElementById('marketCompareBar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'marketCompareBar';
            bar.className = 'compare-bar';
            document.body.appendChild(bar);
        }

        const ids = getCompareIds();
        const boats = ids.map(boatById).filter(Boolean);
        if (!boats.length) {
            bar.classList.remove('show');
            bar.innerHTML = '';
            return;
        }

        bar.innerHTML = `
            <div class="compare-bar-info">
                <i class="fa-solid fa-code-compare"></i>
                <div><strong>${boats.length} ${boats.length === 1 ? 'plovilo' : 'plovila'}</strong><span>za primerjavo</span></div>
            </div>
            <div class="compare-thumbs">
                ${boats.map(b => `<div class="compare-thumb" style="background-image:url('${b.image_url}')" title="${b.name}"><button type="button" data-remove-compare="${b.id}">×</button></div>`).join('')}
            </div>
            <a href="primerjava.html">Primerjaj <i class="fa-solid fa-arrow-right"></i></a>`;
        bar.classList.add('show');

        bar.querySelectorAll('[data-remove-compare]').forEach(btn => {
            btn.addEventListener('click', () => toggleCompare(btn.dataset.removeCompare));
        });
    }

    // ------------------------------------------------------------------
    // Nedavno ogledano
    // ------------------------------------------------------------------
    function recordViewed(id) {
        id = Number(id);
        if (!id) return;
        let ids = readLocal('ab_recently_viewed', []).map(Number).filter(Boolean);
        ids = [id].concat(ids.filter(x => x !== id)).slice(0, 8);
        writeLocal('ab_recently_viewed', ids);
    }

    function getRecentBoats(limit = 4) {
        return readLocal('ab_recently_viewed', [])
            .map(boatById)
            .filter(Boolean)
            .slice(0, limit);
    }

    function recentCard(b) {
        return `
            <a class="recent-card" href="oglas.html?id=${b.id}">
                <div class="recent-card-image" style="background-image:url('${b.image_url}')"></div>
                <div class="recent-card-copy">
                    <small>${String(b.brand || '').toUpperCase()}</small>
                    <strong>${b.name}</strong>
                    <span>${formatPrice(b.price)} · ${b.location_city}</span>
                </div>
            </a>`;
    }

    // ------------------------------------------------------------------
    // Header - števec priljubljenih, sporočila, mini meni
    // ------------------------------------------------------------------
    async function enhanceHeader() {
        const actions = document.querySelector('.header-actions');
        if (!actions || actions.dataset.marketEnhanced) return;
        actions.dataset.marketEnhanced = '1';

        const icons = Array.from(actions.querySelectorAll('.header-icon'));
        const heart = icons.find(x => x.querySelector('.fa-heart'));
        const account = actions.querySelector('.account-link') || icons.find(x => x.querySelector('.fa-user'));

        if (heart) {
            heart.style.position = 'relative';
            let badge = document.createElement('span');
            badge.className = 'header-badge';
            badge.style.display = 'none';
            heart.appendChild(badge);
            heart.addEventListener('click', function (e) {
                // obstoječi api modal lahko ostane; Alt/Meta nista potrebna
                if (heart.tagName === 'A') return;
            });

            try {
                const fav = await window.AdriaBoatsAPI.request('/api/favorites');
                const count = (fav.ids || []).length;
                badge.textContent = count;
                badge.style.display = count ? '' : 'none';
            } catch (_) {}
        }

        // Sporočila - dodamo pred račun.
        if (account && !actions.querySelector('.market-message-link')) {
            const msg = document.createElement('a');
            msg.className = 'header-icon market-message-link';
            msg.href = 'sporocila.html';
            msg.title = 'Sporočila';
            msg.innerHTML = '<i class="fa-regular fa-comment-dots"></i><span class="header-badge" style="display:none"></span>';
            account.parentNode.insertBefore(msg, account);
            try {
                const result = await window.AdriaBoatsAPI.request('/api/messages');
                const count = (result.messages || []).filter(x => x.sender === 'seller').length;
                const badge = msg.querySelector('.header-badge');
                badge.textContent = Math.min(count, 9);
                badge.style.display = count ? '' : 'none';
            } catch (_) {}
        }

        if (account && !account.closest('.market-account-wrap')) {
            const wrap = document.createElement('div');
            wrap.className = 'market-account-wrap';
            account.parentNode.insertBefore(wrap, account);
            wrap.appendChild(account);

            let me = { authenticated:false, user:null };
            try { me = await window.AdriaBoatsAPI.request('/api/auth/me'); } catch (_) {}

            const menu = document.createElement('div');
            menu.className = 'market-user-menu';
            const name = me.authenticated && me.user ? me.user.name : 'Moj AdriaBoats';
            const email = me.authenticated && me.user ? me.user.email : 'Prijava ali registracija';
            menu.innerHTML = `
                <div class="market-user-head"><strong>${name}</strong><span>${email}</span></div>
                <a href="racun.html"><i class="fa-regular fa-user"></i> Moj profil</a>
                <a href="racun.html#favorites"><i class="fa-regular fa-heart"></i> Priljubljeni</a>
                <a href="racun.html#searches"><i class="fa-regular fa-bookmark"></i> Shranjena iskanja</a>
                <a href="sporocila.html"><i class="fa-regular fa-comment-dots"></i> Sporočila</a>
                <a href="oddaj-oglas.html"><i class="fa-solid fa-plus"></i> Oddaj oglas</a>`;
            wrap.appendChild(menu);

            account.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                wrap.classList.toggle('open');
            });
            document.addEventListener('click', () => wrap.classList.remove('open'));
            menu.addEventListener('click', e => e.stopPropagation());
        }
    }

    function homeFreshCard(b, badgeText) {
        const old = Number(b.old_price) > Number(b.price)
            ? `<del>${formatPrice(b.old_price)}</del>`
            : '';
        const badge = badgeText || b.status || (b.is_top ? 'TOP OGLAS' : 'OGLAS');
        return `
            <article class="fresh-card reveal" data-home-boat="${b.id}">
                <a href="oglas.html?id=${b.id}">
                    <div class="fresh-photo" style="background-image:url('${b.image_url}')">
                        <span class="fresh-badge">${badge}</span>
                        <button class="market-card-heart" type="button" data-home-favorite="${b.id}" aria-label="Shrani oglas"><i class="fa-regular fa-heart"></i></button>
                    </div>
                </a>
                <div class="fresh-info">
                    <small>${String(b.brand || '').toUpperCase()} ${Number(b.seller_verified) === 1 ? '<i class="fa-solid fa-circle-check"></i>' : ''}</small>
                    <h3>${b.name}</h3>
                    <div class="fresh-meta"><span>${b.length} m</span><span>·</span><span>${b.year}</span><span>·</span><span>${b.location_city}</span></div>
                    <div class="fresh-bottom">
                        <strong class="fresh-price">${old}${formatPrice(b.price)}</strong>
                        <div class="fresh-actions"><button type="button" data-home-compare="${b.id}" title="Primerjaj"><i class="fa-solid fa-code-compare"></i></button><a href="oglas.html?id=${b.id}">Podrobnosti →</a></div>
                    </div>
                </div>
            </article>`;
    }

    function bindHomeMarketActions(root) {
        root.querySelectorAll('[data-home-favorite]').forEach(btn => {
            const id = Number(btn.dataset.homeFavorite);
            const active = window.AdriaBoatsAPI && window.AdriaBoatsAPI.getFavoriteIds().has(id);
            btn.classList.toggle('active', !!active);
            btn.innerHTML = `<i class="${active ? 'fa-solid' : 'fa-regular'} fa-heart"></i>`;
            btn.addEventListener('click', async function (event) {
                event.preventDefault();
                event.stopPropagation();
                await window.AdriaBoatsAPI.toggleFavorite(id);
                const on = window.AdriaBoatsAPI.getFavoriteIds().has(id);
                btn.classList.toggle('active', on);
                btn.innerHTML = `<i class="${on ? 'fa-solid' : 'fa-regular'} fa-heart"></i>`;
                document.dispatchEvent(new CustomEvent('adriaboats:favorites-updated'));
            });
        });

        root.querySelectorAll('[data-home-compare]').forEach(btn => {
            const id = Number(btn.dataset.homeCompare);
            const setState = function () {
                const on = getCompareIds().includes(id);
                btn.classList.toggle('active', on);
                btn.title = on ? 'Odstrani iz primerjave' : 'Primerjaj';
            };
            setState();
            btn.addEventListener('click', function (event) {
                event.preventDefault();
                event.stopPropagation();
                toggleCompare(id);
                setState();
            });
        });
    }

    async function renderHomepageExtras() {
        const fresh = document.getElementById('fresh');
        if (!fresh || document.querySelector('.market-live-section')) return;

        let boats = [];
        let stats = {};
        let sellers = [];

        try {
            const results = await Promise.all([
                window.AdriaBoatsAPI.request('/api/boats?sort=newest'),
                window.AdriaBoatsAPI.request('/api/stats'),
                window.AdriaBoatsAPI.request('/api/sellers')
            ]);
            boats = results[0].boats || [];
            stats = results[1] || {};
            sellers = results[2].sellers || [];
        } catch (_) {
            boats = allBoats().slice().sort((a,b) => Number(b.id) - Number(a.id));
        }

        // Domača stran naj pokaže precej več dejanskega trga.
        const freshGrid = fresh.querySelector('.fresh-grid');
        if (freshGrid && boats.length) {
            const newest = boats.slice(0, 12);
            freshGrid.innerHTML = newest.map(b => homeFreshCard(b, Number(b.id) >= Math.max(...boats.map(x => Number(x.id))) - 7 ? 'PRAVKAR DODANO' : (b.status || 'NOV OGLAS'))).join('');
            bindHomeMarketActions(freshGrid);
        }

        const brandList = document.querySelector('.brand-list');
        if (brandList && boats.length) {
            const counts = {};
            boats.forEach(b => { if (b.brand) counts[b.brand] = (counts[b.brand] || 0) + 1; });
            const brands = Object.entries(counts).sort((a,b) => b[1] - a[1] || a[0].localeCompare(b[0], 'sl')).slice(0, 22);
            brandList.innerHTML = brands.map(([name,count]) => `<a class="brand-pill" href="colni.html?brand=${encodeURIComponent(name)}"><span>${name}</span><small>${count}</small></a>`).join('');
        }

        const deals = boats
            .filter(b => Number(b.old_price) > Number(b.price) || String(b.status || '').toLowerCase().includes('zniž'))
            .sort((a,b) => ((Number(b.old_price)-Number(b.price)) - (Number(a.old_price)-Number(a.price))))
            .slice(0, 6);

        if (deals.length) {
            const section = document.createElement('section');
            section.className = 'market-deals-section section reveal';
            section.innerHTML = `
                <div class="section-title row-title">
                    <div><p class="market-kicker">PRILOŽNOSTI</p><h2>Cena znižana</h2><p>Oglasi, kjer se je cena pred kratkim spremenila.</p></div>
                    <div class="title-right"><a href="colni.html?sort=price_asc">Preveri ponudbo →</a></div>
                </div>
                <div class="market-deals-grid">${deals.map(b => homeFreshCard(b, 'CENA ZNIŽANA')).join('')}</div>`;
            fresh.insertAdjacentElement('afterend', section);
            bindHomeMarketActions(section);
        }

        const live = document.createElement('section');
        live.className = 'market-live-section reveal';
        live.innerHTML = `
            <div class="section">
                <div class="section-title row-title">
                    <div><p class="market-kicker">TRG V ŽIVO</p><h2>Danes na AdriaBoats</h2><p>Hiter pogled na trenutno ponudbo in aktivnosti portala.</p></div>
                    <div class="title-right"><a href="colni.html">Odpri trg →</a></div>
                </div>
                <div class="market-live-grid" id="marketLiveGrid">
                    <div class="market-live-card"><i class="fa-solid fa-ship"></i><div><strong>${stats.total_boats ?? boats.length}</strong><span>aktivnih oglasov</span></div></div>
                    <div class="market-live-card"><i class="fa-solid fa-sparkles"></i><div><strong>${stats.new_this_week ?? Math.min(12, boats.length)}</strong><span>novih ta teden</span></div></div>
                    <div class="market-live-card"><i class="fa-solid fa-arrow-trend-down"></i><div><strong>${stats.price_drops ?? deals.length}</strong><span>znižanih cen</span></div></div>
                    <div class="market-live-card"><i class="fa-solid fa-circle-check"></i><div><strong>${stats.verified_sellers ?? sellers.filter(s => Number(s.verified) === 1).length}</strong><span>preverjenih prodajalcev</span></div></div>
                </div>
            </div>`;
        (document.querySelector('.market-deals-section') || fresh).insertAdjacentElement('afterend', live);

        if (sellers.length) {
            const sellerSec = document.createElement('section');
            sellerSec.className = 'market-sellers-section section reveal';
            const best = sellers.slice().sort((a,b) => Number(b.verified)-Number(a.verified) || Number(b.active_ads)-Number(a.active_ads)).slice(0, 6);
            sellerSec.innerHTML = `
                <div class="section-title row-title">
                    <div><p class="market-kicker">ZAUPANJE</p><h2>Preverjeni prodajalci</h2><p>Partnerji z aktivno ponudbo in preverjenimi kontaktnimi podatki.</p></div>
                    <div class="title-right"><a href="colni.html">Vsi oglasi →</a></div>
                </div>
                <div class="market-seller-grid">
                    ${best.map(s => {
                        const initials = String(s.name || 'AB').split(/\s+/).slice(0,2).map(x => x[0]).join('').toUpperCase();
                        return `<a class="market-seller-card" href="prodajalec.html?name=${encodeURIComponent(s.name)}">
                            <div class="market-seller-avatar">${initials}</div>
                            <div class="market-seller-copy"><small>${Number(s.verified) === 1 ? '<i class="fa-solid fa-circle-check"></i> PREVERJEN PARTNER' : 'PRODAJALEC'}</small><strong>${s.name}</strong><span>${s.location || 'Jadran'} · ${s.active_ads || 0} oglasov</span></div>
                            <div class="market-seller-rating"><i class="fa-solid fa-star"></i>${Number(s.rating || 0).toFixed(1)}</div>
                        </a>`;
                    }).join('')}
                </div>`;
            live.insertAdjacentElement('afterend', sellerSec);
        }

        const recent = getRecentBoats(6);
        if (recent.length) {
            const sec = document.createElement('section');
            sec.className = 'recent-section section reveal';
            sec.innerHTML = `
                <div class="section-title row-title">
                    <div><p class="market-kicker">ZATE</p><h2>Nedavno ogledano</h2><p>Hitro nazaj do plovil, ki si jih že odprl.</p></div>
                    <div class="title-right"><a href="racun.html#recent">Moj AdriaBoats →</a></div>
                </div>
                <div class="recent-grid">${recent.map(recentCard).join('')}</div>`;
            (document.querySelector('.market-sellers-section') || live).insertAdjacentElement('afterend', sec);
        }
    }

    function updateFavoriteBadges() {
        const count = window.AdriaBoatsAPI ? window.AdriaBoatsAPI.getFavoriteIds().size : 0;
        document.querySelectorAll('.header-actions .fa-heart').forEach(icon => {
            const btn = icon.closest('.header-icon');
            const badge = btn && btn.querySelector('.header-badge');
            if (badge) { badge.textContent = count; badge.style.display = count ? '' : 'none'; }
        });
    }

    document.addEventListener('DOMContentLoaded', function () {
        enhanceHeader();
        renderCompareBar();
        renderHomepageExtras();

        const page = document.body.dataset.page;
        if (page === 'boat-detail') {
            const id = Number(new URLSearchParams(location.search).get('id'));
            recordViewed(id);
        }

        document.addEventListener('adriaboats:favorites-updated', updateFavoriteBadges);
    });

    window.AdriaboatsMarket = {
        allBoats,
        boatById,
        formatPrice,
        getCompareIds,
        setCompareIds,
        toggleCompare,
        renderCompareBar,
        recordViewed,
        getRecentBoats,
        readLocal,
        writeLocal,
        recentCard
    };
})();
