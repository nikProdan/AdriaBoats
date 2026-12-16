document.addEventListener('DOMContentLoaded', function () {

    const menuButton = document.querySelector('.menu-button');
    const nav = document.querySelector('.main-nav');

    menuButton.addEventListener('click', function () {
        nav.classList.toggle('open');
    });


    const form = document.querySelector('#catalogFilters');
    const normalGrid = document.querySelector('#allListings');
    const topGrid = document.querySelector('.top-grid');
    const topSection = document.querySelector('#topAds');
    const resultCount = document.querySelector('#resultCount');
    const emptyResults = document.querySelector('#emptyResults');
    const introStatStrong = document.querySelector('.intro-stat strong');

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

    function renderBoatCard(b, isTopCard) {
        const favs = window.AdriaBoatsAPI ? window.AdriaBoatsAPI.getFavoriteIds() : new Set();
        const isFav = favs.has(b.id);
        const priceStr = window.AdriaBoatsAPI ? window.AdriaBoatsAPI.formatPrice(b.price) : ('€ ' + b.price);

        const badgeHtml = isTopCard
            ? `<span class="premium-badge"><i class="fa-solid fa-star"></i> TOP</span>`
            : (b.badge ? `<span class="small-badge">${b.badge}</span>` : '');

        const specsHtml = isTopCard
            ? `<span><i class="fa-solid fa-ruler-horizontal"></i> ${b.length} m</span>
               <span><i class="fa-regular fa-calendar"></i> ${b.year}</span>
               <span><i class="fa-solid fa-gas-pump"></i> ${b.fuel || b.drive || '—'}</span>`
            : `<span>${b.length} m</span><span>${b.year}</span><span>${b.spec_summary || (b.cabins + ' kabine')}</span>`;

        return `
            <article class="catalog-card ${isTopCard ? 'top-ad' : ''}" data-boat-id="${b.id}" data-top="${b.is_top}">
                <div class="listing-photo" style="background-image: url('${b.image_url}');">
                    ${badgeHtml}
                    <button class="listing-heart ${isFav ? 'active' : ''}" type="button" aria-label="Priljubljen">
                        <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                    </button>
                    <span class="photo-count"><i class="fa-regular fa-images"></i> ${b.photo_count || 12}</span>
                </div>
                <div class="listing-body">
                    <div class="listing-name">
                        <div><small>${b.brand.toUpperCase()}</small><h3>${b.name}</h3></div>
                        <strong>${priceStr}</strong>
                    </div>
                    <div class="spec-row">${specsHtml}</div>
                    <div class="card-bottom">
                        <span><i class="fa-solid fa-location-dot"></i> ${b.location_city}</span>
                        <a href="#" data-detail-id="${b.id}">Podrobnosti <i class="fa-solid fa-arrow-right"></i></a>
                    </div>
                </div>
            </article>
        `;
    }

    function bindCardInteractions(container) {
        container.querySelectorAll('.catalog-card').forEach(card => {
            const id = card.dataset.boatId;
            const heart = card.querySelector('.listing-heart');
            if (heart) {
                heart.addEventListener('click', function (e) {
                    e.stopPropagation();
                    if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.toggleFavorite(id);
                });
            }
            card.querySelectorAll('[data-detail-id], .listing-photo, .listing-name').forEach(el => {
                el.style.cursor = 'pointer';
                el.addEventListener('click', function (e) {
                    e.preventDefault();
                    if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.openBoatDetailModal(id);
                });
            });
        });
    }

    async function fetchAndRenderCatalog() {
        if (!window.AdriaBoatsAPI) return;
        const sequence = ++requestSequence;
        try {
            const params = buildQueryParams();
            const queryString = params.toString();
            const newUrl = queryString ? ('colni.html?' + queryString) : 'colni.html';
            window.history.replaceState({}, '', newUrl);
            const data = await window.AdriaBoatsAPI.request('/api/boats?' + params.toString());
            if (sequence !== requestSequence) return;
            const allMatching = data.boats || [];
            const topBoats = allMatching.filter(b => Number(b.is_top) === 1);
            const regularBoats = allMatching.filter(b => Number(b.is_top) !== 1);

            topGrid.innerHTML = topBoats.map(b => renderBoatCard(b, true)).join('');
            normalGrid.innerHTML = regularBoats.map(b => renderBoatCard(b, false)).join('');

            bindCardInteractions(topGrid);
            bindCardInteractions(normalGrid);

            resultCount.textContent = allMatching.length;
            topSection.style.display = topBoats.length ? '' : 'none';
            emptyResults.style.display = allMatching.length ? 'none' : 'block';

            // Update overall active listing stat
            const stats = await window.AdriaBoatsAPI.request('/api/stats');
            if (introStatStrong && stats.total_boats !== undefined) {
                introStatStrong.textContent = stats.total_boats;
            }
        } catch (err) {
            if (sequence !== requestSequence) return;
            topGrid.innerHTML = '';
            normalGrid.innerHTML = '';
            resultCount.textContent = '0';
            topSection.style.display = 'none';
            emptyResults.style.display = 'block';
            emptyResults.querySelector('h3').textContent = 'Rezultatov ni mogoče naložiti.';
            emptyResults.querySelector('p').textContent = 'Preveri, ali je AdriaBoats strežnik zagnan.';
            console.warn('API katalog ni dosegljiv.', err);
            if (window.AdriaBoatsAPI) {
                window.AdriaBoatsAPI.showToast('API strežnik ni dosegljiv.', true);
            }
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
        document.querySelector('.quick-chip[data-type=""]').classList.add('active');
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
            document.querySelectorAll('.quick-chip').forEach(function (other) {
                other.classList.remove('active');
            });

            chip.classList.add('active');
            typeFilter.value = chip.dataset.type;
            fetchAndRenderCatalog();
        });
    });


    sortSelect.addEventListener('change', fetchAndRenderCatalog);

    searchText.addEventListener('input', function () {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(fetchAndRenderCatalog, 250);
    });

    form.querySelectorAll('select, input[type="number"], input[type="checkbox"]').forEach(function (control) {
        control.addEventListener('change', fetchAndRenderCatalog);
    });


    document.querySelectorAll('.view-btn').forEach(function (button) {
        button.addEventListener('click', function () {
            document.querySelectorAll('.view-btn').forEach(function (other) {
                other.classList.remove('active');
            });

            button.classList.add('active');
            normalGrid.classList.toggle('list-view', button.dataset.view === 'list');
        });
    });

    const loadMoreBtn = document.querySelector('.load-more');
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', function () {
            if (window.AdriaBoatsAPI) {
                window.AdriaBoatsAPI.showToast('Prikazani so vsi razpoložljivi oglasi iz baze podatkov.');
            }
        });
    }


    // Preberi URL parametre (npr. iz domačega iskalnika ali kategorij)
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

    fetchAndRenderCatalog();
    window.addEventListener('adriaboats:boats-updated', fetchAndRenderCatalog);

});
