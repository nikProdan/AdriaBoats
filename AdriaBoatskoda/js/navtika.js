document.addEventListener('DOMContentLoaded', function () {

    // mobilni meni
    const menuButton = document.querySelector('.menu-button');
    const nav = document.querySelector('.main-nav');

    menuButton.addEventListener('click', function () {
        nav.classList.toggle('open');
    });


    // hiter iskalnik po kategorijah
    const finder = document.querySelector('#nauticsFinder');
    const search = document.querySelector('#nauticsSearch');
    const area = document.querySelector('#areaFilter');
    const message = document.querySelector('#finderMessage');
    const categoryCards = Array.from(document.querySelectorAll('.nautics-category'));

    function filterCategories() {
        const words = search.value.trim().toLowerCase();
        const selectedArea = area.value;
        let shown = 0;

        categoryCards.forEach(function (card) {
            const matchesText = !words || card.dataset.search.toLowerCase().includes(words);
            const matchesArea = !selectedArea || card.dataset.area === selectedArea;
            const show = matchesText && matchesArea;

            card.classList.toggle('hidden-card', !show);
            if (show) shown++;
        });

        message.classList.add('show');

        if (shown) {
            message.textContent = 'Prikazujem ' + shown + ' področij, ki se ujemajo z iskanjem.';
            document.querySelector('#oprema').scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
            message.textContent = 'Za to kombinacijo trenutno ni zadetkov. Poskusi z drugim izrazom ali področjem.';
        }
    }

    finder.addEventListener('submit', function (event) {
        event.preventDefault();
        filterCategories();
    });


    // hitri gumbi pod iskalnikom
    document.querySelectorAll('[data-jump]').forEach(function (button) {
        button.addEventListener('click', function () {
            area.value = button.dataset.jump;
            search.value = '';
            filterCategories();
        });
    });


    // mini planner
    const planner = document.querySelector('#routePlanner');
    const routeResult = document.querySelector('#routeResult');

    planner.addEventListener('submit', function (event) {
        event.preventDefault();

        const start = document.querySelector('#routeStart').value;
        const style = document.querySelector('#routeStyle').value;
        const pace = document.querySelector('#routePace').value;

        let days = '1 dan';
        if (style === 'weekend') days = '2–3 dni';
        if (style === 'tour') days = '4+ dni';

        let paceText = 'umirjen tempo z več postanki';
        if (pace === 'balanced') paceText = 'uravnotežen tempo';
        if (pace === 'active') paceText = 'aktivnejši tempo z več plovbe';

        routeResult.innerHTML = '<strong>' + start + '</strong> · ' + days + ' · ' + paceText +
            '. Pred odhodom preveri vreme, doseg, gorivo, karte in lokalne omejitve.';
    });


    // carousel vodičev
    const track = document.querySelector('.guide-track');
    const cards = document.querySelectorAll('.guide-card');
    const prev = document.querySelector('.guide-prev');
    const next = document.querySelector('.guide-next');

    let guideIndex = 0;

    function cardsPerView() {
        if (window.innerWidth <= 560) return 1;
        if (window.innerWidth <= 780) return 2;
        return 3;
    }

    function moveGuides() {
        const card = cards[0];
        const gap = 16;
        const cardWidth = card.getBoundingClientRect().width + gap;
        const max = Math.max(0, cards.length - cardsPerView());

        if (guideIndex > max) guideIndex = max;
        track.style.transform = 'translateX(-' + (guideIndex * cardWidth) + 'px)';
    }

    next.addEventListener('click', function () {
        const max = Math.max(0, cards.length - cardsPerView());
        guideIndex = guideIndex >= max ? 0 : guideIndex + 1;
        moveGuides();
    });

    prev.addEventListener('click', function () {
        const max = Math.max(0, cards.length - cardsPerView());
        guideIndex = guideIndex <= 0 ? max : guideIndex - 1;
        moveGuides();
    });

    window.addEventListener('resize', moveGuides);

});
