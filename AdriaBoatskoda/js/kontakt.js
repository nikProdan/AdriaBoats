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


    // demo obrazec
    const contactForm = document.querySelector('#contactForm');
    const formSuccess = document.querySelector('#formSuccess');

    if (contactForm) {
        contactForm.addEventListener('submit', function (event) {
            event.preventDefault();

            if (formSuccess) {
                formSuccess.classList.add('show');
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
