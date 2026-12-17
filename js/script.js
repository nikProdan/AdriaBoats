document.addEventListener('DOMContentLoaded', function () {

    // mobilni meni
    const menuButton = document.querySelector('.menu-button');
    const nav = document.querySelector('.main-nav');

    menuButton.addEventListener('click', function () {
        nav.classList.toggle('open');
    });


    // glavni carousel
    const heroSlides = document.querySelectorAll('.hero-slide');
    const heroDots = document.querySelectorAll('.hero-dots .dot');
    const prevHero = document.querySelector('.hero-prev');
    const nextHero = document.querySelector('.hero-next');

    let heroIndex = 0;
    let heroTimer;

    function showHero(index) {
        if (index < 0) index = heroSlides.length - 1;
        if (index >= heroSlides.length) index = 0;

        heroIndex = index;

        heroSlides.forEach(function (slide) {
            slide.classList.remove('active');
        });

        heroDots.forEach(function (dot) {
            dot.classList.remove('active');
        });

        heroSlides[heroIndex].classList.add('active');
        heroDots[heroIndex].classList.add('active');
    }

    function startHero() {
        clearInterval(heroTimer);
        heroTimer = setInterval(function () {
            showHero(heroIndex + 1);
        }, 6000);
    }

    prevHero.addEventListener('click', function () {
        showHero(heroIndex - 1);
        startHero();
    });

    nextHero.addEventListener('click', function () {
        showHero(heroIndex + 1);
        startHero();
    });

    heroDots.forEach(function (dot) {
        dot.addEventListener('click', function () {
            showHero(Number(dot.dataset.slide));
            startHero();
        });
    });

    startHero();


    // tekst v iskalniku se spremeni ob izbiri
    document.querySelectorAll('.search-field select').forEach(function (select) {
        select.addEventListener('change', function () {
            const text = select.closest('.search-field').querySelector('strong');
            text.textContent = select.options[select.selectedIndex].text;
        });
    });

    // Iskalnik na domači strani preusmeri na katalog colni.html z ustreznimi filtri
    document.querySelector('#boatSearch').addEventListener('submit', function (event) {
        event.preventDefault();

        const formData = new FormData(this);
        const params = new URLSearchParams();

        const typeMap = {
            'Motorni čoln': 'motorni',
            'Jadrnica': 'jadrnica',
            'Jahta': 'jahta',
            'Gumenjak': 'gumenjak',
            'Jet ski': 'gumenjak'
        };
        const locMap = {
            'Slovenija': 'slovenija',
            'Hrvaška': 'hrvaska',
            'Italija': 'italija'
        };

        const rawType = formData.get('type');
        const rawLoc = formData.get('location');
        const rawPrice = formData.get('price');
        const rawLength = formData.get('length');

        if (rawType && typeMap[rawType]) params.set('type', typeMap[rawType]);
        if (rawLoc && locMap[rawLoc]) params.set('location', locMap[rawLoc]);

        if (rawPrice === 'do 50.000 €') params.set('price_max', '50000');
        else if (rawPrice === '50.000 - 150.000 €') { params.set('price_min', '50000'); params.set('price_max', '150000'); }
        else if (rawPrice === '150.000 - 500.000 €') { params.set('price_min', '150000'); params.set('price_max', '500000'); }
        else if (rawPrice === 'nad 500.000 €') params.set('price_min', '500000');

        if (rawLength === 'do 8 m') params.set('length_max', '8');
        else if (rawLength === '8 - 12 m') { params.set('length_min', '8'); params.set('length_max', '12'); }
        else if (rawLength === '12 - 18 m') { params.set('length_min', '12'); params.set('length_max', '18'); }
        else if (rawLength === 'nad 18 m') params.set('length_min', '18');

        const qs = params.toString();
        window.location.href = 'colni.html' + (qs ? '?' + qs : '');
    });


    // carousel za čolne (dinamično naloženi iz backend API-ja)
    const boatTrack = document.querySelector('.boat-track');
    const boatPrev = document.querySelector('.boat-prev');
    const boatNext = document.querySelector('.boat-next');
    let boatCards = Array.from(document.querySelectorAll('.boat-card'));
    let boatIndex = 0;

    function boatsPerView() {
        if (window.innerWidth <= 560) return 1;
        if (window.innerWidth <= 1050) return 3;
        return 4;
    }

    function moveBoats() {
        if (!boatCards.length) return;
        const firstCard = boatCards[0];
        const gap = 14;
        const cardWidth = firstCard.getBoundingClientRect().width + gap;
        boatTrack.style.transform = 'translateX(-' + (boatIndex * cardWidth) + 'px)';
    }

    boatNext.addEventListener('click', function () {
        const max = Math.max(0, boatCards.length - boatsPerView());
        boatIndex = Math.min(max, boatIndex + 1);
        moveBoats();
    });

    boatPrev.addEventListener('click', function () {
        boatIndex = Math.max(0, boatIndex - 1);
        moveBoats();
    });

    function typeLabel(t) {
        const map = { motorni: 'Motorni čoln', jadrnica: 'Jadrnica', jahta: 'Motorna jahta', gumenjak: 'Gumenjak', katamaran: 'Katamaran', jetski: 'Jet ski' };
        return map[t] || t;
    }

    async function loadFeaturedBoats() {
        if (!window.AdriaBoatsAPI) return;
        try {
            const data = await window.AdriaBoatsAPI.request('/api/boats?sort=newest');
            const boats = (data.boats || []).slice(0, 12);
            if (!boats.length) return;

            const favs = window.AdriaBoatsAPI.getFavoriteIds();
            boatTrack.innerHTML = boats.map(b => {
                const isFav = favs.has(b.id);
                const label = String(b.status || b.badge || '').toLowerCase();
                let tagHtml = '';
                if (b.is_top) tagHtml = '<span class="boat-tag dark">TOP</span>';
                else if (label.includes('zniž') || Number(b.old_price) > Number(b.price)) tagHtml = '<span class="boat-tag drop">CENA ZNIŽANA</span>';
                else if (label.includes('rezerv')) tagHtml = '<span class="boat-tag reserved">REZERVIRANO</span>';
                else if (b.condition === 'novo' || label.includes('nov')) tagHtml = '<span class="boat-tag">NOV OGLAS</span>';
                else if (Number(b.seller_verified) === 1) tagHtml = '<span class="boat-tag verified">PREVERJEN</span>';

                const priceHtml = Number(b.old_price) > Number(b.price)
                    ? `<span class="price home-price-drop"><del>${window.AdriaBoatsAPI.formatPrice(b.old_price)}</del>${window.AdriaBoatsAPI.formatPrice(b.price)}</span>`
                    : `<span class="price">${window.AdriaBoatsAPI.formatPrice(b.price)}</span>`;

                const inCompare = window.AdriaboatsMarket && window.AdriaboatsMarket.getCompareIds().includes(Number(b.id));
                return `
                    <article class="boat-card" data-boat-id="${b.id}" style="cursor:pointer;">
                        <div class="boat-photo">
                            <div class="boat-image" style="background-image: url('${b.image_url}');"></div>
                            ${tagHtml}
                            ${priceHtml}
                            <button class="quick-preview-button home-quick-preview" type="button" data-quick-preview="${b.id}" aria-label="Hiter pregled plovila">
                                <i class="fa-solid fa-eye"></i> Hiter pregled
                            </button>
                            <button class="favorite ${isFav ? 'active' : ''}" type="button" aria-label="Priljubljen">
                                <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
                            </button>
                            <button class="home-compare ${inCompare ? 'active' : ''}" type="button" data-home-compare="${b.id}" aria-label="Primerjaj">
                                <i class="fa-solid fa-code-compare"></i>
                            </button>
                        </div>
                        <div class="boat-info">
                            <small class="home-seller-line">${b.seller_name || b.brand}${Number(b.seller_verified) === 1 ? ' <i class="fa-solid fa-circle-check"></i>' : ''}</small>
                            <h3>${b.name}</h3>
                            <p>${b.length} m <span></span> ${b.year} <span></span> ${typeLabel(b.type)}</p>
                            <small><i class="fa-solid fa-location-dot"></i> ${b.location_city}</small>
                        </div>
                    </article>
                `;
            }).join('');

            boatCards = Array.from(document.querySelectorAll('.boat-card'));
            boatIndex = 0;
            moveBoats();

            boatCards.forEach(card => {
                const id = card.dataset.boatId;
                const boatImage = card.querySelector('.boat-image');
                if (boatImage) {
                    boatImage.style.cursor = 'zoom-in';
                    boatImage.addEventListener('click', function (e) {
                        e.stopPropagation();
                        if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.openBoatDetailModal(id);
                    });
                }
                card.querySelector('.favorite').addEventListener('click', function (e) {
                    e.stopPropagation();
                    window.AdriaBoatsAPI.toggleFavorite(id).then(function () {
                        document.dispatchEvent(new CustomEvent('adriaboats:favorites-updated'));
                    });
                });

                const compareButton = card.querySelector('[data-home-compare]');
                if (compareButton) {
                    compareButton.addEventListener('click', function (e) {
                        e.stopPropagation();
                        if (!window.AdriaboatsMarket) return;
                        const ids = window.AdriaboatsMarket.toggleCompare(id);
                        compareButton.classList.toggle('active', ids.includes(Number(id)));
                    });
                }

                const quickPreview = card.querySelector('[data-quick-preview]');
                if (quickPreview) {
                    quickPreview.addEventListener('click', function (e) {
                        e.stopPropagation();
                        if (window.AdriaBoatsAPI) window.AdriaBoatsAPI.openBoatDetailModal(id);
                    });
                }

                card.addEventListener('click', function () {
                    window.location.href = 'oglas.html?id=' + id;
                });
            });
        } catch (err) {
            // Obdrži statični fallback, če backend ni zagnan
            document.querySelectorAll('.favorite').forEach(function (button) {
                button.addEventListener('click', function () {
                    button.classList.toggle('active');
                });
            });
        }
    }


    // novice - dinamično naložene iz API-ja
    const newsTrack = document.querySelector('.news-track');
    let newsCards = Array.from(document.querySelectorAll('.news-card'));
    const newsPrev = document.querySelector('.news-prev');
    const newsNext = document.querySelector('.news-next');
    const newsDots = document.querySelector('.news-dots');

    let newsIndex = 0;

    function newsPerView() {
        if (window.innerWidth <= 560) return 1;
        if (window.innerWidth <= 820) return 2;
        return 3;
    }

    function maxNewsIndex() {
        return Math.max(0, newsCards.length - newsPerView());
    }

    function makeNewsDots() {
        newsDots.innerHTML = '';

        for (let i = 0; i <= maxNewsIndex(); i++) {
            const dot = document.createElement('button');

            if (i === newsIndex) dot.classList.add('active');

            dot.addEventListener('click', function () {
                newsIndex = i;
                moveNews();
            });

            newsDots.appendChild(dot);
        }
    }

    function moveNews() {
        if (!newsCards.length) return;
        const card = newsCards[0];
        const gap = 18;
        const cardWidth = card.getBoundingClientRect().width + gap;

        newsIndex = Math.min(newsIndex, maxNewsIndex());
        newsTrack.style.transform = 'translateX(-' + (newsIndex * cardWidth) + 'px)';

        makeNewsDots();
    }

    newsNext.addEventListener('click', function () {
        if (newsIndex < maxNewsIndex()) newsIndex++;
        else newsIndex = 0;

        moveNews();
    });

    newsPrev.addEventListener('click', function () {
        if (newsIndex > 0) newsIndex--;
        else newsIndex = maxNewsIndex();

        moveNews();
    });

    async function loadNews() {
        if (!window.AdriaBoatsAPI) return;
        try {
            const data = await window.AdriaBoatsAPI.request('/api/news');
            const items = data.news || [];
            if (!items.length) return;

            newsTrack.innerHTML = items.map(n => `
                <article class="news-card" data-news-id="${n.id}" style="cursor:pointer;">
                    <div class="news-image" style="background-image: url('${n.image_url}');"></div>
                    <div class="news-content">
                        <small>${n.date_label}</small>
                        <h3>${n.title}</h3>
                        <p>${n.excerpt}</p>
                        <a href="novica.html?id=${n.id}" data-read-news="${n.id}">Preberi več →</a>
                    </div>
                </article>
            `).join('');

            newsCards = Array.from(document.querySelectorAll('.news-card'));
            makeNewsDots();

            items.forEach(item => {
                const card = newsTrack.querySelector(`[data-news-id="${item.id}"]`);
                if (card) {
                    card.addEventListener('click', function (e) {
                        const link = e.target.closest('a');
                        if (link) return;
                        window.location.href = 'novica.html?id=' + item.id;
                    });
                }
            });
        } catch (_) {
            makeNewsDots();
        }
    }

    // Statične kartice so tudi klikljive, če backend trenutno ni zagnan.
    document.querySelectorAll('.boat-card[data-boat-id]').forEach(function (card) {
        card.style.cursor = 'pointer';
        card.addEventListener('click', function (event) {
            if (event.target.closest('.favorite')) return;
            window.location.href = 'oglas.html?id=' + card.dataset.boatId;
        });
    });

    makeNewsDots();
    loadFeaturedBoats();
    loadNews();

    window.addEventListener('adriaboats:boats-updated', loadFeaturedBoats);

    window.addEventListener('resize', function () {
        const maxBoats = Math.max(0, boatCards.length - boatsPerView());
        if (boatIndex > maxBoats) boatIndex = maxBoats;

        moveBoats();
        moveNews();
    });

});
