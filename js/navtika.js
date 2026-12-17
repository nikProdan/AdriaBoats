document.addEventListener('DOMContentLoaded', function () {

    // mobilni meni
    const menuButton = document.querySelector('.menu-button');
    const nav = document.querySelector('.main-nav');

    menuButton.addEventListener('click', function () {
        nav.classList.toggle('open');
    });


    // hiter iskalnik po kategorijah in vodičih
    const finder = document.querySelector('#nauticsFinder');
    const search = document.querySelector('#nauticsSearch');
    const area = document.querySelector('#areaFilter');
    const message = document.querySelector('#finderMessage');
    const categoryCards = Array.from(document.querySelectorAll('.nautics-category'));

    async function filterCategories() {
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

        await loadGuides(selectedArea, words);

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


    // mini planner povezan z /api/nautics/plan-route
    const planner = document.querySelector('#routePlanner');
    const routeResult = document.querySelector('#routeResult');

    planner.addEventListener('submit', async function (event) {
        event.preventDefault();

        const start = document.querySelector('#routeStart').value;
        const style = document.querySelector('#routeStyle').value;
        const pace = document.querySelector('#routePace').value;

        try {
            if (window.AdriaBoatsAPI) {
                const res = await window.AdriaBoatsAPI.request('/api/nautics/plan-route', {
                    method: 'POST',
                    body: { start, style, pace }
                });
                routeResult.innerHTML = `
                    <strong>${res.start}</strong> · ${res.duration} · ${res.pace_text}<br>
                    <span style="display:block;margin-top:6px;"><b>Predlog rute:</b> ${res.itinerary}</span>
                `;
                return;
            }
        } catch (_) {}

        routeResult.innerHTML = '<strong>' + start + '</strong> · Predlog poti pripravljen.';
    });


    // carousel vodičev (dinamično iz API-ja)
    const track = document.querySelector('.guide-track');
    let cards = Array.from(document.querySelectorAll('.guide-card'));
    const prev = document.querySelector('.guide-prev');
    const next = document.querySelector('.guide-next');

    let guideIndex = 0;

    function cardsPerView() {
        if (window.innerWidth <= 560) return 1;
        if (window.innerWidth <= 780) return 2;
        return 3;
    }

    function moveGuides() {
        if (!cards.length) return;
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

    async function loadGuides(areaVal = '', qVal = '') {
        try {
            const params = new URLSearchParams();
            if (areaVal) params.set('area', areaVal);
            if (qVal) params.set('q', qVal);
            let list = [];
            if (window.AdriaBoatsAPI) {
                const data = await window.AdriaBoatsAPI.request('/api/nautics/guides?' + params.toString());
                list = data.guides || [];
            } else {
                list = (window.ADRIABOATS_DATA && window.ADRIABOATS_DATA.nautics_guides) || [];
            }
            if (!list.length) return;

            track.innerHTML = list.map(g => `
                <article class="guide-card" data-guide-id="${g.id}" style="cursor:pointer;">
                    <div class="guide-image" style="background-image: url('${g.image_url}');"></div>
                    <div class="guide-info">
                        <span>${g.category_label} · ${g.read_time}</span>
                        <h3>${g.title}</h3>
                        <p>${g.excerpt}</p>
                        <a href="vodic.html?id=${g.id}">Preberi vodič →</a>
                    </div>
                </article>
            `).join('');

            cards = Array.from(document.querySelectorAll('.guide-card'));
            guideIndex = 0;
            moveGuides();

            list.forEach(g => {
                const el = track.querySelector(`[data-guide-id="${g.id}"]`);
                if (el) {
                    el.addEventListener('click', function (e) {
                        if (e.target.closest('a')) return;
                        window.location.href = 'vodic.html?id=' + g.id;
                    });
                }
            });
        } catch (_) {
            const all = (window.ADRIABOATS_DATA && window.ADRIABOATS_DATA.nautics_guides) || [];
            const area = areaVal ? String(areaVal).toLowerCase() : '';
            const q = qVal ? String(qVal).toLowerCase() : '';
            const list = all.filter(g => (!area || g.area === area) && (!q || (g.title + ' ' + g.excerpt + ' ' + g.keywords).toLowerCase().includes(q)));
            if (list.length) {
                track.innerHTML = list.map(g => `
                    <article class="guide-card" data-guide-id="${g.id}" style="cursor:pointer;">
                        <div class="guide-image" style="background-image:url('${g.image_url}')"></div>
                        <div class="guide-info"><span>${g.category_label} · ${g.read_time}</span><h3>${g.title}</h3><p>${g.excerpt}</p><a href="vodic.html?id=${g.id}">Preberi vodič →</a></div>
                    </article>`).join('');
                cards = Array.from(track.querySelectorAll('.guide-card'));
                guideIndex = 0; moveGuides();
            }
        }
    }

    async function loadMarinasAndServices() {
        try {
            const mData = await window.AdriaBoatsAPI.request('/api/nautics/marinas');
            const mGrid = document.querySelector('.marina-grid');
            if (mGrid && mData.marinas && mData.marinas.length) {
                mGrid.innerHTML = mData.marinas.map(m => `
                    <article class="marina-card" data-marina-id="${m.id}" style="cursor:pointer;">
                        <div class="marina-image" style="background-image: url('${m.image_url}');"><span>${m.region}</span></div>
                        <div><h3>${m.title}</h3><p>${m.excerpt}</p><a href="marina.html?id=${m.id}">Poglej območje →</a></div>
                    </article>
                `).join('');

                mData.marinas.forEach(m => {
                    const el = mGrid.querySelector(`[data-marina-id="${m.id}"]`);
                    if (el) {
                        el.addEventListener('click', function (e) {
                            if (e.target.closest('a')) return;
                            window.location.href = 'marina.html?id=' + m.id;
                        });
                    }
                });
            }

            const sData = await window.AdriaBoatsAPI.request('/api/nautics/services');
            const sList = document.querySelector('.service-list');
            const iconMap = {
                motor: 'fa-gear',
                elektrika: 'fa-bolt',
                trup: 'fa-brush',
                transport: 'fa-truck'
            };
            if (sList && sData.services && sData.services.length) {
                sList.innerHTML = sData.services.map(s => `
                    <a href="servis.html?id=${s.id}" data-service-id="${s.id}">
                        <i class="fa-solid ${iconMap[s.category] || 'fa-wrench'}"></i>
                        <div><strong>${s.title}</strong><span>${s.subtitle}</span></div>
                        <b>→</b>
                    </a>
                `).join('');

                sData.services.forEach(s => {
                    const el = sList.querySelector(`[data-service-id="${s.id}"]`);
                    if (el) {
                        el.addEventListener('click', function (e) {
                            // povezava vodi na celotno servisno stran
                        });
                    }
                });
            }
        } catch (_) {}
    }

    loadGuides();
    loadMarinasAndServices();

    window.addEventListener('resize', moveGuides);

});
