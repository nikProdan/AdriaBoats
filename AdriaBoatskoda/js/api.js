(function () {
    const API_BASE = window.location.protocol === 'file:' ? 'http://127.0.0.1:5000' : '';

    async function apiRequest(path, options = {}) {
        const opts = Object.assign({ credentials: 'include' }, options);
        if (opts.body && !(opts.body instanceof FormData) && typeof opts.body === 'object') {
            opts.headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
            opts.body = JSON.stringify(opts.body);
        }
        const res = await fetch(API_BASE + path, opts);
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.error || 'Napaka pri komunikaciji s strežnikom.');
        }
        return data;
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
                            <button type="button" class="ab-btn-outline" id="abDetailFavBtn">
                                <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                                ${isFav ? 'Shranjeno' : 'Shrani med priljubljene'}
                            </button>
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
        if (headerIcons[2]) {
            headerIcons[2].title = 'Uporabniški račun';
            headerIcons[2].addEventListener('click', openAccountModal);
        }

        document.querySelectorAll('.post-ad').forEach(btn => {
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
