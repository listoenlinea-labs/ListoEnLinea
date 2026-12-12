/**
* Template Name: KnightOne
* Template URL: https://bootstrapmade.com/knight-simple-one-page-bootstrap-template/
* Updated: Oct 16 2024 with Bootstrap v5.3.3
* Author: BootstrapMade.com
* License: https://bootstrapmade.com/license/
*/

(function() {
  "use strict";

  /**
   * Apply .scrolled class to the body as the page is scrolled down
   */
  function toggleScrolled() {
    const selectBody = document.querySelector('body');
    const selectHeader = document.querySelector('#header');

    if (!selectHeader) return;
    if (
      !selectHeader.classList.contains('scroll-up-sticky') &&
      !selectHeader.classList.contains('sticky-top') &&
      !selectHeader.classList.contains('fixed-top')
    ) return;

    window.scrollY > 100
      ? selectBody.classList.add('scrolled')
      : selectBody.classList.remove('scrolled');
  }

  document.addEventListener('scroll', toggleScrolled);
  window.addEventListener('load', toggleScrolled);

  /**
   * Mobile nav toggle
   */
  const mobileNavToggleBtn = document.querySelector('.mobile-nav-toggle');

  function mobileNavToogle() {
    document.querySelector('body').classList.toggle('mobile-nav-active');

    if (mobileNavToggleBtn) {
      mobileNavToggleBtn.classList.toggle('bi-list');
      mobileNavToggleBtn.classList.toggle('bi-x');
    }
  }

  if (mobileNavToggleBtn) {
    mobileNavToggleBtn.addEventListener('click', mobileNavToogle);
  }

  /**
   * Hide mobile nav on same-page/hash links
   */
  document.querySelectorAll('#navmenu a').forEach(navmenu => {
    navmenu.addEventListener('click', () => {
      if (document.querySelector('.mobile-nav-active')) {
        mobileNavToogle();
      }
    });
  });

  /**
   * Toggle mobile nav dropdowns
   */
  document.querySelectorAll('.navmenu .toggle-dropdown').forEach(navmenu => {
    navmenu.addEventListener('click', function(e) {
      e.preventDefault();

      if (this.parentNode) {
        this.parentNode.classList.toggle('active');
      }

      if (this.parentNode && this.parentNode.nextElementSibling) {
        this.parentNode.nextElementSibling.classList.toggle('dropdown-active');
      }

      e.stopImmediatePropagation();
    });
  });

  /**
   * Preloader
   */
  const preloader = document.querySelector('#preloader');
  if (preloader) {
    window.addEventListener('load', () => {
      preloader.remove();
    });
  }

  /**
   * Scroll top button
   */
  let scrollTop = document.querySelector('.scroll-top');

  function toggleScrollTop() {
    if (scrollTop) {
      window.scrollY > 100
        ? scrollTop.classList.add('active')
        : scrollTop.classList.remove('active');
    }
  }

  if (scrollTop) {
    scrollTop.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    });
  }

  window.addEventListener('load', toggleScrollTop);
  document.addEventListener('scroll', toggleScrollTop);

  /**
   * Animation on scroll function and init
   */
  function aosInit() {
    if (typeof AOS !== 'undefined') {
      AOS.init({
        duration: document.body.classList.contains('index-page') ? 460 : 600,
        easing: document.body.classList.contains('index-page') ? 'ease-out' : 'ease-in-out',
        once: true,
        mirror: false
      });
    }
  }

  // The landing page must not wait for secondary photographs to initialize.
  if (document.body.classList.contains('index-page') && document.getElementById('le-growth-launcher')) {
    aosInit();
    window.addEventListener('load', () => {
      if (typeof AOS !== 'undefined') AOS.refresh();
    }, { once: true });
  } else {
    window.addEventListener('load', aosInit);
  }

  // Homepage progressive enhancement: reveal each eligible element only once.
  // No hidden initial state, no load event, no per-scroll work, and no network.
  if (document.body.classList.contains('index-page') &&
      'IntersectionObserver' in window &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const selector = '[data-le-reveal], #about .bg-white, #mission-vision .bg-white, #services .service-item, #portfolio .solution-card, #pricing .commercial-plan, #recent-posts .thinking-card, #faq .commercial-question, #faq .faq-support';
    const items = Array.from(document.querySelectorAll(selector)).filter(el =>
      !el.closest('[data-aos]'));
    const reveal = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        el.classList.add('le-reveal-active');
        el.addEventListener('animationend', () => el.classList.remove('le-reveal-active'), { once: true });
      }
    }, { threshold: 0.12 });
    items.forEach(el => reveal.observe(el));
  }

  /**
   * Auto generate the carousel indicators
   */
  document.querySelectorAll('.carousel-indicators').forEach((carouselIndicator) => {
    const carousel = carouselIndicator.closest('.carousel');
    if (!carousel || (carousel.id === 'hero-carousel' && carousel.querySelector('.hero-play'))) return;

    const items = carousel.querySelectorAll('.carousel-item');
    if (!items.length) return;

    carouselIndicator.innerHTML = '';

    items.forEach((carouselItem, index) => {
      carouselIndicator.innerHTML += `
        <button
          type="button"
          data-bs-target="#${carousel.id}"
          data-bs-slide-to="${index}"
          ${index === 0 ? 'class="active" aria-current="true"' : ''}
          aria-label="Slide ${index + 1}">
        </button>
      `;
    });
  });

  // Explicit opt-in to auto-rotation. Manual controls work without autoplay.
  const homeHero = document.querySelector('.index-page #hero-carousel');
  const heroPlay = homeHero?.querySelector('.hero-play');
  if (homeHero && heroPlay && window.bootstrap?.Carousel) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const carousel = bootstrap.Carousel.getOrCreateInstance(homeHero, { ride: false, pause: false, interval: 8000 });
    let playing = false;
    const stop = () => {
      carousel.pause();
      playing = false;
      heroPlay.setAttribute('aria-label', 'Reproducir carrusel');
      heroPlay.title = 'Reproducir carrusel';
      heroPlay.firstElementChild.className = 'bi bi-play-fill';
    };
    heroPlay.addEventListener('click', () => {
      if (playing || reduced.matches) { stop(); return; }
      playing = true;
      heroPlay.setAttribute('aria-label', 'Pausar carrusel');
      heroPlay.title = 'Pausar carrusel';
      heroPlay.firstElementChild.className = 'bi bi-pause-fill';
      carousel.cycle();
    });
    homeHero.addEventListener('focusin', event => { if (event.target !== heroPlay) stop(); });
    homeHero.addEventListener('pointerenter', stop);
    homeHero.querySelectorAll('[data-bs-slide], [data-bs-slide-to]').forEach(el => el.addEventListener('click', stop));
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    reduced.addEventListener('change', () => { if (reduced.matches) stop(); });
    if ('IntersectionObserver' in window) {
      const offscreen = new IntersectionObserver(entries => {
        if (entries.some(entry => !entry.isIntersecting)) stop();
      });
      offscreen.observe(homeHero);
    }
  }

  /**
   * Initiate glightbox
   */
  if (typeof GLightbox !== 'undefined') {
    GLightbox({
      selector: '.glightbox'
    });
  }

  /**
   * Initiate Pure Counter
   */
  if (typeof PureCounter !== 'undefined') {
    new PureCounter();
  }

  /**
   * Init isotope layout and filters
   */
  document.querySelectorAll('.isotope-layout').forEach(function(isotopeItem) {
    let layout = isotopeItem.getAttribute('data-layout') ?? 'masonry';
    let filter = isotopeItem.getAttribute('data-default-filter') ?? '*';
    let sort = isotopeItem.getAttribute('data-sort') ?? 'original-order';

    let isotopeContainer = isotopeItem.querySelector('.isotope-container');
    if (!isotopeContainer) return;

    let initIsotope;

    if (typeof imagesLoaded !== 'undefined' && typeof Isotope !== 'undefined') {
      imagesLoaded(isotopeContainer, function() {
        initIsotope = new Isotope(isotopeContainer, {
          itemSelector: '.isotope-item',
          layoutMode: layout,
          filter: filter,
          sortBy: sort
        });
      });
    }

    isotopeItem.querySelectorAll('.isotope-filters li').forEach(function(filters) {
      filters.addEventListener('click', function() {
        let activeFilter = isotopeItem.querySelector('.isotope-filters .filter-active');
        if (activeFilter) {
          activeFilter.classList.remove('filter-active');
        }

        this.classList.add('filter-active');

        if (initIsotope) {
          initIsotope.arrange({
            filter: this.getAttribute('data-filter')
          });
        }

        if (typeof aosInit === 'function') {
          aosInit();
        }
      }, false);
    });
  });

  /**
   * Frequently Asked Questions Toggle
   */
  document.querySelectorAll('.faq-item h3, .faq-item .faq-toggle').forEach((faqItem) => {
    faqItem.addEventListener('click', () => {
      if (faqItem.parentNode) {
        faqItem.parentNode.classList.toggle('faq-active');
      }
    });
  });

  /**
   * Init swiper sliders
   */
  function initSwiper() {
    if (typeof Swiper === 'undefined') return;

    document.querySelectorAll(".init-swiper").forEach(function(swiperElement) {
      let swiperConfigElement = swiperElement.querySelector(".swiper-config");
      if (!swiperConfigElement) return;

      let config = JSON.parse(swiperConfigElement.innerHTML.trim());

      if (swiperElement.classList.contains("swiper-tab") && typeof initSwiperWithCustomPagination === 'function') {
        initSwiperWithCustomPagination(swiperElement, config);
      } else {
        new Swiper('.slides-1', {
          speed: 600,
          loop: true,
          autoplay: {
            delay: 5000,
            disableOnInteraction: false
          },
          slidesPerView: 'auto',
          pagination: {
            el: '.swiper-pagination',
            clickable: true,
          },
          navigation: {
            nextEl: '.swiper-button-next',
            prevEl: '.swiper-button-prev',
          }
        });
      }
    });
  }

  window.addEventListener("load", initSwiper);

  /**
   * Correct scrolling position upon page load for URLs containing hash links.
   */
  window.addEventListener('load', function() {
    if (window.location.hash) {
      const section = document.querySelector(window.location.hash);
      if (section) {
        setTimeout(() => {
          let scrollMarginTop = getComputedStyle(section).scrollMarginTop;
          window.scrollTo({
            top: section.offsetTop - parseInt(scrollMarginTop),
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
          });
        }, 100);
      }
    }
  });

  /**
   * Navmenu Scrollspy
   */
  let navmenulinks = document.querySelectorAll('.navmenu a');

  function navmenuScrollspy() {
    navmenulinks.forEach(navmenulink => {
      if (!navmenulink.hash) return;

      let section = document.querySelector(navmenulink.hash);
      if (!section) return;

      let position = window.scrollY + 200;

      if (
        position >= section.offsetTop &&
        position <= (section.offsetTop + section.offsetHeight)
      ) {
        document.querySelectorAll('.navmenu a.active').forEach(link => link.classList.remove('active'));
        navmenulink.classList.add('active');
      } else {
        navmenulink.classList.remove('active');
      }
    });
  }

  window.addEventListener('load', navmenuScrollspy);
  document.addEventListener('scroll', navmenuScrollspy);

})();