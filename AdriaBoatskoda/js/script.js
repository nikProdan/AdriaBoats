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

    document.querySelector('#boatSearch').addEventListener('submit', function (event) {
        event.preventDefault();

        const button = this.querySelector('.search-button');
        const oldText = button.innerHTML;

        button.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Iščem ...';

        setTimeout(function () {
            button.innerHTML = oldText;
        }, 900);
    });


    // srčki na oglasih
    document.querySelectorAll('.favorite').forEach(function (button) {
        button.addEventListener('click', function () {
            button.classList.toggle('active');
        });
    });


    // carousel za čolne
    const boatTrack = document.querySelector('.boat-track');
    const boatCards = document.querySelectorAll('.boat-card');
    const boatPrev = document.querySelector('.boat-prev');
    const boatNext = document.querySelector('.boat-next');

    let boatIndex = 0;

    function boatsPerView() {
        if (window.innerWidth <= 560) return 1;
        if (window.innerWidth <= 1050) return 3;
        return 4;
    }

    function moveBoats() {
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


    // novice - 8 kartic in carousel
    const newsTrack = document.querySelector('.news-track');
    const newsCards = document.querySelectorAll('.news-card');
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

    makeNewsDots();


    window.addEventListener('resize', function () {
        const maxBoats = Math.max(0, boatCards.length - boatsPerView());
        if (boatIndex > maxBoats) boatIndex = maxBoats;

        moveBoats();
        moveNews();
    });

});
