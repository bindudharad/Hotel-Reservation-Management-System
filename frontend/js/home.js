/* ==========================================================================
   GrandStay Home — Motion, Scroll Parallax, Subtle 3D Tilt & Safe Public Catalog
   ========================================================================== */
(function () {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const fmtRate = (val) =>
    `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  const fmtCurrency = (val) =>
    `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  /* 1. Preloader dismissal */
  function dismissPreloader() {
    const preloader = document.getElementById('preloader');
    if (!preloader) return;
    setTimeout(() => {
      preloader.classList.add('is-done');
    }, prefersReduced ? 0 : 620);
  }

  /* 2. Scroll Progress Hairline */
  function initScrollProgress() {
    const bar = document.getElementById('scrollProgressBar');
    if (!bar) return;
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - doc.clientHeight;
      const pct = scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0;
      bar.style.width = `${pct}%`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* 3. Scroll-Triggered Staggered Reveals */
  function initRevealObserver() {
    const els = document.querySelectorAll('.reveal');
    if (prefersReduced || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    els.forEach((el) => io.observe(el));
  }

  /* 4. Smooth Scroll-Linked Column Parallax (Plumbline #how gallery) */
  function initParallaxColumns() {
    if (prefersReduced) return;
    const items = Array.from(document.querySelectorAll('[data-parallax-speed]'));
    if (!items.length) return;

    const currentOffsets = new Map(items.map((el) => [el, 0]));
    let rafId = null;

    function tick() {
      const vh = window.innerHeight || 900;
      const desktop = window.innerWidth >= 1024;
      let needsMore = false;

      items.forEach((el) => {
        const speed = desktop ? Number(el.dataset.parallaxSpeed || 0) : 0;
        const rect = el.getBoundingClientRect();
        const centerDelta = (rect.top + rect.height * 0.5 - vh * 0.5) / vh;
        const targetY = Math.max(-46, Math.min(46, centerDelta * speed * -1));
        const prev = currentOffsets.get(el) || 0;
        const next = prev + (targetY - prev) * 0.12;
        currentOffsets.set(el, next);
        if (Math.abs(targetY - next) > 0.15) needsMore = true;
        el.style.transform = desktop ? `translate3d(0, ${next.toFixed(2)}px, 0)` : 'none';
      });

      if (needsMore) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    }

    function schedule() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    schedule();
  }

  /* 5. Subtle 3D Perspective Tilt on Hero Suite Showcase */
  function initHero3DTilt() {
    if (prefersReduced) return;
    const wrap = document.getElementById('heroVisualWrap');
    const stage = document.getElementById('heroTiltStage');
    if (!wrap || !stage) return;

    wrap.addEventListener('mousemove', (e) => {
      const rect = wrap.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rotateY = x * 11;
      const rotateX = -y * 9;
      stage.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
    });

    wrap.addEventListener('mouseleave', () => {
      stage.style.transform = 'rotateX(0deg) rotateY(0deg)';
    });
  }

  /* 6. Safe Public Room Catalog & Pricing Hydration from /api/public/overview */
  async function hydratePublicCatalog() {
    try {
      const res = await fetch('/api/public/overview');
      if (!res.ok) return;
      const payload = await res.json();
      const d = payload && payload.data;
      if (!d || !Array.isArray(d.room_types)) return;

      const priceMap = new Map(
        d.room_types.map((rt) => [String(rt.type_name).toLowerCase(), Number(rt.price_per_night)])
      );

      document.querySelectorAll('[data-room-price]').forEach((el) => {
        const key = String(el.dataset.roomPrice || '').toLowerCase();
        const price = priceMap.get(key);
        if (Number.isFinite(price)) {
          el.textContent = el.id === 'heroSuiteRate' ? `${fmtRate(price)}/nt` : `${fmtRate(price)} / night`;
        }
      });

      document.querySelectorAll('[data-room-price-full]').forEach((el) => {
        const key = String(el.dataset.roomPriceFull || '').toLowerCase();
        const price = priceMap.get(key);
        if (Number.isFinite(price)) {
          el.textContent = fmtCurrency(price);
        }
      });

      document.querySelectorAll('[data-room-total]').forEach((el) => {
        const key = String(el.dataset.roomTotal || '').toLowerCase();
        const nights = Number(el.dataset.nights || 1);
        const price = priceMap.get(key);
        if (Number.isFinite(price) && nights > 0) {
          el.textContent = fmtCurrency(price * nights);
        }
      });
    } catch {
      // Offline / static preview: keep neutral fallback labels without invented figures
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    dismissPreloader();
    initScrollProgress();
    initRevealObserver();
    initParallaxColumns();
    initHero3DTilt();
    hydratePublicCatalog();
  });
})();
