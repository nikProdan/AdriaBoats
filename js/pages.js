document.addEventListener('DOMContentLoaded', function () {

    const page = document.body.dataset.page || '';
    const data = window.ADRIABOATS_DATA || {};

    function queryId() {
        const params = new URLSearchParams(window.location.search);
        return Number(params.get('id')) || 1;
    }

    async function getApi(path, fallback) {
        if (window.AdriaBoatsAPI) {
            try {
                return await window.AdriaBoatsAPI.request(path);
            } catch (_) {}
        }
        return fallback;
    }

    function allFallbackBoats() {
        const boats = Array.isArray(data.boats) ? data.boats.slice() : [];
        try {
            const local = JSON.parse(localStorage.getItem('ab_local_boats') || '[]');
            if (Array.isArray(local)) {
                local.forEach(function (boat) {
                    if (!boats.some(existing => Number(existing.id) === Number(boat.id))) boats.push(boat);
                });
            }
        } catch (_) {}
        return boats;
    }

    function euro(value) {
        return '€ ' + Number(value || 0).toLocaleString('sl-SI');
    }

    function boatType(type) {
        const names = {
            motorni: 'Motorni čoln',
            jadrnica: 'Jadrnica',
            jahta: 'Jahta',
            gumenjak: 'Gumenjak',
            katamaran: 'Katamaran'
        };
        return names[type] || type || 'Plovilo';
    }

    function freshBoatCard(b) {
        return `
            <article class="fresh-card reveal visible">
                <a href="oglas.html?id=${b.id}">
                    <div class="fresh-photo" style="background-image:url('${b.image_url}')">
                        <span class="fresh-badge">${b.badge || (b.condition === 'novo' ? 'NOVO' : 'OGLAS')}</span>
                    </div>
                </a>
                <div class="fresh-info">
                    <small>${String(b.brand || '').toUpperCase()}</small>
                    <h3>${b.name}</h3>
                    <div class="fresh-meta"><span>${b.length} m</span><span>·</span><span>${b.year}</span><span>·</span><span>${boatType(b.type)}</span></div>
                    <div class="fresh-bottom"><strong class="fresh-price">${euro(b.price)}</strong><a href="oglas.html?id=${b.id}">Podrobnosti →</a></div>
                </div>
            </article>
        `;
    }


    // ------------------------------------------------------------------
    // VSI NAVTIČNI VODIČI
    // ------------------------------------------------------------------
    if (page === 'guides-list') {
        const grid = document.getElementById('guidesPageGrid');
        const search = document.getElementById('guidesSearch');
        const area = document.getElementById('guidesArea');
        const count = document.getElementById('guidesCount');
        let allGuides = [];

        function renderGuides() {
            if (!grid) return;
            const q = String(search && search.value || '').trim().toLowerCase();
            const selected = String(area && area.value || '').toLowerCase();
            const items = allGuides.filter(function (g) {
                const matchesArea = !selected || String(g.area).toLowerCase() === selected;
                const hay = String([g.title,g.excerpt,g.keywords,g.category_label].join(' ')).toLowerCase();
                return matchesArea && (!q || hay.includes(q));
            });

            if (count) count.textContent = items.length;
            grid.innerHTML = items.length ? items.map(function (g, index) {
                return `
                    <a class="guide-library-card reveal visible" href="vodic.html?id=${g.id}">
                        <div class="guide-library-image" style="background-image:url('${g.image_url}')">
                            <span>${g.category_label}</span>
                            <b>${String(index + 1).padStart(2,'0')}</b>
                        </div>
                        <div class="guide-library-copy">
                            <small>${g.read_time} BRANJA</small>
                            <h2>${g.title}</h2>
                            <p>${g.excerpt}</p>
                            <div><span>Odpri vodič</span><i class="fa-solid fa-arrow-right"></i></div>
                        </div>
                    </a>`;
            }).join('') : '<div class="guide-library-empty"><i class="fa-regular fa-compass"></i><h3>Ni zadetkov.</h3><p>Poskusi z drugo kategorijo ali drugim iskalnim izrazom.</p></div>';
        }

        getApi('/api/nautics/guides', { guides:data.nautics_guides || [] }).then(function (res) {
            const apiGuides = res.guides || [];
            // lokalna različica ima dodatne sekcije/checkliste, zato jih ohranimo tudi ob zagnanem backendu
            allGuides = apiGuides.map(function (g) {
                const local = (data.nautics_guides || []).find(x => Number(x.id) === Number(g.id)) || {};
                return Object.assign({}, g, local);
            });
            if (!allGuides.length) allGuides = data.nautics_guides || [];
            renderGuides();
        });

        if (search) search.addEventListener('input', renderGuides);
        if (area) area.addEventListener('change', renderGuides);
        document.querySelectorAll('[data-guide-filter]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                document.querySelectorAll('[data-guide-filter]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                if (area) area.value = btn.dataset.guideFilter || '';
                renderGuides();
            });
        });
    }

    // ------------------------------------------------------------------
    // NOVICE
    // ------------------------------------------------------------------
    if (page === 'news-list') {
        const grid = document.getElementById('newsPageGrid');
        const search = document.getElementById('newsSearch');

        getApi('/api/news', { news: data.news || [] }).then(function (res) {
            const items = res.news || [];

            if (items.length && grid) {
                grid.innerHTML = items.map(function (n) {
                    return `
                        <article class="article-card reveal visible" data-search="${(n.title + ' ' + n.excerpt).toLowerCase()}">
                            <a href="novica.html?id=${n.id}"><div class="article-card-image" style="background-image:url('${n.image_url}')"></div></a>
                            <div class="article-card-copy">
                                <small>${n.date_label}</small>
                                <h3>${n.title}</h3>
                                <p>${n.excerpt}</p>
                                <a href="novica.html?id=${n.id}">Preberi članek →</a>
                            </div>
                        </article>`;
                }).join('');
            }

            if (search) {
                search.addEventListener('input', function () {
                    const q = search.value.trim().toLowerCase();
                    grid.querySelectorAll('.article-card').forEach(function (card) {
                        card.style.display = !q || card.dataset.search.includes(q) ? '' : 'none';
                    });
                });
            }
        });
    }


    if (page === 'news-detail') {
        const id = queryId();
        const fallback = (data.news || []).find(n => Number(n.id) === id) || (data.news || [])[0];
        function renderNews(item) {
            if (!item) return;

            document.title = item.title + ' | AdriaBoats';
            document.getElementById('articleCover').style.backgroundImage = `url('${item.image_url}')`;
            document.getElementById('articleMeta').textContent = 'NOVICE · ' + item.date_label;
            document.getElementById('articleTitle').textContent = item.title;
            document.getElementById('articleLead').textContent = item.excerpt;
            document.getElementById('articleText').innerHTML = String(item.content || '').split(/\n\s*\n/).filter(Boolean).map(p => '<p>' + p + '</p>').join('');

            const related = (data.news || []).filter(n => Number(n.id) !== Number(item.id)).slice(0, 3);
            document.getElementById('relatedNews').innerHTML = related.map(function (n) {
                return `<article class="article-card"><a href="novica.html?id=${n.id}"><div class="article-card-image" style="background-image:url('${n.image_url}')"></div></a><div class="article-card-copy"><small>${n.date_label}</small><h3>${n.title}</h3><p>${n.excerpt}</p><a href="novica.html?id=${n.id}">Preberi →</a></div></article>`;
            }).join('');
        }
        renderNews(fallback);
        getApi('/api/news/' + id, fallback).then(renderNews);
    }


    // ------------------------------------------------------------------
    // OGLAS
    // ------------------------------------------------------------------
    if (page === 'boat-detail') {
        const id = queryId();
        const fallback = allFallbackBoats().find(b => Number(b.id) === id);
        if (!fallback) {
            document.getElementById('boatTitle').textContent = 'Oglas ni bil najden';
            document.getElementById('boatDescription').textContent = 'Ta oglas ne obstaja ali ni več aktiven.';
            document.getElementById('boatGallery').style.display = 'none';
        }
        let currentBoat = fallback;
        let gallery = [];
        let galleryIndex = 0;

        const lightbox = document.getElementById('galleryLightbox');
        const lightboxImage = document.getElementById('galleryLightboxImage');
        const galleryCount = document.getElementById('galleryCount');

        function initials(name) {
            return String(name || 'AB').split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
        }

        function showLightbox(index) {
            if (!gallery.length) return;
            galleryIndex = (index + gallery.length) % gallery.length;
            lightboxImage.src = gallery[galleryIndex];
            galleryCount.textContent = (galleryIndex + 1) + ' / ' + gallery.length;
            lightbox.classList.add('open');
            lightbox.setAttribute('aria-hidden', 'false');
            document.body.style.overflow = 'hidden';
        }

        function closeLightbox() {
            lightbox.classList.remove('open');
            lightbox.setAttribute('aria-hidden', 'true');
            document.body.style.overflow = '';
        }

        function renderBoat(boat) {
            if (!boat) return;
            currentBoat = boat;
            document.title = boat.brand + ' ' + boat.name + ' | AdriaBoats';

            gallery = Array.isArray(boat.gallery_urls) && boat.gallery_urls.length
                ? boat.gallery_urls
                : [boat.image_url];

            const photos = document.querySelectorAll('#boatGallery > div[data-gallery-index]');
            photos.forEach(function (photo, index) {
                const src = gallery[index] || gallery[0] || boat.image_url;
                photo.style.backgroundImage = `url('${src}')`;
                photo.dataset.galleryIndex = index;
                photo.addEventListener('click', function () { showLightbox(index); });
            });

            const openGallery = document.getElementById('galleryOpen');
            if (openGallery) {
                openGallery.innerHTML = `<i class="fa-regular fa-images"></i> Prikaži vseh ${boat.photo_count || gallery.length} fotografij`;
                openGallery.addEventListener('click', function () { showLightbox(0); });
            }

            document.getElementById('boatBrand').textContent = String(boat.brand).toUpperCase();
            document.getElementById('boatTitle').textContent = boat.name;
            document.getElementById('boatLocation').innerHTML = '<i class="fa-solid fa-location-dot"></i> ' + boat.location_city;
            document.getElementById('boatPrice').textContent = euro(boat.price);

            const oldPrice = document.getElementById('boatOldPrice');
            if (Number(boat.old_price) > Number(boat.price)) {
                oldPrice.textContent = euro(boat.old_price);
                oldPrice.style.display = '';
            } else {
                oldPrice.style.display = 'none';
            }

            document.getElementById('boatDescription').textContent = boat.description || 'Za več podrobnosti kontaktiraj prodajalca.';
            document.getElementById('sellerTitle').textContent = 'Zanima me ' + boat.name;
            document.getElementById('sellerEmail').textContent = boat.contact_email || 'info@adriaboats.si';
            document.getElementById('sellerPhone').textContent = boat.contact_phone || '';

            document.getElementById('boatSpecs').innerHTML = `
                <div class="spec-box"><span>Dolžina</span><strong>${boat.length} m</strong></div>
                <div class="spec-box"><span>Širina</span><strong>${boat.beam || '—'} m</strong></div>
                <div class="spec-box"><span>Letnik</span><strong>${boat.year}</strong></div>
                <div class="spec-box"><span>Motor</span><strong>${boat.engine_power || '—'}</strong></div>
                <div class="spec-box"><span>Gorivo</span><strong>${boat.fuel || '—'}</strong></div>
                <div class="spec-box"><span>Kabine</span><strong>${boat.cabins || 0}</strong></div>
                <div class="spec-box"><span>Ležišča</span><strong>${boat.berths || 0}</strong></div>
                <div class="spec-box"><span>Pogon</span><strong>${boat.drive || '—'}</strong></div>
                <div class="spec-box"><span>Stanje</span><strong>${boat.condition || '—'}</strong></div>
                <div class="spec-box"><span>Status</span><strong>${boat.status || boat.badge || 'Aktiven'}</strong></div>
                <div class="spec-box"><span>Ogledi</span><strong>${Number(boat.views || 0).toLocaleString('sl-SI')}</strong></div>
                <div class="spec-box"><span>Fotografije</span><strong>${boat.photo_count || gallery.length}</strong></div>`;

            const equipment = Array.isArray(boat.equipment) ? boat.equipment : [];
            document.getElementById('detailEquipment').innerHTML = (equipment.length ? equipment : [
                'GPS / chartplotter', 'VHF postaja', 'Električno sidro', 'Varnostna oprema'
            ]).map(function (item) {
                return `<span><i class="fa-solid fa-check"></i>${item}</span>`;
            }).join('');

            const fav = document.getElementById('detailFavorite');
            fav.dataset.boatId = boat.id;

            const sellerName = boat.seller_name || (boat.seller_type === 'dealer' ? 'AdriaBoats partner' : 'Zasebni prodajalec');
            document.getElementById('sellerAvatar').textContent = initials(sellerName);
            document.getElementById('sellerName').innerHTML = sellerName + (Number(boat.seller_verified) === 1 ? ' <i class="fa-solid fa-circle-check verified-mark"></i>' : '');
            document.getElementById('sellerStatus').textContent = Number(boat.seller_verified) === 1 ? 'Preverjen prodajalec' : 'Zasebni prodajalec';
            document.getElementById('sellerMeta').innerHTML = `
                ${Number(boat.seller_rating) ? `<span><i class="fa-solid fa-star"></i> ${boat.seller_rating}</span>` : ''}
                <span>na portalu od ${boat.seller_since || 2026}</span>
                <span>${boat.seller_type === 'dealer' ? 'Trgovec' : 'Zasebnik'}</span>`;
            document.getElementById('sellerProfileLink').href = 'prodajalec.html?name=' + encodeURIComponent(sellerName);
            document.getElementById('openMessages').href = 'sporocila.html?boat=' + boat.id;

            const all = (window.AdriaboatsMarket ? window.AdriaboatsMarket.allBoats() : (data.boats || []));
            const similar = all.filter(b => Number(b.id) !== Number(boat.id) && b.type === boat.type).slice(0, 4);
            const backup = similar.length >= 4 ? similar : all.filter(b => Number(b.id) !== Number(boat.id)).slice(0, 4);
            document.getElementById('similarBoats').innerHTML = backup.map(freshBoatCard).join('');

            const guideWords = {
                motorni: ['motor', 'gorivo', 'trim', 'servis'],
                jahta: ['marine', 'vzdrževanje', 'ruta', 'navigacija'],
                jadrnica: ['vreme', 'jadr', 'sidro', 'navigacija'],
                katamaran: ['ruta', 'marine', 'sidro', 'vreme'],
                gumenjak: ['varnost', 'motor', 'sidro'],
                jetski: ['varnost', 'vreme', 'motor']
            }[boat.type] || ['morje'];

            const guides = (data.nautics_guides || []).filter(function (g) {
                const hay = String([g.title, g.keywords, g.excerpt].join(' ')).toLowerCase();
                return guideWords.some(word => hay.includes(word));
            }).slice(0, 3);

            document.getElementById('relatedGuides').innerHTML = guides.map(function (g) {
                return `<article class="article-card"><a href="vodic.html?id=${g.id}"><div class="article-card-image" style="background-image:url('${g.image_url}')"></div></a><div class="article-card-copy"><small>${g.category_label} · ${g.read_time}</small><h3>${g.title}</h3><p>${g.excerpt}</p><a href="vodic.html?id=${g.id}">Preberi vodič →</a></div></article>`;
            }).join('');

            if (window.AdriaboatsMarket) window.AdriaboatsMarket.recordViewed(boat.id);

            const compare = document.getElementById('detailCompare');
            function syncCompareButton() {
                const active = window.AdriaboatsMarket && window.AdriaboatsMarket.getCompareIds().includes(Number(boat.id));
                compare.innerHTML = `<i class="fa-solid fa-code-compare"></i> ${active ? 'Dodano v primerjavo' : 'Primerjaj'}`;
                compare.classList.toggle('active', !!active);
            }
            syncCompareButton();
            compare.onclick = function () {
                if (!window.AdriaboatsMarket) return;
                window.AdriaboatsMarket.toggleCompare(boat.id);
                syncCompareButton();
            };
        }

        if (fallback) renderBoat(fallback);
        getApi('/api/boats/' + id, fallback).then(renderBoat);

        const fav = document.getElementById('detailFavorite');
        fav.addEventListener('click', async function () {
            if (window.AdriaBoatsAPI && currentBoat) {
                await window.AdriaBoatsAPI.toggleFavorite(currentBoat.id);
                const active = window.AdriaBoatsAPI.getFavoriteIds().has(Number(currentBoat.id));
                fav.innerHTML = `<i class="${active ? 'fa-solid' : 'fa-regular'} fa-heart"></i> ${active ? 'Shranjeno' : 'Shrani med priljubljene'}`;
                document.dispatchEvent(new CustomEvent('adriaboats:favorites-updated'));
            }
        });

        document.getElementById('shareBoat').addEventListener('click', async function () {
            try {
                if (navigator.share) await navigator.share({ title: document.title, url: window.location.href });
                else {
                    await navigator.clipboard.writeText(window.location.href);
                    if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.showToast('Povezava do oglasa je kopirana.');
                }
            } catch (_) {}
        });

        document.getElementById('boatInquiry').addEventListener('submit', async function (event) {
            event.preventDefault();
            if (!currentBoat) return;
            const fd = new FormData(this);
            const payload = {
                boat_id: currentBoat.id,
                name: fd.get('name'),
                email: fd.get('email'),
                phone: fd.get('phone'),
                topic: 'Povpraševanje za ' + currentBoat.name,
                message: fd.get('message')
            };

            try {
                await window.AdriaBoatsAPI.request('/api/inquiries', { method: 'POST', body: payload });
                window.AdriaBoatsAPI.showToast('Povpraševanje je poslano. Pogovor je shranjen med sporočili.');
                this.reset();
                this.querySelector('textarea').value = 'Živjo, zanima me to plovilo. Prosim za več informacij.';
            } catch (err) {
                if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.showToast(err.message, true);
            }
        });

        if (lightbox) {
            lightbox.querySelector('.gallery-close').addEventListener('click', closeLightbox);
            lightbox.querySelector('.gallery-prev').addEventListener('click', function () { showLightbox(galleryIndex - 1); });
            lightbox.querySelector('.gallery-next').addEventListener('click', function () { showLightbox(galleryIndex + 1); });
            lightbox.addEventListener('click', function (event) { if (event.target === lightbox) closeLightbox(); });
            document.addEventListener('keydown', function (event) {
                if (!lightbox.classList.contains('open')) return;
                if (event.key === 'Escape') closeLightbox();
                if (event.key === 'ArrowLeft') showLightbox(galleryIndex - 1);
                if (event.key === 'ArrowRight') showLightbox(galleryIndex + 1);
            });
        }
    }

    // ------------------------------------------------------------------
    // ODDAJ OGLAS
    // ------------------------------------------------------------------
    if (page === 'post-ad') {
        const form = document.getElementById('fullPostForm');
        const steps = Array.from(document.querySelectorAll('.form-step'));
        const navSteps = Array.from(document.querySelectorAll('[data-step-nav]'));
        const prev = document.getElementById('postPrev');
        const next = document.getElementById('postNext');
        const submit = document.getElementById('postSubmit');
        const imageInput = document.getElementById('listingImage');
        const preview = document.getElementById('imagePreview');
        let current = 1;

        function showStep() {
            steps.forEach(s => s.classList.toggle('active', Number(s.dataset.step) === current));
            navSteps.forEach(s => s.classList.toggle('active', Number(s.dataset.stepNav) === current));
            prev.style.visibility = current === 1 ? 'hidden' : 'visible';
            next.style.display = current === steps.length ? 'none' : '';
            submit.style.display = current === steps.length ? '' : 'none';
        }

        function stepValid() {
            const active = steps[current - 1];
            const required = active.querySelectorAll('[required]');
            for (const field of required) {
                if (!field.checkValidity()) {
                    field.reportValidity();
                    return false;
                }
            }
            return true;
        }

        prev.addEventListener('click', function () { if (current > 1) current--; showStep(); });
        next.addEventListener('click', function () { if (stepValid() && current < steps.length) current++; showStep(); });

        imageInput.addEventListener('change', function () {
            const file = imageInput.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function () {
                preview.style.backgroundImage = `linear-gradient(rgba(0,30,50,.12),rgba(0,30,50,.12)),url('${reader.result}')`;
                preview.querySelector('span').style.display = 'none';
            };
            reader.readAsDataURL(file);
        });

        form.addEventListener('submit', async function (event) {
            event.preventDefault();
            if (!stepValid()) return;

            try {
                const result = await window.AdriaBoatsAPI.request('/api/boats', { method: 'POST', body: new FormData(form) });
                window.AdriaBoatsAPI.showToast('Oglas je objavljen.');
                setTimeout(function () { window.location.href = 'oglas.html?id=' + result.boat.id; }, 500);
            } catch (err) {
                if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.showToast(err.message, true);
            }
        });

        showStep();
    }


    // ------------------------------------------------------------------
    // MOJ RAČUN
    // ------------------------------------------------------------------
    if (page === 'account') {
        const content = document.getElementById('accountContent');
        const loginBtn = document.getElementById('accountLoginBtn');
        const logoutBtn = document.getElementById('accountLogoutBtn');
        let user = null;
        let activeTab = String(location.hash || '#favorites').replace('#', '') || 'favorites';

        const validTabs = ['favorites', 'myboats', 'searches', 'recent', 'messages'];
        if (!validTabs.includes(activeTab)) activeTab = 'favorites';

        function setActiveButton() {
            document.querySelectorAll('[data-account-tab]').forEach(function (btn) {
                btn.classList.toggle('active', btn.dataset.accountTab === activeTab);
            });
        }

        function authForm() {
            document.getElementById('accountStats').style.display = 'none';
            document.querySelector('.market-tabs').style.display = 'none';
            content.innerHTML = `
                <div class="account-tabs"><button class="active" data-auth="login">Prijava</button><button data-auth="register">Registracija</button></div>
                <form class="simple-form" id="pageLoginForm">
                    <input type="email" name="email" placeholder="E-pošta" required>
                    <input type="password" name="password" placeholder="Geslo" required>
                    <button class="ab-page-button" type="submit">Prijavi se</button>
                </form>
                <form class="simple-form" id="pageRegisterForm" style="display:none">
                    <input name="name" placeholder="Ime in priimek" required>
                    <input type="email" name="email" placeholder="E-pošta" required>
                    <input type="password" name="password" placeholder="Geslo" required>
                    <select name="role"><option value="user">Zasebni uporabnik</option><option value="dealer">Navtični trgovec</option></select>
                    <button class="ab-page-button" type="submit">Ustvari račun</button>
                </form>`;

            const login = document.getElementById('pageLoginForm');
            const register = document.getElementById('pageRegisterForm');

            content.querySelectorAll('[data-auth]').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    content.querySelectorAll('[data-auth]').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    login.style.display = btn.dataset.auth === 'login' ? '' : 'none';
                    register.style.display = btn.dataset.auth === 'register' ? '' : 'none';
                });
            });

            login.addEventListener('submit', async function (event) {
                event.preventDefault();
                const fd = new FormData(login);
                try {
                    await window.AdriaBoatsAPI.request('/api/auth/login', {
                        method: 'POST',
                        body: { email: fd.get('email'), password: fd.get('password') }
                    });
                    window.AdriaBoatsAPI.showToast('Prijava uspešna.');
                    loadAccount();
                } catch (err) {
                    window.AdriaBoatsAPI.showToast(err.message, true);
                }
            });

            register.addEventListener('submit', async function (event) {
                event.preventDefault();
                const fd = new FormData(register);
                try {
                    await window.AdriaBoatsAPI.request('/api/auth/register', {
                        method: 'POST',
                        body: {
                            name: fd.get('name'), email: fd.get('email'), password: fd.get('password'), role: fd.get('role')
                        }
                    });
                    window.AdriaBoatsAPI.showToast('Račun je ustvarjen.');
                    loadAccount();
                } catch (err) {
                    window.AdriaBoatsAPI.showToast(err.message, true);
                }
            });
        }

        function accountBoat(b) {
            return `<a class="account-boat" href="oglas.html?id=${b.id}"><img src="${b.image_url}" alt="${b.name}"><div><h4>${b.name}</h4><p>${euro(b.price)} · ${b.location_city}</p></div></a>`;
        }

        async function renderStats() {
            const fav = await getApi('/api/favorites', { boats: [] });
            const all = await getApi('/api/boats?sort=newest', { boats: data.boats || [] });
            const messages = await getApi('/api/messages', { messages: [] });
            const searches = await getApi('/api/saved-searches', { searches: [] });
            const myBoats = (all.boats || []).filter(b => Number(b.user_id) === Number(user.id));
            const threads = new Set((messages.messages || []).map(m => Number(m.boat_id || 0)).filter(Boolean));

            document.getElementById('accountFavCount').textContent = (fav.boats || []).length;
            document.getElementById('accountBoatCount').textContent = myBoats.length;
            document.getElementById('accountMessageCount').textContent = threads.size;
            document.getElementById('accountSearchCount').textContent = (searches.searches || []).length;
        }

        async function renderTab() {
            if (!user) return authForm();

            document.getElementById('accountStats').style.display = '';
            document.querySelector('.market-tabs').style.display = '';
            setActiveButton();
            location.hash = activeTab;

            if (activeTab === 'favorites') {
                const res = await getApi('/api/favorites', { boats: [] });
                const list = res.boats || [];
                content.innerHTML = list.length
                    ? `<div class="account-list">${list.map(accountBoat).join('')}</div>`
                    : '<p style="color:#748694">Nimaš še shranjenih čolnov. <a href="colni.html" style="color:#078bc7;font-weight:700">Razišči katalog →</a></p>';
            }

            if (activeTab === 'myboats') {
                const res = await getApi('/api/boats?sort=newest', { boats: data.boats || [] });
                const list = (res.boats || []).filter(b => Number(b.user_id) === Number(user.id));
                content.innerHTML = list.length
                    ? `<div class="account-list">${list.map(accountBoat).join('')}</div>`
                    : '<p style="color:#748694">Trenutno nimaš svojih oglasov. <a href="oddaj-oglas.html" style="color:#078bc7;font-weight:700">Oddaj prvi oglas →</a></p>';
            }

            if (activeTab === 'searches') {
                const res = await getApi('/api/saved-searches', { searches: [] });
                const list = res.searches || [];
                content.innerHTML = list.length ? list.map(function (item) {
                    return `<div class="saved-search-item"><div><strong>${item.name}</strong><span>${String(item.query || '').replaceAll('&', ' · ').replaceAll('=', ': ')}</span></div><div style="display:flex;align-items:center;gap:6px"><a href="colni.html?${item.query}">Odpri →</a><button type="button" data-delete-search="${item.id}"><i class="fa-solid fa-trash"></i></button></div></div>`;
                }).join('') : '<p style="color:#748694">Nimaš shranjenih iskanj. Nastavi filtre v katalogu in klikni »Shrani iskanje«.</p>';

                content.querySelectorAll('[data-delete-search]').forEach(function (btn) {
                    btn.addEventListener('click', async function () {
                        await window.AdriaBoatsAPI.request('/api/saved-searches/' + btn.dataset.deleteSearch, { method:'DELETE' });
                        await renderStats();
                        renderTab();
                    });
                });
            }

            if (activeTab === 'recent') {
                const recent = window.AdriaboatsMarket ? window.AdriaboatsMarket.getRecentBoats(8) : [];
                content.innerHTML = recent.length
                    ? `<div class="account-list">${recent.map(accountBoat).join('')}</div>`
                    : '<p style="color:#748694">Ko odpreš oglas, se bo pojavil tukaj.</p>';
            }

            if (activeTab === 'messages') {
                const res = await getApi('/api/messages', { messages: [] });
                const list = res.messages || [];
                const threads = [];
                const seen = new Set();

                list.forEach(function (m) {
                    const id = Number(m.boat_id || 0);
                    if (!id || seen.has(id)) return;
                    seen.add(id);
                    threads.push(m);
                });

                content.innerHTML = threads.length
                    ? `<div class="account-list">${threads.map(function (m) { const boat=(window.AdriaboatsMarket && window.AdriaboatsMarket.boatById(m.boat_id)); return `<a class="account-boat" href="sporocila.html?boat=${m.boat_id}"><img src="${boat ? boat.image_url : (m.boat_image || 'assets/images/colni/BeneteauFlyer.jpg')}" alt=""><div><h4>${boat ? boat.name : (m.boat_name || 'Pogovor')}</h4><p>${m.text}</p></div></a>`; }).join('')}</div><a class="ab-page-button" href="sporocila.html" style="display:inline-block;margin-top:12px">Odpri vsa sporočila</a>`
                    : '<p style="color:#748694">Še nimaš pogovorov. Na strani oglasa pošlji prvo povpraševanje.</p>';
            }
        }

        async function loadAccount() {
            const res = await getApi('/api/auth/me', { authenticated:false, user:null });
            user = res.user || null;
            document.getElementById('accountName').textContent = user ? user.name : 'Gost';
            document.getElementById('accountEmail').textContent = user ? user.email + ' · ' + user.role : 'Prijavi se za dostop do profila.';
            loginBtn.style.display = user ? 'none' : '';
            logoutBtn.style.display = user ? '' : 'none';

            if (!user) return authForm();
            await renderStats();
            await renderTab();
        }

        document.querySelectorAll('[data-account-tab]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                activeTab = btn.dataset.accountTab;
                renderTab();
            });
        });

        loginBtn.addEventListener('click', authForm);
        logoutBtn.addEventListener('click', async function () {
            await getApi('/api/auth/logout', {});
            location.hash = 'favorites';
            activeTab = 'favorites';
            loadAccount();
        });

        loadAccount();
    }

    // ------------------------------------------------------------------
    // NAVTIČNI DETAIL PAGES
    // ------------------------------------------------------------------
    if (page === 'guide-detail') {
        const id = queryId();
        const localGuides = data.nautics_guides || [];

        getApi('/api/nautics/guides', { guides:localGuides }).then(function (res) {
            const apiItem = (res.guides || []).find(g => Number(g.id) === id) || (res.guides || [])[0];
            const localItem = localGuides.find(g => Number(g.id) === Number(apiItem && apiItem.id || id)) || {};
            const item = Object.assign({}, apiItem || {}, localItem);
            if (!item || !item.title) return;

            document.title = item.title + ' | AdriaBoats';
            document.getElementById('guideImage').style.backgroundImage = `url('${item.image_url}')`;
            document.getElementById('guideMeta').textContent = item.category_label + ' · ' + item.read_time;
            document.getElementById('guideTitle').textContent = item.title;
            document.getElementById('guideExcerpt').textContent = item.excerpt;
            document.getElementById('guideSideCategory').textContent = item.category_label;
            document.getElementById('guideSideTime').textContent = String(item.read_time || '').toLowerCase() + ' branja';
            document.getElementById('guideSideTitle').textContent = item.title;

            const paragraphs = String(item.content || '').split(/\n\s*\n/).filter(Boolean);
            document.getElementById('guideContent').innerHTML = paragraphs.map(p => `<p>${p}</p>`).join('');

            const sections = item.sections || [];
            document.getElementById('guideSections').innerHTML = sections.map(function (section, index) {
                return `<section class="guide-section" id="guide-section-${index+1}"><span class="guide-section-number">${String(index+1).padStart(2,'0')}</span><div><h2>${section.title}</h2><p>${section.text}</p>${section.bullets ? `<ul>${section.bullets.map(x=>`<li>${x}</li>`).join('')}</ul>` : ''}</div></section>`;
            }).join('');

            const toc = document.getElementById('guideTocLinks');
            toc.innerHTML = sections.map((section,index)=>`<a href="#guide-section-${index+1}">${section.title.replace(/^\d+\.\s*/, '')}</a>`).join('');
            document.getElementById('guideToc').style.display = sections.length ? '' : 'none';

            const checklist = item.checklist || [];
            document.getElementById('guideChecklist').innerHTML = checklist.map(x=>`<div><i class="fa-solid fa-check"></i><span>${x}</span></div>`).join('');
            document.getElementById('guideChecklistWrap').style.display = checklist.length ? '' : 'none';

            const tips = item.tips || [];
            document.getElementById('guideTips').innerHTML = tips.map((x,i)=>`<div><b>${String(i+1).padStart(2,'0')}</b><p>${x}</p></div>`).join('');
            document.getElementById('guideTipsWrap').style.display = tips.length ? '' : 'none';

            if (item.warning) document.getElementById('guideWarning').textContent = item.warning;
            else document.getElementById('guideWarningWrap').style.display = 'none';

            const related = localGuides.filter(g => Number(g.id) !== Number(item.id)).sort(function(a,b){
                const aa = a.area === item.area ? 0 : 1;
                const bb = b.area === item.area ? 0 : 1;
                return aa - bb;
            }).slice(0,3);
            document.getElementById('guideRelated').innerHTML = related.map(g => `<a class="guide-related-card" href="vodic.html?id=${g.id}"><div style="background-image:url('${g.image_url}')"></div><small>${g.category_label} · ${g.read_time}</small><h3>${g.title}</h3><span>Preberi vodič →</span></a>`).join('');
        });

        const printBtn = document.getElementById('guidePrint');
        if (printBtn) printBtn.addEventListener('click', () => window.print());
        const shareBtn = document.getElementById('guideShare');
        if (shareBtn) shareBtn.addEventListener('click', async function () {
            try {
                if (navigator.share) await navigator.share({ title:document.title, url:location.href });
                else { await navigator.clipboard.writeText(location.href); if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.showToast('Povezava je kopirana.'); }
            } catch (_) {}
        });

        const progress = document.getElementById('guideProgress');
        window.addEventListener('scroll', function () {
            if (!progress) return;
            const max = document.documentElement.scrollHeight - innerHeight;
            progress.style.width = (max > 0 ? Math.min(100, scrollY / max * 100) : 0) + '%';
        }, { passive:true });
    }

    if (page === 'marina-detail') {
        const id = queryId();
        getApi('/api/nautics/marinas', { marinas:data.marinas || [] }).then(function (res) {
            const item = (res.marinas || []).find(m => Number(m.id) === id) || (res.marinas || [])[0];
            if (!item) return;
            document.title = item.title + ' | AdriaBoats';
            document.getElementById('marinaImage').style.backgroundImage = `url('${item.image_url}')`;
            document.getElementById('marinaRegion').textContent = 'MARINA · ' + item.region.toUpperCase();
            document.getElementById('marinaTitle').textContent = item.title;
            document.getElementById('marinaExcerpt').innerHTML = '<strong>' + item.excerpt + '</strong>';
            document.getElementById('marinaDetails').textContent = item.details;
            document.getElementById('marinaBerths').textContent = item.berths;
            document.getElementById('marinaVhf').textContent = item.vhf_channel;
        });
    }

    if (page === 'service-detail') {
        const id = queryId();
        getApi('/api/nautics/services', { services:data.services || [] }).then(function (res) {
            const item = (res.services || []).find(s => Number(s.id) === id) || (res.services || [])[0];
            if (!item) return;
            document.getElementById('serviceTitle').textContent = item.title;
            document.getElementById('serviceProvider').textContent = item.provider_name;
            document.getElementById('serviceLocation').textContent = item.location;
            document.getElementById('serviceDescription').textContent = item.description;
            document.getElementById('serviceEmail').textContent = item.email;
            document.getElementById('serviceEmail').href = 'mailto:' + item.email;
            document.getElementById('servicePhone').textContent = item.phone;
            if (new URLSearchParams(location.search).has('id')) document.getElementById('serviceDetail').scrollIntoView({behavior:'smooth',block:'center'});
        });
    }
});
