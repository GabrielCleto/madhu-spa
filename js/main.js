(() => {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktopQuery = window.matchMedia('(min-width: 1024px)');
  const finePointerQuery = window.matchMedia('(pointer: fine)');

  const getWhatsAppNumber = () => {
    const cfg = window.ht_ctc_chat_var || {};
    return String(cfg.number || '551125066290').replace(/\D/g, '') || '551125066290';
  };

  const openSafeExternal = (url) => {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    if (win) {
      win.opener = null;
    }
  };

  const pushDataLayer = (payload) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);
  };

  /* ========================================================================
     1. Header sticky (.is-scrolled via IntersectionObserver + fallback)
     ======================================================================== */
  function initStickyHeader() {
    const header = document.getElementById('site-header');
    const sentinel = document.querySelector('.scroll-sentinel');
    if (!header) return;

    const setScrolled = (scrolled) => {
      header.classList.toggle('is-scrolled', scrolled);
    };

    if ('IntersectionObserver' in window && sentinel) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            setScrolled(!entry.isIntersecting);
          });
        },
        { threshold: 0 }
      );
      observer.observe(sentinel);
    } else {
      const onScroll = () => setScrolled(window.scrollY > 40);
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
  }

  /* ========================================================================
     2. Barra de progresso de leitura no topo (compositor-only scaleX)
     ======================================================================== */
  function initReadingProgress() {
    const topBar = document.getElementById('reading-progress');
    if (!topBar) return;

    let ticking = false;
    let active = false;

    const update = () => {
      ticking = false;
      if (!active) return;
      const doc = document.documentElement;
      const scrollable = Math.max(0, doc.scrollHeight - window.innerHeight);
      const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
      topBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!ticking && active) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    const syncState = () => {
      const shouldRun = !reducedMotionQuery.matches;
      if (shouldRun && !active) {
        active = true;
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        update();
      } else if (!shouldRun && active) {
        active = false;
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        topBar.style.transform = 'scaleX(0)';
      }
    };

    syncState();

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', syncState);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(syncState);
    }
  }

  /* ========================================================================
     3. Atmosfera Canvas 2D — poeira dourada / luz de vela flutuando calma
     ======================================================================== */
  function initHeroCanvas() {
    const hero = document.getElementById('inicio');
    const canvas = document.getElementById('hero-canvas');
    if (!hero || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let particles = [];
    let isVisible = true;
    let isRunning = false;
    let startTime = 0;

    const getParticleCount = () => {
      if (window.innerWidth >= 1024) return 22;
      if (window.innerWidth >= 768) return 12;
      return 8;
    };

    const BREATH_CYCLE_MS = 5500;
    const BREATH_FREQ = (2 * Math.PI) / BREATH_CYCLE_MS;

    const createParticle = (index, total) => {
      const isPrimary = Math.random() < 0.7;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 18 + Math.random() * 40,
        vy: -0.05 - Math.random() * 0.09,
        driftFreq: 0.00025 + Math.random() * 0.00035,
        breathFreq: BREATH_FREQ,
        phase: (index / Math.max(1, total)) * (Math.PI * 0.75) + (Math.random() - 0.5) * 0.35,
        rgb: isPrimary ? '246, 163, 28' : '210, 110, 75'
      };
    };

    const resize = () => {
      const rect = hero.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = getParticleCount();
      particles = Array.from({ length: targetCount }, (_, i) => createParticle(i, targetCount));
    };

    const drawFrame = (timestamp) => {
      const elapsed = timestamp - startTime;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.y += p.vy;
        p.x += Math.sin(elapsed * p.driftFreq + p.phase) * 0.18;

        if (p.y + p.r < 0) {
          p.y = height + p.r;
          p.x = Math.random() * width;
        }
        if (p.x + p.r < 0) p.x = width + p.r;
        if (p.x - p.r > width) p.x = -p.r;

        /* Respiração senoidal suave entre 0.06 e 0.16 */
        const breath = 0.5 + 0.5 * Math.sin(elapsed * p.breathFreq + p.phase);
        const alpha = 0.06 + breath * 0.1;

        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        gradient.addColorStop(0, `rgba(${p.rgb}, ${alpha.toFixed(3)})`);
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const loop = (timestamp) => {
      if (!isRunning) return;
      if (startTime === 0) startTime = timestamp;
      drawFrame(timestamp);
      rafId = window.requestAnimationFrame(loop);
    };

    const stop = () => {
      isRunning = false;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const syncState = () => {
      const shouldRun =
        !reducedMotionQuery.matches && isVisible && !document.hidden;

      if (shouldRun && !isRunning) {
        if (width === 0 || height === 0) resize();
        isRunning = true;
        rafId = window.requestAnimationFrame(loop);
      } else if (!shouldRun) {
        stop();
        if (reducedMotionQuery.matches) {
          ctx.clearRect(0, 0, width, height);
        }
      }
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isVisible = entry.isIntersecting;
            syncState();
          });
        },
        { threshold: 0.01 }
      );
      observer.observe(hero);
    }

    let resizeTimer = null;
    window.addEventListener(
      'resize',
      () => {
        if (resizeTimer) window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          if (!reducedMotionQuery.matches) resize();
        }, 160);
      },
      { passive: true }
    );

    document.addEventListener('visibilitychange', syncState);

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', syncState);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(syncState);
    }

    resize();
    syncState();
  }

  /* ========================================================================
     5. Paralaxe sutil de ponteiro (desktop + pointer fine, transform-only)
     ======================================================================== */
  function initPointerParallax() {
    const hero = document.getElementById('inicio');
    const heroBg = document.getElementById('hero-bg');
    if (!hero || !heroBg) return;

    let rafId = null;
    let active = false;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const tick = () => {
      rafId = null;
      if (!active) return;

      currentX += (targetX - currentX) * 0.06;
      currentY += (targetY - currentY) * 0.06;

      heroBg.style.transform = `translate3d(${(currentX * -8).toFixed(2)}px, ${(currentY * -6).toFixed(2)}px, 0) scale(1.04)`;

      if (Math.abs(targetX - currentX) > 0.005 || Math.abs(targetY - currentY) > 0.005) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (event) => {
      if (!active) return;
      const rect = hero.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      targetX = (event.clientX - rect.left) / rect.width - 0.5;
      targetY = (event.clientY - rect.top) / rect.height - 0.5;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      if (active && rafId === null) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const syncState = () => {
      const shouldRun =
        desktopQuery.matches && finePointerQuery.matches && !reducedMotionQuery.matches;

      if (shouldRun && !active) {
        active = true;
        hero.addEventListener('pointermove', onPointerMove, { passive: true });
        hero.addEventListener('pointerleave', onPointerLeave, { passive: true });
      } else if (!shouldRun && active) {
        active = false;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        hero.removeEventListener('pointermove', onPointerMove);
        hero.removeEventListener('pointerleave', onPointerLeave);
        heroBg.style.transform = '';
      }
    };

    syncState();

    if (typeof desktopQuery.addEventListener === 'function') {
      desktopQuery.addEventListener('change', syncState);
      reducedMotionQuery.addEventListener('change', syncState);
      finePointerQuery.addEventListener('change', syncState);
    } else if (typeof desktopQuery.addListener === 'function') {
      desktopQuery.addListener(syncState);
      reducedMotionQuery.addListener(syncState);
      finePointerQuery.addListener(syncState);
    }
  }

  /* ========================================================================
     6. Drawer mobile (#main-menu) com focus trap, Escape e retorno de foco
     ======================================================================== */
  function initMobileDrawer() {
    const drawer = document.getElementById('main-menu');
    const openBtn = document.getElementById('menu-toggle');
    if (!drawer || !openBtn) return;

    const panel = drawer.querySelector('.drawer__panel');
    const closeTriggers = drawer.querySelectorAll('[data-drawer-close]');
    const drawerLinks = drawer.querySelectorAll(
      '.drawer__link, .drawer__pill, .drawer__cta, .drawer__phone'
    );
    const focusableSelector =
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

    let closeTimer = null;
    let isOpen = false;

    const getFocusable = () =>
      Array.from(panel ? panel.querySelectorAll(focusableSelector) : []).filter(
        (el) => el.offsetParent !== null
      );

    const handleKeydown = (event) => {
      if (!isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key === 'Tab') {
        const focusable = getFocusable();
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (!panel || !panel.contains(active) || active === panel) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const openDrawer = () => {
      if (isOpen) return;
      isOpen = true;
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }

      drawer.hidden = false;
      drawer.setAttribute('aria-hidden', 'false');
      openBtn.setAttribute('aria-expanded', 'true');
      document.body.classList.add('is-drawer-open');

      window.requestAnimationFrame(() => {
        drawer.classList.add('is-open');
        const focusable = getFocusable();
        if (focusable.length > 0) {
          focusable[0].focus();
        } else if (panel) {
          panel.focus();
        }
      });

      document.addEventListener('keydown', handleKeydown);
    };

    const closeDrawer = () => {
      if (!isOpen) return;
      isOpen = false;

      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      openBtn.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('is-drawer-open');
      document.removeEventListener('keydown', handleKeydown);

      const finishHide = () => {
        if (!isOpen) {
          drawer.hidden = true;
        }
        openBtn.focus();
      };

      if (reducedMotionQuery.matches) {
        finishHide();
      } else {
        closeTimer = window.setTimeout(finishHide, 480);
      }
    };

    openBtn.addEventListener('click', openDrawer);
    closeTriggers.forEach((el) => el.addEventListener('click', closeDrawer));
    drawerLinks.forEach((link) => {
      link.addEventListener('click', () => {
        const href = link.getAttribute('href') || '';
        if (href.startsWith('#')) {
          closeDrawer();
        }
      });
    });

    const onViewportChange = (event) => {
      if (event.matches && isOpen) {
        closeDrawer();
      }
    };

    if (typeof desktopQuery.addEventListener === 'function') {
      desktopQuery.addEventListener('change', onViewportChange);
    } else if (typeof desktopQuery.addListener === 'function') {
      desktopQuery.addListener(onViewportChange);
    }
  }

  /* ========================================================================
     7. Filtros de Terapias e Terapeutas (acessível com aria-pressed + aria-live)
     ======================================================================== */
  function bindFilterGroup(buttons, cards, liveStatus, labels, hiddenClass) {
    if (!buttons.length || !cards.length) return;

    const applyFilter = (filterKey) => {
      let visibleCount = 0;

      buttons.forEach((btn) => {
        const key = btn.dataset.filter || btn.dataset.therapistFilter || 'all';
        const isActive = key === filterKey;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });

      cards.forEach((card) => {
        const matches = filterKey === 'all' || card.dataset.category === filterKey;
        if (hiddenClass) {
          card.classList.toggle(hiddenClass, !matches);
          card.hidden = !matches;
        } else {
          card.hidden = !matches;
        }
        if (matches) {
          visibleCount += 1;
          card.classList.add('is-visible');
        }
      });

      if (liveStatus) {
        const label = labels[filterKey] || 'itens';
        liveStatus.textContent = `Mostrando ${visibleCount} ${label}.`;
      }
    };

    buttons.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        applyFilter(btn.dataset.filter || btn.dataset.therapistFilter || 'all');
      });

      btn.addEventListener('keydown', (event) => {
        let nextIndex = -1;
        if (event.key === 'ArrowRight') nextIndex = (idx + 1) % buttons.length;
        if (event.key === 'ArrowLeft') nextIndex = (idx - 1 + buttons.length) % buttons.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = buttons.length - 1;

        if (nextIndex >= 0) {
          event.preventDefault();
          const target = buttons[nextIndex];
          target.focus();
          applyFilter(target.dataset.filter || target.dataset.therapistFilter || 'all');
        }
      });
    });
  }

  function initTherapiesFilter() {
    const filterButtons = Array.from(
      document.querySelectorAll('.therapies-filter .filter-tab[data-filter]')
    );
    const cards = Array.from(document.querySelectorAll('#therapies-grid .therapy-card'));
    const liveStatus = document.getElementById('therapies-live');
    bindFilterGroup(
      filterButtons,
      cards,
      liveStatus,
      {
        all: 'terapias',
        massagens: 'massagens',
        depilacao: 'opções de depilação'
      },
      ''
    );
  }

  function initTherapistsFilter() {
    const cards = Array.from(document.querySelectorAll('#therapists-grid .therapist-card'));
    if (cards.length === 0) return;

    const filterGroup = document.querySelector('[data-filter-group="therapists"], .therapists-filter');
    const filterButtons = Array.from(
      (filterGroup || document).querySelectorAll('[data-therapist-filter], [data-filter]')
    );
    const liveStatus = document.getElementById('therapists-live');
    bindFilterGroup(
      filterButtons,
      cards,
      liveStatus,
      {
        all: 'profissionais',
        massoterapeuta: 'massoterapeutas',
        depilacao: 'depiladora'
      },
      'is-filtered-out'
    );
  }

  /* ========================================================================
     8. Pré-agendamento Rápido via WhatsApp (client-side, zero PII em dataLayer)
        Suporta #prebooking-form, #booking-form e data-default-therapy
     ======================================================================== */
  function initPrebookingForm() {
    const forms = Array.from(
      document.querySelectorAll('#prebooking-form, #booking-form, [data-booking-form]')
    );
    if (forms.length === 0) return;

    forms.forEach((form) => {
      const therapySelect = form.querySelector('#booking-therapy, [name="therapy"]');
      const nameInput = form.querySelector('#booking-name, [name="name"]');
      const previewEl = form.querySelector('#booking-preview, [data-booking-preview]');
      const feedbackEl = form.querySelector('#booking-feedback, [data-booking-feedback]');
      if (!therapySelect || !previewEl) return;

      const defaultTherapy = (
        form.getAttribute('data-default-therapy') ||
        therapySelect.getAttribute('data-default-therapy') ||
        ''
      ).trim();

      if (defaultTherapy && therapySelect.tagName === 'SELECT') {
        const lowerDefault = defaultTherapy.toLowerCase();
        const matchOption = Array.from(therapySelect.options).find(
          (opt) =>
            opt.value.trim().toLowerCase() === lowerDefault ||
            opt.textContent.trim().toLowerCase() === lowerDefault
        );
        if (matchOption) {
          therapySelect.value = matchOption.value;
        }
      }

      const getPeriod = () => {
        const checkedRadio = form.querySelector('input[name="period"]:checked');
        if (checkedRadio) return checkedRadio.value;
        const periodSelect = form.querySelector('select[name="period"]');
        return periodSelect ? periodSelect.value : 'A combinar';
      };

      const sanitizeName = (raw) =>
        String(raw || '')
          .replace(/[\r\n\t]+/g, ' ')
          .trim()
          .slice(0, 60);

      const buildMessage = () => {
        const therapy = therapySelect.value || defaultTherapy || 'Quero orientação';
        const period = getPeriod();
        const name = nameInput ? sanitizeName(nameInput.value) : '';
        const base = `Olá! Gostaria de agendar ${therapy} no período: ${period}.`;
        return name ? `${base} Meu nome é ${name}.` : base;
      };

      const updatePreview = () => {
        previewEl.textContent = buildMessage();
      };

      therapySelect.addEventListener('change', updatePreview);
      form.querySelectorAll('input[name="period"], select[name="period"]').forEach((ctrl) => {
        ctrl.addEventListener('change', updatePreview);
      });
      if (nameInput) {
        nameInput.addEventListener('input', updatePreview);
      }

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const therapy = therapySelect.value || defaultTherapy || 'Quero orientação';
        const period = getPeriod();
        const message = buildMessage();
        const number = getWhatsAppNumber();
        const url = `https://api.whatsapp.com/send?phone=${encodeURIComponent(number)}&text=${encodeURIComponent(message)}`;

        pushDataLayer({
          event: 'whatsapp_prebooking_click',
          therapy,
          period,
          source: form.id || 'prebooking_form'
        });

        if (feedbackEl) {
          feedbackEl.textContent = 'Tudo pronto para o seu momento. Abrindo o WhatsApp em nova aba.';
          feedbackEl.hidden = false;
        }

        openSafeExternal(url);
      });

      updatePreview();
    });
  }

  /* ========================================================================
     8b. Lightbox Acessível da Galeria (#gallery-lightbox, DOM seguro)
     ======================================================================== */
  function initGalleryLightbox() {
    const lightbox = document.getElementById('gallery-lightbox');
    const triggers = Array.from(document.querySelectorAll('[data-lightbox-open]'));
    if (!lightbox || triggers.length === 0) return;

    const imgEl = document.getElementById('lightbox-img');
    const captionEl = document.getElementById('lightbox-caption');
    const counterEl = document.getElementById('lightbox-counter');
    const closeTriggers = Array.from(lightbox.querySelectorAll('[data-lightbox-close]'));
    const prevBtn = lightbox.querySelector('[data-lightbox-prev]');
    const nextBtn = lightbox.querySelector('[data-lightbox-next]');
    const dialogEl = lightbox.querySelector('.lightbox__dialog');
    const focusableButtons = Array.from(
      lightbox.querySelectorAll('.lightbox__btn, button:not([disabled])')
    );

    const items = triggers.map((btn, idx) => {
      const innerImg = btn.querySelector('img');
      return {
        btn,
        src: btn.getAttribute('data-lightbox-src') || (innerImg ? innerImg.getAttribute('src') || '' : ''),
        alt: btn.getAttribute('data-lightbox-alt') || (innerImg ? innerImg.getAttribute('alt') || '' : ''),
        caption:
          btn.getAttribute('data-lightbox-caption') ||
          (innerImg ? innerImg.getAttribute('alt') || '' : `Foto ${idx + 1}`)
      };
    });

    let currentIndex = 0;
    let lastTrigger = null;
    let isOpen = false;
    let closeTimer = null;

    const renderSlide = (index) => {
      const total = items.length;
      if (total === 0) return;
      currentIndex = (index + total) % total;
      const item = items[currentIndex];

      if (imgEl) {
        imgEl.setAttribute('src', item.src);
        imgEl.setAttribute('alt', item.alt);
      }
      if (captionEl) {
        captionEl.textContent = item.caption;
      }
      if (counterEl) {
        counterEl.textContent = `Foto ${currentIndex + 1} de ${total}`;
      }
    };

    const handleKeydown = (event) => {
      if (!isOpen) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        closeLightbox();
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        renderSlide(currentIndex - 1);
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        renderSlide(currentIndex + 1);
        return;
      }

      if (event.key === 'Tab' && focusableButtons.length > 0) {
        const first = focusableButtons[0];
        const last = focusableButtons[focusableButtons.length - 1];
        const active = document.activeElement;
        if (!dialogEl || !dialogEl.contains(active) || active === dialogEl) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    const openLightbox = (index, openerBtn) => {
      if (closeTimer) {
        window.clearTimeout(closeTimer);
        closeTimer = null;
      }
      lastTrigger = openerBtn || document.activeElement;
      isOpen = true;
      renderSlide(index);

      lightbox.hidden = false;
      document.body.classList.add('is-lightbox-open');

      const focusClose = () => {
        const closeBtn = lightbox.querySelector('.lightbox__btn--close');
        if (closeBtn) {
          closeBtn.focus();
        } else if (dialogEl) {
          dialogEl.focus();
        }
      };

      if (reducedMotionQuery.matches) {
        lightbox.classList.add('is-open');
        focusClose();
      } else {
        window.requestAnimationFrame(() => {
          lightbox.classList.add('is-open');
          focusClose();
        });
      }

      document.addEventListener('keydown', handleKeydown);
    };

    const closeLightbox = () => {
      if (!isOpen) return;
      isOpen = false;
      lightbox.classList.remove('is-open');
      document.body.classList.remove('is-lightbox-open');
      document.removeEventListener('keydown', handleKeydown);

      const finish = () => {
        if (!isOpen) {
          lightbox.hidden = true;
        }
        if (lastTrigger && typeof lastTrigger.focus === 'function') {
          lastTrigger.focus();
        }
      };

      if (reducedMotionQuery.matches) {
        finish();
      } else {
        closeTimer = window.setTimeout(finish, 380);
      }
    };

    triggers.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        openLightbox(idx, btn);
      });
    });

    closeTriggers.forEach((el) => {
      el.addEventListener('click', closeLightbox);
    });

    if (prevBtn) {
      prevBtn.addEventListener('click', () => renderSlide(currentIndex - 1));
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', () => renderSlide(currentIndex + 1));
    }
  }

  /* ========================================================================
     8c. Formulário de Carreiras (#careers-form, zero PII em dataLayer, DOM seguro)
     ======================================================================== */
  function initCareersForm() {
    const form = document.getElementById('careers-form');
    if (!form) return;

    const nameInput = document.getElementById('careers-name');
    const ageInput = document.getElementById('careers-age');
    const phoneInput = document.getElementById('careers-phone');
    const roleSelect = document.getElementById('careers-role');
    const msgInput = document.getElementById('careers-message');
    const previewEl = document.getElementById('careers-preview');
    const statusEl = document.getElementById('careers-status');
    const emailBtn = document.getElementById('careers-email-btn');

    const sanitizeLine = (val, maxLen) =>
      String(val || '')
        .replace(/[\r\n\t]+/g, ' ')
        .trim()
        .slice(0, maxLen);

    const sanitizeBlock = (val, maxLen) =>
      String(val || '')
        .replace(/\r\n/g, '\n')
        .trim()
        .slice(0, maxLen);

    const setFieldError = (input, errorMsg) => {
      if (!input) return;
      const errId = input.getAttribute('aria-describedby');
      const errEl = errId ? document.getElementById(errId.split(' ')[0]) : null;
      if (errorMsg) {
        input.setAttribute('aria-invalid', 'true');
        if (errEl) {
          errEl.textContent = errorMsg;
          errEl.hidden = false;
        }
      } else {
        input.removeAttribute('aria-invalid');
        if (errEl) {
          errEl.textContent = '';
          errEl.hidden = true;
        }
      }
    };

    const showStatus = (text, isError) => {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.classList.toggle('careers-form__status--error', Boolean(isError));
      statusEl.hidden = false;
    };

    const buildMessage = () => {
      const name = sanitizeLine(nameInput ? nameInput.value : '', 80) || '[Seu nome]';
      const age = sanitizeLine(ageInput ? ageInput.value : '', 3) || '[Idade]';
      const phone = sanitizeLine(phoneInput ? phoneInput.value : '', 30) || '[Telefone/WhatsApp]';
      const role = sanitizeLine(roleSelect ? roleSelect.value : '', 60) || 'Massoterapeuta';
      const exp = sanitizeBlock(msgInput ? msgInput.value : '', 1000) || '[Sua experiência e disponibilidade]';

      return [
        'Olá, equipe Madhu Spa! Gostaria de me candidatar a uma vaga.',
        `Nome: ${name}`,
        `Idade: ${age} anos`,
        `Telefone/WhatsApp: ${phone}`,
        `Especialidade: ${role}`,
        `Experiência / Mensagem: ${exp}`
      ].join('\n');
    };

    const updatePreview = () => {
      if (previewEl) {
        previewEl.textContent = buildMessage();
      }
    };

    const validate = () => {
      let firstInvalid = null;

      const nameVal = sanitizeLine(nameInput ? nameInput.value : '', 80);
      if (nameVal.length < 2) {
        setFieldError(nameInput, 'Informe seu nome completo (mínimo 2 caracteres).');
        firstInvalid = firstInvalid || nameInput;
      } else {
        setFieldError(nameInput, '');
      }

      const ageRaw = ageInput ? ageInput.value.trim() : '';
      const ageNum = Number(ageRaw);
      if (!ageRaw || Number.isNaN(ageNum) || ageNum < 18 || ageNum > 80) {
        setFieldError(ageInput, 'Informe uma idade válida (entre 18 e 80 anos).');
        firstInvalid = firstInvalid || ageInput;
      } else {
        setFieldError(ageInput, '');
      }

      const phoneVal = sanitizeLine(phoneInput ? phoneInput.value : '', 30);
      const phoneDigits = phoneVal.replace(/\D/g, '');
      if (phoneDigits.length < 10) {
        setFieldError(phoneInput, 'Informe um telefone ou WhatsApp válido com DDD.');
        firstInvalid = firstInvalid || phoneInput;
      } else {
        setFieldError(phoneInput, '');
      }

      const roleVal = sanitizeLine(roleSelect ? roleSelect.value : '', 60);
      if (!roleVal) {
        setFieldError(roleSelect, 'Selecione uma especialidade.');
        firstInvalid = firstInvalid || roleSelect;
      } else {
        setFieldError(roleSelect, '');
      }

      const msgVal = sanitizeBlock(msgInput ? msgInput.value : '', 1000);
      if (msgVal.length < 10) {
        setFieldError(msgInput, 'Conte brevemente sua experiência (mínimo 10 caracteres).');
        firstInvalid = firstInvalid || msgInput;
      } else {
        setFieldError(msgInput, '');
      }

      if (firstInvalid) {
        showStatus('Confira os campos destacados antes de enviar sua apresentação.', true);
        firstInvalid.focus();
        return false;
      }

      return true;
    };

    [nameInput, ageInput, phoneInput, msgInput].forEach((el) => {
      if (el) {
        el.addEventListener('input', () => {
          updatePreview();
          if (el.getAttribute('aria-invalid') === 'true') {
            setFieldError(el, '');
          }
        });
      }
    });
    if (roleSelect) {
      roleSelect.addEventListener('change', () => {
        updatePreview();
        if (roleSelect.getAttribute('aria-invalid') === 'true') {
          setFieldError(roleSelect, '');
        }
      });
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!validate()) return;

      const role = sanitizeLine(roleSelect ? roleSelect.value : '', 60);
      const number = getWhatsAppNumber();
      const message = buildMessage();
      const url = `https://api.whatsapp.com/send?phone=${encodeURIComponent(number)}&text=${encodeURIComponent(message)}`;

      pushDataLayer({
        event: 'careers_submit',
        channel: 'whatsapp',
        role
      });

      showStatus('Apresentação pronta. Abrindo o WhatsApp em nova aba.', false);
      openSafeExternal(url);
    });

    if (emailBtn) {
      emailBtn.addEventListener('click', () => {
        if (!validate()) return;

        const name = sanitizeLine(nameInput ? nameInput.value : '', 80);
        const role = sanitizeLine(roleSelect ? roleSelect.value : '', 60);
        const subject = `Candidatura Madhu Spa — ${name}`;
        const body = buildMessage();
        const mailUrl = `mailto:dkspaestetica@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

        pushDataLayer({
          event: 'careers_submit',
          channel: 'email',
          role
        });

        showStatus('Abrindo seu aplicativo de e-mail para dkspaestetica@gmail.com.', false);
        window.location.href = mailUrl;
      });
    }

    updatePreview();
  }

  /* ========================================================================
     9. Telemetria dos botões Agendar dos cards e links WhatsApp
     ======================================================================== */
  function initWhatsAppTracking() {
    document.querySelectorAll('[data-therapy-book]').forEach((link) => {
      link.addEventListener('click', () => {
        const therapy = link.getAttribute('data-therapy-book') || '';
        pushDataLayer({
          event: 'whatsapp_prebooking_click',
          therapy,
          period: 'A combinar',
          source: 'therapy_card'
        });
      });
    });

    document.querySelectorAll('[data-wa-source]').forEach((link) => {
      link.addEventListener('click', () => {
        const source = link.getAttribute('data-wa-source') || 'page_link';
        pushDataLayer({
          event: 'whatsapp_click',
          source
        });
      });
    });
  }

  /* ========================================================================
     10. Scroll-reveal (IntersectionObserver + fallback imediato)
     ======================================================================== */
  function initScrollReveal() {
    const items = document.querySelectorAll('[data-reveal]');
    if (items.length === 0) return;

    const revealAll = () => {
      items.forEach((el) => el.classList.add('is-visible'));
    };

    if (reducedMotionQuery.matches || !('IntersectionObserver' in window)) {
      revealAll();
      return;
    }

    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' }
    );

    items.forEach((el) => observer.observe(el));
  }

  /* ========================================================================
     11. Widget WhatsApp (#ht-ctc-chat) com dataLayer.push seguro
     ======================================================================== */
  function initWhatsAppWidget() {
    const widget = document.getElementById('ht-ctc-chat');
    if (!widget) return;

    widget.addEventListener('click', (event) => {
      event.preventDefault();

      const cfg = window.ht_ctc_chat_var || {};
      const number = getWhatsAppNumber();
      const preFilled = cfg.pre_filled || 'Olá! Gostaria de fazer um Agendamento.';
      const url = `https://api.whatsapp.com/send?phone=${encodeURIComponent(number)}&text=${encodeURIComponent(preFilled)}`;

      pushDataLayer({
        event: cfg.gtm_event_name || 'Click to Chat',
        type: 'chat',
        number,
        title: document.title,
        url: window.location.href,
        ref: 'dataLayer push'
      });

      openSafeExternal(url);
    });
  }

  /* ========================================================================
     12. Ritual de Chegada (#pausa — cue suave sincronizado em 5.5s)
         Zero aria-live spam; pausa em reduced motion, offscreen e aba oculta
     ======================================================================== */
  function initBreathRitual() {
    const section = document.getElementById('pausa');
    const cueEl = document.getElementById('breath-cue');
    if (!section || !cueEl) return;

    const CYCLE_MS = 5500;
    const PHASES = [
      { until: 2200, text: 'Inspire' },
      { until: 3100, text: 'Solte os ombros' },
      { until: CYCLE_MS, text: 'Expire' }
    ];

    let isVisible = false;
    let isRunning = false;
    let timerId = null;
    let fadeTimerId = null;
    let phaseIndex = 0;

    const clearTimers = () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
      if (fadeTimerId !== null) {
        window.clearTimeout(fadeTimerId);
        fadeTimerId = null;
      }
    };

    const setCueText = (text, instant) => {
      if (instant) {
        cueEl.textContent = text;
        cueEl.style.opacity = '1';
        return;
      }
      cueEl.style.opacity = '0';
      if (fadeTimerId !== null) window.clearTimeout(fadeTimerId);
      fadeTimerId = window.setTimeout(() => {
        fadeTimerId = null;
        if (!isRunning) return;
        cueEl.textContent = text;
        cueEl.style.opacity = '1';
      }, 180);
    };

    const scheduleNext = () => {
      if (!isRunning) return;
      const current = PHASES[phaseIndex];
      const prevUntil = phaseIndex === 0 ? 0 : PHASES[phaseIndex - 1].until;
      const waitMs = current.until - prevUntil;

      timerId = window.setTimeout(() => {
        timerId = null;
        if (!isRunning) return;
        phaseIndex = (phaseIndex + 1) % PHASES.length;
        setCueText(PHASES[phaseIndex].text, false);
        scheduleNext();
      }, waitMs);
    };

    const syncState = () => {
      if (reducedMotionQuery.matches) {
        isRunning = false;
        clearTimers();
        cueEl.hidden = true;
        cueEl.style.opacity = '';
        return;
      }

      cueEl.hidden = false;
      const shouldRun = isVisible && !document.hidden;

      if (shouldRun && !isRunning) {
        isRunning = true;
        phaseIndex = 0;
        setCueText(PHASES[0].text, true);
        scheduleNext();
      } else if (!shouldRun && isRunning) {
        isRunning = false;
        clearTimers();
        phaseIndex = 0;
        setCueText(PHASES[0].text, true);
      }
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isVisible = entry.isIntersecting;
            syncState();
          });
        },
        { threshold: 0.1 }
      );
      observer.observe(section);
    } else {
      isVisible = true;
    }

    document.addEventListener('visibilitychange', syncState);

    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', syncState);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(syncState);
    }

    syncState();
  }

  /* ========================================================================
     13. Áudio Ambiente Opt-in (Web Audio API, zero assets, zero innerHTML)
         Lazy init no 1º clique, fade 1.5s, sem persistência em storage
     ======================================================================== */
  function initAmbientSound() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (document.getElementById('ambient-sound-toggle')) return;

    const SVG_NS = 'http://www.w3.org/2000/svg';
    const FADE_SEC = 1.5;
    const BG_FADE_SEC = 0.3;

    const createSvgEl = (tag, attrs) => {
      const el = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach((key) => {
        el.setAttribute(key, attrs[key]);
      });
      return el;
    };

    const btn = document.createElement('button');
    btn.id = 'ambient-sound-toggle';
    btn.type = 'button';
    btn.className = 'ambient-sound-toggle';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Ativar som ambiente');
    btn.setAttribute('title', 'Ativar som ambiente');

    const svg = createSvgEl('svg', {
      viewBox: '0 0 24 24',
      width: '20',
      height: '20',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      focusable: 'false'
    });

    const speaker = createSvgEl('polygon', {
      points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5'
    });

    const slashGroup = createSvgEl('g', { class: 'ambient-sound-toggle__slash' });
    slashGroup.appendChild(createSvgEl('line', { x1: '22', y1: '9', x2: '16', y2: '15' }));
    slashGroup.appendChild(createSvgEl('line', { x1: '16', y1: '9', x2: '22', y2: '15' }));

    const wavesGroup = createSvgEl('g', { class: 'ambient-sound-toggle__waves' });
    wavesGroup.appendChild(
      createSvgEl('path', { d: 'M15.54 8.46a5 5 0 0 1 0 7.07' })
    );
    wavesGroup.appendChild(
      createSvgEl('path', { d: 'M19.07 4.93a10 10 0 0 1 0 14.14' })
    );

    svg.appendChild(speaker);
    svg.appendChild(slashGroup);
    svg.appendChild(wavesGroup);
    btn.appendChild(svg);
    document.body.appendChild(btn);

    let ctx = null;
    let masterGain = null;
    let isPlaying = false;
    let suspendTimer = null;

    const clearSuspendTimer = () => {
      if (suspendTimer !== null) {
        window.clearTimeout(suspendTimer);
        suspendTimer = null;
      }
    };

    const buildGraph = () => {
      if (ctx) return true;
      try {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.0001;
        masterGain.connect(ctx.destination);

        /* Ruído rosa 3s seamless (Paul Kellet 7-pole, pico <= 0.5) */
        const sampleRate = ctx.sampleRate || 44100;
        const length = Math.floor(sampleRate * 3);
        const buffer = ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);

        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        let maxAbs = 0;

        for (let i = 0; i < length; i += 1) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
          b6 = white * 0.115926;
          data[i] = sample;
          const abs = Math.abs(sample);
          if (abs > maxAbs) maxAbs = abs;
        }

        const scale = maxAbs > 0 ? 0.5 / maxAbs : 0.1;
        for (let i = 0; i < length; i += 1) {
          data[i] *= scale;
        }

        const noiseSource = ctx.createBufferSource();
        noiseSource.buffer = buffer;
        noiseSource.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        filter.Q.value = 0.7;

        const noiseGain = ctx.createGain();
        noiseGain.gain.value = 0.10;

        /* LFO ~0.08Hz modulando ganho da brisa entre 0.07 e 0.13 */
        const lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.08;
        const lfoDepth = ctx.createGain();
        lfoDepth.gain.value = 0.03;
        lfo.connect(lfoDepth);
        lfoDepth.connect(noiseGain.gain);

        noiseSource.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(masterGain);

        /* Drone harmônico quente (A2 110Hz + E3 165Hz) */
        const droneA = ctx.createOscillator();
        droneA.type = 'sine';
        droneA.frequency.value = 110;
        const droneAGain = ctx.createGain();
        droneAGain.gain.value = 0.016;
        droneA.connect(droneAGain);
        droneAGain.connect(masterGain);

        const droneE = ctx.createOscillator();
        droneE.type = 'sine';
        droneE.frequency.value = 165;
        const droneEGain = ctx.createGain();
        droneEGain.gain.value = 0.009;
        droneE.connect(droneEGain);
        droneEGain.connect(masterGain);

        noiseSource.start(0);
        lfo.start(0);
        droneA.start(0);
        droneE.start(0);
        return true;
      } catch (_) {
        ctx = null;
        masterGain = null;
        return false;
      }
    };

    const rampMaster = (target, durationSec) => {
      if (!ctx || !masterGain) return;
      try {
        const now = ctx.currentTime;
        const current = Math.max(0.0001, masterGain.gain.value);
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(current, now);
        masterGain.gain.linearRampToValueAtTime(target, now + durationSec);
      } catch (_) {
        /* silencia exceções defensivamente */
      }
    };

    const safeSuspend = () => {
      if (!ctx) return;
      try {
        if (ctx.state === 'running') {
          const p = ctx.suspend();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_) {
        /* silencia exceções defensivamente */
      }
    };

    const safeResume = () => {
      if (!ctx) return;
      try {
        if (ctx.state === 'suspended') {
          const p = ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_) {
        /* silencia exceções defensivamente */
      }
    };

    const updateButtonUI = (active) => {
      const label = active ? 'Desativar som ambiente' : 'Ativar som ambiente';
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    };

    btn.addEventListener('click', () => {
      clearSuspendTimer();

      if (!isPlaying) {
        if (!buildGraph()) return;
        isPlaying = true;
        updateButtonUI(true);
        safeResume();
        rampMaster(1.0, FADE_SEC);
      } else {
        isPlaying = false;
        updateButtonUI(false);
        rampMaster(0.0001, FADE_SEC);
        suspendTimer = window.setTimeout(() => {
          suspendTimer = null;
          if (!isPlaying) safeSuspend();
        }, 1550);
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (!ctx || !isPlaying) return;
      clearSuspendTimer();
      if (document.hidden) {
        rampMaster(0.0001, BG_FADE_SEC);
        suspendTimer = window.setTimeout(() => {
          suspendTimer = null;
          if (document.hidden) safeSuspend();
        }, 350);
      } else {
        safeResume();
        rampMaster(1.0, FADE_SEC);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initStickyHeader();
    initReadingProgress();
    initHeroCanvas();
    initPointerParallax();
    initMobileDrawer();
    initTherapiesFilter();
    initTherapistsFilter();
    initPrebookingForm();
    initGalleryLightbox();
    initCareersForm();
    initWhatsAppTracking();
    initScrollReveal();
    initWhatsAppWidget();
    initBreathRitual();
    initAmbientSound();
  });
})();
