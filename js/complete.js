document.addEventListener('DOMContentLoaded', function () {

    const header = document.querySelector('.site-header');

    function updateHeader() {
        if (!header) return;
        header.classList.toggle('scrolled', window.scrollY > 24);
    }

    updateHeader();
    window.addEventListener('scroll', updateHeader, { passive: true });


    // Na starejših delih projekta razreda reveal nismo dodajali ročno.
    // Dodamo ga samo z JavaScriptom, zato vsebina ostane vidna tudi brez JS.
    document.querySelectorAll(
        '.category-card, .why-item, .section-title, .catalog-card, .nautics-category, .guide-card, .marina-card'
    ).forEach(function (item) {
        if (!item.classList.contains('reveal')) item.classList.add('reveal');
    });

    // elementi se ob scrollu nežno pojavijo
    const revealItems = document.querySelectorAll('.reveal');

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });

        revealItems.forEach(function (item) {
            observer.observe(item);
        });
    } else {
        revealItems.forEach(function (item) {
            item.classList.add('visible');
        });
    }


    // če je na novi strani mobilni meni, naj deluje tudi brez page-specific JS
    const menuButton = document.querySelector('.menu-button');
    const nav = document.querySelector('.main-nav');

    // Stare strani imajo svoj menu handler. Ta del je samo za nove podstrani.
    if (document.body.classList.contains('portal-page') && menuButton && nav) {
        menuButton.addEventListener('click', function () {
            nav.classList.toggle('open');
        });
    }
});
