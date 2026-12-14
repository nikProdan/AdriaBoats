document.addEventListener('DOMContentLoaded', function () {

    const menuButton = document.querySelector('.menu-button');
    const nav = document.querySelector('.main-nav');

    menuButton.addEventListener('click', function () {
        nav.classList.toggle('open');
    });


    const form = document.querySelector('#catalogFilters');
    const cards = Array.from(document.querySelectorAll('.catalog-card'));
    const normalGrid = document.querySelector('#allListings');
    const topSection = document.querySelector('#topAds');
    const resultCount = document.querySelector('#resultCount');
    const emptyResults = document.querySelector('#emptyResults');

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


    function numberValue(input) {
        if (!input.value) return null;
        return Number(input.value);
    }


    function cardMatches(card) {
        const d = card.dataset;
        const text = searchText.value.trim().toLowerCase();
        const minPrice = numberValue(priceMin);
        const maxPrice = numberValue(priceMax);
        const minYear = numberValue(yearMin);
        const maxYear = numberValue(yearMax);
        const minLength = numberValue(lengthMin);
        const maxLength = numberValue(lengthMax);

        if (text && !(d.name + ' ' + d.brand).toLowerCase().includes(text)) return false;
        if (typeFilter.value && d.type !== typeFilter.value) return false;
        if (brandFilter.value && d.brand !== brandFilter.value) return false;
        if (locationFilter.value && d.location !== locationFilter.value) return false;
        if (conditionFilter.value && d.condition !== conditionFilter.value) return false;
        if (fuelFilter.value && d.fuel !== fuelFilter.value) return false;
        if (driveFilter.value && d.drive !== driveFilter.value) return false;
        if (sellerFilter.value && d.seller !== sellerFilter.value) return false;

        if (cabinsFilter.value && Number(d.cabins) < Number(cabinsFilter.value)) return false;
        if (minPrice !== null && Number(d.price) < minPrice) return false;
        if (maxPrice !== null && Number(d.price) > maxPrice) return false;
        if (minYear !== null && Number(d.year) < minYear) return false;
        if (maxYear !== null && Number(d.year) > maxYear) return false;
        if (minLength !== null && Number(d.length) < minLength) return false;
        if (maxLength !== null && Number(d.length) > maxLength) return false;

        if (topOnly.checked && d.top !== '1') return false;
        if (newerOnly.checked && Number(d.year) < 2022) return false;

        return true;
    }


    function applyFilters() {
        let visible = 0;
        let visibleTop = 0;

        cards.forEach(function (card) {
            const show = cardMatches(card);
            card.style.display = show ? '' : 'none';

            if (show) {
                visible++;
                if (card.dataset.top === '1') visibleTop++;
            }
        });

        resultCount.textContent = visible;
        topSection.style.display = visibleTop ? '' : 'none';
        emptyResults.style.display = visible ? 'none' : 'block';
    }


    form.addEventListener('submit', function (event) {
        event.preventDefault();
        applyFilters();
    });


    document.querySelector('#resetFilters').addEventListener('click', function () {
        form.reset();
        document.querySelectorAll('.quick-chip').forEach(function (chip) {
            chip.classList.remove('active');
        });
        document.querySelector('.quick-chip[data-type=""]').classList.add('active');
        applyFilters();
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
            applyFilters();
        });
    });


    document.querySelectorAll('.listing-heart').forEach(function (heart) {
        heart.addEventListener('click', function () {
            heart.classList.toggle('active');
        });
    });


    const sortSelect = document.querySelector('#sortSelect');

    function sortNormalCards() {
        const normalCards = Array.from(normalGrid.querySelectorAll('.catalog-card'));
        const type = sortSelect.value;

        normalCards.sort(function (a, b) {
            if (type === 'price-low') return Number(a.dataset.price) - Number(b.dataset.price);
            if (type === 'price-high') return Number(b.dataset.price) - Number(a.dataset.price);
            if (type === 'year') return Number(b.dataset.year) - Number(a.dataset.year);
            if (type === 'length') return Number(b.dataset.length) - Number(a.dataset.length);

            return Number(b.dataset.year) - Number(a.dataset.year);
        });

        normalCards.forEach(function (card) {
            normalGrid.appendChild(card);
        });
    }

    sortSelect.addEventListener('change', sortNormalCards);


    document.querySelectorAll('.view-btn').forEach(function (button) {
        button.addEventListener('click', function () {
            document.querySelectorAll('.view-btn').forEach(function (other) {
                other.classList.remove('active');
            });

            button.classList.add('active');
            normalGrid.classList.toggle('list-view', button.dataset.view === 'list');
        });
    });


    // kategorije na domači strani lahko odprejo stran že s pravim filtrom
    const params = new URLSearchParams(window.location.search);
    const typeFromUrl = params.get('type');

    if (typeFromUrl) {
        typeFilter.value = typeFromUrl;

        document.querySelectorAll('.quick-chip').forEach(function (chip) {
            chip.classList.toggle('active', chip.dataset.type === typeFromUrl);
        });

        applyFilters();
    }

});
