document.addEventListener('DOMContentLoaded', function () {

    // meni na telefonu
    const menuButton = document.querySelector('.menu-button');
    const nav = document.querySelector('.main-nav');

    if (menuButton && nav) {
        menuButton.addEventListener('click', function () {
            nav.classList.toggle('open');
        });
    }


    // hitra izbira teme
    const reasonCards = document.querySelectorAll('.reason-card');
    const topic = document.querySelector('#contactTopic');
    const formSection = document.querySelector('#sporocilo');

    reasonCards.forEach(function (card) {
        card.addEventListener('click', function () {
            const selectedTopic = card.dataset.topic;

            reasonCards.forEach(function (item) {
                item.classList.remove('selected');
            });

            card.classList.add('selected');

            if (topic) {
                topic.value = selectedTopic;
            }

            if (formSection) {
                formSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });


    // števec znakov v sporočilu
    const message = document.querySelector('textarea[name="message"]');
    const charCount = document.querySelector('#charCount');

    if (message && charCount) {
        message.setAttribute('maxlength', '800');

        message.addEventListener('input', function () {
            charCount.textContent = message.value.length;
        });
    }


    // Pošiljanje obrazca v SQLite podatkovno bazo preko /api/inquiries
    const contactForm = document.querySelector('#contactForm');
    const formSuccess = document.querySelector('#formSuccess');

    if (contactForm) {
        contactForm.addEventListener('submit', async function (event) {
            event.preventDefault();

            const submitBtn = contactForm.querySelector('.send-button');
            const origHtml = submitBtn.innerHTML;
            submitBtn.disabled = true;
            submitBtn.innerHTML = 'Pošiljam ... <i class="fa-solid fa-spinner fa-spin"></i>';

            const fd = new FormData(contactForm);
            const payload = {
                name: fd.get('name'),
                email: fd.get('email'),
                phone: fd.get('phone'),
                topic: fd.get('topic'),
                message: fd.get('message')
            };

            try {
                if (window.AdriaBoatsAPI) {
                    const res = await window.AdriaBoatsAPI.request('/api/inquiries', {
                        method: 'POST',
                        body: payload
                    });
                    if (formSuccess) {
                        formSuccess.querySelector('strong').textContent = 'Sporočilo je bilo uspešno poslano (št. #' + res.id + ').';
                        formSuccess.querySelector('span').textContent = 'Tvoje povpraševanje je shranjeno v podatkovni bazi AdriaBoats.';
                        formSuccess.classList.add('show');
                    }
                    window.AdriaBoatsAPI.showToast('Sporočilo je bilo uspešno poslano!');
                    contactForm.reset();
                    if (charCount) charCount.textContent = '0';
                }
            } catch (err) {
                if (window.AdriaBoatsAPI) {
                    window.AdriaBoatsAPI.showToast(err.message, true);
                }
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = origHtml;
            }
        });
    }


    // FAQ
    const faqItems = document.querySelectorAll('.faq-item');

    faqItems.forEach(function (item) {
        const button = item.querySelector('button');

        button.addEventListener('click', function () {
            const isOpen = item.classList.contains('open');

            faqItems.forEach(function (faq) {
                faq.classList.remove('open');
            });

            if (!isOpen) {
                item.classList.add('open');
            }
        });
    });


    // preprost reveal ob scrollu
    const elements = document.querySelectorAll('.reveal');

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1
        });

        elements.forEach(function (element) {
            observer.observe(element);
        });
    } else {
        elements.forEach(function (element) {
            element.classList.add('visible');
        });
    }

});
