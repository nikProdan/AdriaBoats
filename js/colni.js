document.addEventListener('DOMContentLoaded', function () {

    const menuButton = document.querySelector('.menu-button');
    const nav = document.querySelector('.main-nav');

    if (menuButton && nav) {
        menuButton.addEventListener('click', function () {
            nav.classList.toggle('open');
        });
    }


    const form = document.querySelector('#catalogFilters');
    const normalGrid = document.querySelector('#allListings');
    const topGrid = document.querySelector('.top-grid');
    const topSection = document.querySelector('#topAds');
    const resultCount = document.querySelector('#resultCount');
    const emptyResults = document.querySelector('#emptyResults');
    const introStatStrong = document.querySelector('.intro-stat strong');
    const activeFilterList = document.querySelector('#activeFilterList');
    const saveSearchBtn = document.querySelector('#saveSearchBtn');
    const mapView = document.querySelector('#mapView');
    const mapPopup = document.querySelector('#mapPopup');
    const loadMoreBtn = document.querySelector('.load-more');

    const typeFilter = document.querySelector('#typeFilter');
    const brandFilter = document.querySelector('#brandFilter');
    const locationFilter = document.querySelector('#locationFilter');
    const conditionFilter = document.querySelector('#conditionFilter');
    const fuelFilter = document.querySelector('#fuelFilter');
    const driveFilter = document.querySelector('#driveFilter');
    const cabinsFilter = document.querySelector('#cabinsFilter');
    const sellerFilter = document.querySelector('#sellerFilter');

    const searchText = document.querySelector('#searchText');
    const priceMin = document.querySelector('#priceMin');
    const priceMax = document.querySelector('#priceMax');
    const yearMin = document.querySelector('#yearMin');
    const yearMax = document.querySelector('#yearMax');
    const lengthMin = document.querySelector('#lengthMin');
    const lengthMax = document.querySelector('#lengthMax');

    const topOnly = document.querySelector('#topOnly');
    const newerOnly = document.querySelector('#newerOnly');
    const sortSelect = document.querySelector('#sortSelect');

    let allMatching = [];
    let visibleCount = 18;
    let currentView = 'grid';
    let searchTimer = null;
    let requestSequence = 0;


    function buildQueryParams() {
        const params = new URLSearchParams();

        if (searchText.value.trim()) params.set('q', searchText.value.trim());
        if (typeFilter.value) params.set('type', typeFilter.value);
        if (brandFilter.value) params.set('brand', brandFilter.value);
        if (locationFilter.value) params.set('location', locationFilter.value);
        if (conditionFilter.value) params.set('condition', conditionFilter.value);
        if (fuelFilter.value) params.set('fuel', fuelFilter.value);
        if (driveFilter.value) params.set('drive', driveFilter.value);
        if (cabinsFilter.value) params.set('cabins', cabinsFilter.value);
        if (sellerFilter.value) params.set('seller', sellerFilter.value);

        if (priceMin.value) params.set('price_min', priceMin.value);
        if (priceMax.value) params.set('price_max', priceMax.value);
        if (yearMin.value) params.set('year_min', yearMin.value);
        if (yearMax.value) params.set('year_max', yearMax.value);
        if (lengthMin.value) params.set('length_min', lengthMin.value);
        if (lengthMax.value) params.set('length_max', lengthMax.value);

        if (topOnly.checked) params.set('is_top', '1');
        if (newerOnly.checked) params.set('newer_only', '1');
        if (sortSelect.value) params.set('sort', sortSelect.value);

        return params;
    }


    function statusClass(status) {
        status = String(status || '').toUpperCase();
        if (status.includes('ZNIŽANA')) return 'drop';
        if (status.includes('NOV')) return 'new';
        if (status.includes('REZERV')) return 'reserved';
        if (status.includes('PREVER')) return 'verified';
        return '';
    }


    function renderBoatCard(b, isTopCard) {
        const favs = window.AdriaBoatsAPI ? window.AdriaBoatsAPI.getFavoriteIds() : new Set();
        const compareIds = window.AdriaboatsMarket ? window.AdriaboatsMarket.getCompareIds() : [];
        const isFav = favs.has(Number(b.id)) || favs.has(String(b.id));
        const inCompare = compareIds.includes(Number(b.id));
        const priceStr = window.AdriaBoatsAPI ? window.AdriaBoatsAPI.formatPrice(b.price) : ('€ ' + b.price);

        const status = b.status || b.badge || '';
        let statusHtml = '';

        if (status && String(status).toUpperCase() !== 'TOP') {
            statusHtml = `<span class="status-badge ${statusClass(status)}">${status}</span>`;
        }

        const topHtml = isTopCard
            ? `<span class="premium-badge"><i class="fa-solid fa-star"></i> TOP</span>`
            : '';

        const oldPrice = Number(b.old_price || 0);
        let priceHtml = `<strong>${priceStr}</strong>`;

        if (oldPrice > Number(b.price)) {
            const oldStr = window.AdriaBoatsAPI ? window.AdriaBoatsAPI.formatPrice(oldPrice) : ('€ ' + oldPrice);
            const save = Math.round(oldPrice - Number(b.price));
            priceHtml = `<span class="old-price">${oldStr}</span><strong>${priceStr}</strong><span class="price-drop-note">− € ${save.toLocaleString('sl-SI')}</span>`;
        }

        const spec = isTopCard
            ? `<span><i class="fa-solid fa-ruler-horizontal"></i> ${b.length} m</span>
               <span><i class="fa-regular fa-calendar"></i> ${b.year}</span>
               <span><i class="fa-solid fa-gauge-high"></i> ${b.engine_power || b.fuel || '—'}</span>`
            : `<span>${b.length} m</span><span>${b.year}</span><span>${b.engine_power || b.spec_summary || '—'}</span>`;

        const verified = Number(b.seller_verified) === 1
            ? `<i class="fa-solid fa-circle-check" title="Preverjen prodajalec"></i>`
            : '';

        return `
            <article class="catalog-card ${isTopCard ? 'top-ad' : ''}" data-boat-id="${b.id}" data-top="${b.is_top}">
                <div class="listing-photo" style="background-image:url('${b.image_url}')">
                    ${topHtml}
                    ${statusHtml}

                    <button class="quick-preview-button" type="button" data-quick-preview="${b.id}" aria-label="Hiter pregled plovila">
                        <i class="fa-solid fa-eye"></i> Hiter pregled
                    </button>

                    <button class="listing-heart ${isFav ? 'active' : ''}" type="button" aria-label="Priljubljen">
                        <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                    </button>

                    <span class="photo-count"><i class="fa-regular fa-images"></i> ${b.photo_count || 12}</span>

                    <button class="compare-toggle ${inCompare ? 'active' : ''}" type="button" data-compare="${b.id}">
                        <i class="fa-solid fa-code-compare"></i> ${inCompare ? 'Dodano' : 'Primerjaj'}
                    </button>
                </div>

                <div class="listing-body">
                    <div class="listing-name">
                        <div>
                            <small>${String(b.brand || '').toUpperCase()} ${verified}</small>
                            <h3>${b.name}</h3>
                        </div>
                        <div class="price-stack">${priceHtml}</div>
                    </div>

                    <div class="spec-row">${spec}</div>

                    <div class="card-bottom">
                        <span><i class="fa-solid fa-location-dot"></i> ${b.location_city}</span>
                        <a href="oglas.html?id=${b.id}" data-detail-id="${b.id}">Podrobnosti <i class="fa-solid fa-arrow-right"></i></a>
                    </div>
                </div>
            </article>`;
    }


    function bindCardInteractions(container) {
        if (!container) return;

        container.querySelectorAll('.catalog-card').forEach(function (card) {
            const id = Number(card.dataset.boatId);
            const heart = card.querySelector('.listing-heart');
            const compare = card.querySelector('.compare-toggle');
            const photo = card.querySelector('.listing-photo');
            const quickPreview = card.querySelector('[data-quick-preview]');

            if (photo) {
                photo.style.cursor = 'zoom-in';
                photo.addEventListener('click', function (event) {
                    if (event.target.closest('.listing-heart, .compare-toggle, [data-quick-preview]')) return;
                    if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.openBoatDetailModal(id);
                });
            }

            if (quickPreview) {
                quickPreview.addEventListener('click', function (event) {
                    event.stopPropagation();
                    if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.openBoatDetailModal(id);
                });
            }

            if (heart) {
                heart.addEventListener('click', async function (event) {
                    event.stopPropagation();
                    if (!window.AdriaBoatsAPI) return;

                    await window.AdriaBoatsAPI.toggleFavorite(id);
                    const active = window.AdriaBoatsAPI.getFavoriteIds().has(id);
                    heart.classList.toggle('active', active);
                    heart.innerHTML = `<i class="${active ? 'fa-solid' : 'fa-regular'} fa-heart"></i>`;
                    document.dispatchEvent(new CustomEvent('adriaboats:favorites-updated'));
                });
            }

            if (compare) {
                compare.addEventListener('click', function (event) {
                    event.stopPropagation();
                    if (!window.AdriaboatsMarket) return;

                    const ids = window.AdriaboatsMarket.toggleCompare(id);
                    const active = ids.includes(id);
                    compare.classList.toggle('active', active);
                    compare.innerHTML = `<i class="fa-solid fa-code-compare"></i> ${active ? 'Dodano' : 'Primerjaj'}`;
                });
            }

            card.querySelectorAll('[data-detail-id], .listing-name').forEach(function (el) {
                el.style.cursor = 'pointer';
                el.addEventListener('click', function (event) {
                    event.preventDefault();
                    window.location.href = 'oglas.html?id=' + id;
                });
            });
        });
    }


    function renderCurrentPage() {
        const visible = allMatching.slice(0, visibleCount);
        normalGrid.innerHTML = visible.map(b => renderBoatCard(b, false)).join('');
        bindCardInteractions(normalGrid);

        if (loadMoreBtn) {
            loadMoreBtn.style.display = visibleCount < allMatching.length ? '' : 'none';
            if (visibleCount < allMatching.length) {
                loadMoreBtn.innerHTML = `Prikaži več oglasov <span>${visibleCount}/${allMatching.length}</span>`;
            }
        }
    }


    function renderActiveFilters() {
        if (!activeFilterList) return;

        const items = [];
        const add = function (label, key) {
            if (label) items.push({ label, key });
        };

        add(searchText.value.trim() ? `Iskanje: ${searchText.value.trim()}` : '', 'q');
        add(typeFilter.value ? typeFilter.options[typeFilter.selectedIndex].text : '', 'type');
        add(brandFilter.value ? brandFilter.value : '', 'brand');
        add(locationFilter.value ? locationFilter.options[locationFilter.selectedIndex].text : '', 'location');
        add(conditionFilter.value ? conditionFilter.options[conditionFilter.selectedIndex].text : '', 'condition');
        add(fuelFilter.value ? `Gorivo: ${fuelFilter.options[fuelFilter.selectedIndex].text}` : '', 'fuel');
        add(driveFilter.value ? `Pogon: ${driveFilter.options[driveFilter.selectedIndex].text}` : '', 'drive');
        add(cabinsFilter.value ? `Kabine: ${cabinsFilter.value}+` : '', 'cabins');
        add(sellerFilter.value ? sellerFilter.options[sellerFilter.selectedIndex].text : '', 'seller');
        add(priceMin.value ? `Cena od € ${Number(priceMin.value).toLocaleString('sl-SI')}` : '', 'priceMin');
        add(priceMax.value ? `Cena do € ${Number(priceMax.value).toLocaleString('sl-SI')}` : '', 'priceMax');
        add(yearMin.value ? `Letnik od ${yearMin.value}` : '', 'yearMin');
        add(yearMax.value ? `Letnik do ${yearMax.value}` : '', 'yearMax');
        add(lengthMin.value ? `Dolžina od ${lengthMin.value} m` : '', 'lengthMin');
        add(lengthMax.value ? `Dolžina do ${lengthMax.value} m` : '', 'lengthMax');
        add(topOnly.checked ? 'Samo TOP' : '', 'top');
        add(newerOnly.checked ? 'Letnik 2022+' : '', 'newer');

        activeFilterList.innerHTML = items.map(item => `
            <span class="active-filter-chip">${item.label}<button type="button" data-clear-filter="${item.key}">×</button></span>
        `).join('');

        activeFilterList.querySelectorAll('[data-clear-filter]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const key = btn.dataset.clearFilter;
                if (key === 'q') searchText.value = '';
                if (key === 'type') typeFilter.value = '';
                if (key === 'brand') brandFilter.value = '';
                if (key === 'location') locationFilter.value = '';
                if (key === 'condition') conditionFilter.value = '';
                if (key === 'fuel') fuelFilter.value = '';
                if (key === 'drive') driveFilter.value = '';
                if (key === 'cabins') cabinsFilter.value = '';
                if (key === 'seller') sellerFilter.value = '';
                if (key === 'priceMin') priceMin.value = '';
                if (key === 'priceMax') priceMax.value = '';
                if (key === 'yearMin') yearMin.value = '';
                if (key === 'yearMax') yearMax.value = '';
                if (key === 'lengthMin') lengthMin.value = '';
                if (key === 'lengthMax') lengthMax.value = '';
                if (key === 'top') topOnly.checked = false;
                if (key === 'newer') newerOnly.checked = false;

                if (key === 'type') {
                    document.querySelectorAll('.quick-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.type === ''));
                }

                fetchAndRenderCatalog();
            });
        });
    }


    function pinPosition(boat) {
        const lat = Number(boat.lat || 44.5);
        const lng = Number(boat.lng || 14.8);
        const x = Math.max(8, Math.min(93, ((lng - 12) / 7) * 100));
        const y = Math.max(8, Math.min(92, ((46.1 - lat) / 4.1) * 100));
        return { x, y };
    }


    function renderMap() {
        if (!mapView) return;

        mapView.querySelectorAll('.map-pin').forEach(pin => pin.remove());
        mapPopup.classList.remove('show');

        const grouped = {};
        allMatching.forEach(function (boat) {
            const key = boat.location_city;
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(boat);
        });

        Object.values(grouped).forEach(function (boats, groupIndex) {
            boats.slice(0, 3).forEach(function (boat, index) {
                const pos = pinPosition(boat);
                const pin = document.createElement('button');
                pin.className = 'map-pin';
                pin.type = 'button';
                pin.style.left = `calc(${pos.x}% + ${(index - 1) * 18}px)`;
                pin.style.top = `calc(${pos.y}% + ${(groupIndex % 2) * 9}px)`;
                pin.innerHTML = `<span>${window.AdriaBoatsAPI.formatPrice(boat.price)}</span>`;

                pin.addEventListener('click', function () {
                    mapPopup.innerHTML = `
                        <div class="map-popup-image" style="background-image:url('${boat.image_url}')"></div>
                        <div class="map-popup-copy">
                            <small>${String(boat.brand).toUpperCase()}</small>
                            <strong>${boat.name}</strong>
                            <span>${boat.year} · ${boat.length} m · ${boat.location_city}</span><br>
                            <a href="oglas.html?id=${boat.id}">Odpri oglas →</a>
                        </div>`;
                    mapPopup.style.left = Math.max(2, Math.min(74, pos.x)) + '%';
                    mapPopup.style.top = Math.max(4, Math.min(67, pos.y)) + '%';
                    mapPopup.classList.add('show');
                });

                mapView.appendChild(pin);
            });
        });
    }


    function updateView() {
        normalGrid.style.display = currentView === 'map' ? 'none' : '';
        mapView.classList.toggle('active', currentView === 'map');
        normalGrid.classList.toggle('list-view', currentView === 'list');

        if (currentView === 'map') renderMap();
    }


    async function populateBrands() {
        try {
            const result = await window.AdriaBoatsAPI.request('/api/boats?sort=newest');
            const brands = [...new Set((result.boats || []).map(b => b.brand).filter(Boolean))].sort(function (a, b) {
                return a.localeCompare(b, 'sl');
            });

            const selected = brandFilter.value;
            brandFilter.innerHTML = '<option value="">Vse znamke</option>' + brands.map(brand => `<option>${brand}</option>`).join('');
            brandFilter.value = selected;

            const counts = {};
            (result.boats || []).forEach(b => counts[b.type] = (counts[b.type] || 0) + 1);
            document.querySelectorAll('.quick-chip').forEach(function (chip) {
                const old = chip.querySelector('.chip-count');
                if (old) old.remove();
                const count = chip.dataset.type ? (counts[chip.dataset.type] || 0) : (result.boats || []).length;
                chip.insertAdjacentHTML('beforeend', `<span class="chip-count">${count}</span>`);
            });
        } catch (_) {}
    }


    async function fetchAndRenderCatalog(resetVisible = true) {
        if (!window.AdriaBoatsAPI) return;

        const sequence = ++requestSequence;
        if (resetVisible) visibleCount = 18;

        try {
            const params = buildQueryParams();
            const queryString = params.toString();
            const newUrl = queryString ? ('colni.html?' + queryString) : 'colni.html';
            window.history.replaceState({}, '', newUrl);

            const result = await window.AdriaBoatsAPI.request('/api/boats?' + queryString);
            if (sequence !== requestSequence) return;

            allMatching = result.boats || [];
            const topBoats = allMatching.filter(b => Number(b.is_top) === 1).slice(0, 8);

            topGrid.innerHTML = topBoats.map(b => renderBoatCard(b, true)).join('');
            bindCardInteractions(topGrid);

            renderCurrentPage();
            renderActiveFilters();
            renderMap();
            updateView();

            resultCount.textContent = allMatching.length;
            topSection.style.display = topBoats.length ? '' : 'none';
            emptyResults.style.display = allMatching.length ? 'none' : 'block';

            const stats = await window.AdriaBoatsAPI.request('/api/stats');
            if (introStatStrong && stats.total_boats !== undefined) introStatStrong.textContent = stats.total_boats;

        } catch (err) {
            if (sequence !== requestSequence) return;

            topGrid.innerHTML = '';
            normalGrid.innerHTML = '';
            resultCount.textContent = '0';
            topSection.style.display = 'none';
            emptyResults.style.display = 'block';
            emptyResults.querySelector('h3').textContent = 'Trenutno ni oglasov za izbrane filtre.';
            emptyResults.querySelector('p').textContent = 'Ponastavi filtre ali izberi drugo kombinacijo.';
            console.warn('Kataloga ni bilo mogoče naložiti.', err);
        }
    }


    form.addEventListener('submit', function (event) {
        event.preventDefault();
        fetchAndRenderCatalog();
    });


    document.querySelector('#resetFilters').addEventListener('click', function () {
        form.reset();

        document.querySelectorAll('.quick-chip').forEach(function (chip) {
            chip.classList.remove('active');
        });

        const first = document.querySelector('.quick-chip[data-type=""]');
        if (first) first.classList.add('active');

        fetchAndRenderCatalog();
    });


    const moreButton = document.querySelector('#moreFilters');
    const extraFilters = document.querySelector('#extraFilters');

    moreButton.addEventListener('click', function () {
        moreButton.classList.toggle('open');
        extraFilters.classList.toggle('open');
    });


    document.querySelectorAll('.quick-chip').forEach(function (chip) {
        chip.addEventListener('click', function () {
            document.querySelectorAll('.quick-chip').forEach(other => other.classList.remove('active'));
            chip.classList.add('active');
            typeFilter.value = chip.dataset.type;
            fetchAndRenderCatalog();
        });
    });


    sortSelect.addEventListener('change', function () {
        fetchAndRenderCatalog();
    });


    searchText.addEventListener('input', function () {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(function () {
            fetchAndRenderCatalog();
        }, 250);
    });


    form.querySelectorAll('select, input[type="number"], input[type="checkbox"]').forEach(function (control) {
        control.addEventListener('change', function () {
            fetchAndRenderCatalog();
        });
    });


    document.querySelectorAll('.view-btn').forEach(function (button) {
        button.addEventListener('click', function () {
            document.querySelectorAll('.view-btn').forEach(other => other.classList.remove('active'));
            button.classList.add('active');
            currentView = button.dataset.view;
            updateView();
        });
    });


    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', function () {
            visibleCount += 18;
            renderCurrentPage();
        });
    }


    if (saveSearchBtn) {
        saveSearchBtn.addEventListener('click', async function () {
            const params = buildQueryParams();
            params.delete('sort');

            if (![...params.keys()].length) {
                window.AdriaBoatsAPI.showToast('Najprej izberi vsaj en filter.', true);
                return;
            }

            const suggested = [brandFilter.value, typeFilter.value, locationFilter.options[locationFilter.selectedIndex]?.text]
                .filter(Boolean).join(' · ') || 'Moje iskanje';

            const name = window.prompt('Kako naj poimenujem iskanje?', suggested);
            if (!name) return;

            try {
                await window.AdriaBoatsAPI.request('/api/saved-searches', {
                    method: 'POST',
                    body: { name, query: params.toString() }
                });
                window.AdriaBoatsAPI.showToast('Iskanje je shranjeno v Moj AdriaBoats.');
            } catch (err) {
                window.AdriaBoatsAPI.showToast(err.message, true);
            }
        });
    }


    // URL parametri iz domače strani, znamk ali shranjenega iskanja
    const params = new URLSearchParams(window.location.search);

    if (params.get('type')) {
        typeFilter.value = params.get('type');
        document.querySelectorAll('.quick-chip').forEach(function (chip) {
            chip.classList.toggle('active', chip.dataset.type === params.get('type'));
        });
    }

    if (params.get('location')) locationFilter.value = params.get('location');
    if (params.get('brand')) brandFilter.value = params.get('brand');
    if (params.get('condition')) conditionFilter.value = params.get('condition');
    if (params.get('fuel')) fuelFilter.value = params.get('fuel');
    if (params.get('drive')) driveFilter.value = params.get('drive');
    if (params.get('cabins')) cabinsFilter.value = params.get('cabins');
    if (params.get('seller')) sellerFilter.value = params.get('seller');
    if (params.get('price_min')) priceMin.value = params.get('price_min');
    if (params.get('price_max')) priceMax.value = params.get('price_max');
    if (params.get('year_min')) yearMin.value = params.get('year_min');
    if (params.get('year_max')) yearMax.value = params.get('year_max');
    if (params.get('length_min')) lengthMin.value = params.get('length_min');
    if (params.get('length_max')) lengthMax.value = params.get('length_max');
    if (params.get('sort')) sortSelect.value = params.get('sort');
    if (params.get('is_top') === '1') topOnly.checked = true;
    if (params.get('newer_only') === '1') newerOnly.checked = true;
    if (params.get('q')) searchText.value = params.get('q');


    populateBrands().then(function () {
        // Če je bil brand v URL-ju, ga nastavimo še po dinamičnem polnjenju selecta.
        if (params.get('brand')) brandFilter.value = params.get('brand');
        fetchAndRenderCatalog();
    });

    document.addEventListener('adriaboats:compare-updated', function () {
        renderCurrentPage();
        topGrid.querySelectorAll('.catalog-card').forEach(function (card) {
            const id = Number(card.dataset.boatId);
            const btn = card.querySelector('.compare-toggle');
            if (!btn) return;
            const active = window.AdriaboatsMarket.getCompareIds().includes(id);
            btn.classList.toggle('active', active);
            btn.innerHTML = `<i class="fa-solid fa-code-compare"></i> ${active ? 'Dodano' : 'Primerjaj'}`;
        });
    });

    window.addEventListener('adriaboats:boats-updated', function () {
        populateBrands().then(fetchAndRenderCatalog);
    });
});
