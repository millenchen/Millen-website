// Millen Chen - Portfolio
// Script: IntersectionObserver scroll reveal + smooth scroll anchor links

document.addEventListener('DOMContentLoaded', function () {

    // -- Scroll reveal --
    // All elements with class 'reveal' start hidden (opacity 0, translateY 30px via CSS).
    // When they enter the viewport, 'visible' is added to trigger the transition.
    var revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, { threshold: 0.15 });

    document.querySelectorAll('.reveal').forEach(function (el) {
        revealObserver.observe(el);
    });

    // -- Smooth scroll for anchor links --
    document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
        anchor.addEventListener('click', function (e) {
            var target = document.querySelector(this.getAttribute('href'));
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

});
