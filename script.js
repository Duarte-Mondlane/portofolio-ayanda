'use strict';

const MODEL_VIEWER_CDN = 'https://unpkg.com/@google/model-viewer/dist/model-viewer.min.js';
const TYPEWRITER_LINES = [
  'Ayanda Cecilia Vilanculos',
  'Estudante de Informática',
  'Design, Web e Multimédia',
  'Blender 3D e Criação Visual',
];

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

let modelViewerLoader;

function setupTypewriter() {
  const typedName = $('#typedName');
  if (!typedName) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    typedName.textContent = TYPEWRITER_LINES[0];
    return;
  }

  let lineIndex = 0;
  let charIndex = 0;
  let isDeleting = false;

  const runTypewriter = () => {
    const currentLine = TYPEWRITER_LINES[lineIndex];

    charIndex += isDeleting ? -1 : 1;
    typedName.textContent = currentLine.slice(0, Math.max(charIndex, 0));

    if (!isDeleting && charIndex === currentLine.length) {
      isDeleting = true;
      window.setTimeout(runTypewriter, 1500);
      return;
    }

    if (isDeleting && charIndex === 0) {
      isDeleting = false;
      lineIndex = (lineIndex + 1) % TYPEWRITER_LINES.length;
      window.setTimeout(runTypewriter, 420);
      return;
    }

    const delay = isDeleting ? 46 : 84;
    window.setTimeout(runTypewriter, delay);
  };

  typedName.textContent = '';
  window.setTimeout(runTypewriter, 360);
}

function setupMenu() {
  const menuToggle = $('#menuToggle');
  const navLinks = $('#navLinks');
  if (!menuToggle || !navLinks) return;

  menuToggle.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    menuToggle.classList.toggle('open', isOpen);
    menuToggle.setAttribute('aria-expanded', String(isOpen));
  });

  $$('#navLinks a').forEach((link) => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      menuToggle.classList.remove('open');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

function setupHeaderAndActiveLinks() {
  const header = $('#siteHeader');
  const sections = $$('main section[id]');
  const links = $$('.nav-links a');

  const syncState = () => {
    const scrollY = window.scrollY;
    header?.classList.toggle('scrolled', scrollY > 24);

    let currentSection = 'home';

    sections.forEach((section) => {
      const threshold = section.offsetTop - 140;
      if (scrollY >= threshold) currentSection = section.id;
    });

    links.forEach((link) => {
      const isActive = link.getAttribute('href') === `#${currentSection}`;
      link.classList.toggle('active', isActive);
    });
  };

  window.addEventListener('scroll', syncState, { passive: true });
  syncState();
}

function setupRevealAnimations() {
  const revealItems = $$('.reveal');

  if (!('IntersectionObserver' in window)) {
    revealItems.forEach((item) => item.classList.add('visible'));
    animateSkillBars();
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;

      entry.target.classList.add('visible');

      if (entry.target.classList.contains('skill-card')) {
        const fill = entry.target.querySelector('.skill-progress-fill');
        const level = fill?.getAttribute('data-level');
        if (fill && level) fill.style.width = level;
      }

      observer.unobserve(entry.target);
    });
  }, { threshold: 0.18 });

  revealItems.forEach((item) => observer.observe(item));
}

function animateSkillBars() {
  $$('.skill-progress-fill').forEach((fill) => {
    const level = fill.getAttribute('data-level');
    if (level) fill.style.width = level;
  });
}

function loadModelViewerLibrary() {
  if (window.customElements?.get('model-viewer')) {
    return Promise.resolve();
  }

  if (modelViewerLoader) {
    return modelViewerLoader;
  }

  modelViewerLoader = new Promise((resolve, reject) => {
    const existingScript = document.querySelector('script[data-model-viewer-script="true"]');

    const handleLoad = () => {
      window.customElements.whenDefined('model-viewer').then(resolve).catch(reject);
    };

    const handleError = () => {
      reject(new Error('Falha ao carregar a biblioteca model-viewer.'));
    };

    if (existingScript) {
      existingScript.addEventListener('load', handleLoad, { once: true });
      existingScript.addEventListener('error', handleError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.type = 'module';
    script.src = MODEL_VIEWER_CDN;
    script.dataset.modelViewerScript = 'true';
    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    document.head.appendChild(script);
  }).catch((error) => {
    modelViewerLoader = undefined;
    throw error;
  });

  return modelViewerLoader;
}

function setupModelShowcase() {
  const stage = $('[data-model-stage]');
  if (!stage) return;

  const shell = stage.querySelector('[data-model-shell]');
  const viewer = stage.querySelector('.model-viewer');
  const status = stage.querySelector('[data-model-status]');
  const placeholder = stage.querySelector('.model-placeholder');
  const placeholderTitle = stage.querySelector('[data-model-placeholder-title]');
  const placeholderText = stage.querySelector('[data-model-placeholder-text]');

  if (!shell || !viewer || !status || !placeholder || !placeholderTitle || !placeholderText) return;

  const setPlaceholderCopy = (title, text) => {
    placeholderTitle.textContent = title;
    placeholderText.textContent = text;
  };

  const setState = (state, message, title, text) => {
    shell.classList.remove('is-loading', 'is-ready', 'has-error');
    viewer.classList.remove('is-ready');
    shell.classList.add(state);
    shell.setAttribute('aria-busy', state === 'is-loading' ? 'true' : 'false');
    status.textContent = message;
    setPlaceholderCopy(title, text);
  };

  const activateShowcase = async () => {
    if (shell.dataset.loaded === 'true' || shell.dataset.loading === 'true') return;

    const modelSrc = viewer.dataset.modelSrc;
    if (!modelSrc) {
      setState(
        'has-error',
        'O ficheiro GLB não está disponível nesta secção.',
        'Visualização indisponível',
        'Use o link secundário abaixo para abrir o ficheiro em separado.'
      );
      return;
    }

    shell.dataset.loading = 'true';
    setState(
      'is-loading',
      'A carregar o modelo 3D...',
      'A preparar o palco 3D',
      'A experiência interactiva está a ser carregada para esta secção.'
    );

    let settled = false;

    const finalizeReady = () => {
      if (settled) return;
      settled = true;
      shell.dataset.loaded = 'true';
      delete shell.dataset.loading;
      shell.classList.remove('is-loading');
      shell.classList.add('is-ready');
      shell.setAttribute('aria-busy', 'false');
      placeholder.classList.add('is-hidden');
      viewer.classList.add('is-ready');
      status.textContent = 'Modelo 3D pronto para explorar.';
    };

    const finalizeError = () => {
      if (settled) return;
      settled = true;
      delete shell.dataset.loading;
      setState(
        'has-error',
        'Não foi possível carregar o modelo 3D neste momento.',
        'Visualização indisponível',
        'Se preferir, abra o ficheiro GLB em separado através do link abaixo.'
      );
      placeholder.classList.remove('is-hidden');
    };

    viewer.addEventListener('load', finalizeReady, { once: true });
    viewer.addEventListener('error', finalizeError, { once: true });

    try {
      await loadModelViewerLibrary();
      viewer.setAttribute('src', modelSrc);
    } catch (error) {
      finalizeError();
    }
  };

  if (!('IntersectionObserver' in window)) {
    activateShowcase();
    return;
  }

  const observer = new IntersectionObserver((entries, instance) => {
    const [entry] = entries;
    if (!entry?.isIntersecting) return;

    instance.disconnect();
    activateShowcase();
  }, {
    rootMargin: '220px 0px',
    threshold: 0.12,
  });

  observer.observe(stage);
}

function setupContactForm() {
  const form = $('#contactForm');
  const feedback = $('#formFeedback');
  if (!form || !feedback) return;

  const fields = {
    name: $('#name'),
    email: $('#email'),
    subject: $('#subject'),
    message: $('#message'),
  };

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const clearErrors = () => {
    Object.values(fields).forEach((field) => field?.classList.remove('invalid'));
  };

  const showFeedback = (text, type) => {
    feedback.textContent = text;
    feedback.className = `form-feedback show ${type}`;
  };

  const markInvalid = (field) => {
    field?.classList.add('invalid');
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearErrors();

    const values = Object.fromEntries(
      Object.entries(fields).map(([key, field]) => [key, field?.value.trim() || ''])
    );

    if (!values.name || !values.email || !values.subject || !values.message) {
      Object.entries(fields).forEach(([key, field]) => {
        if (!values[key]) markInvalid(field);
      });

      showFeedback('Preencha todos os campos antes de enviar a mensagem.', 'error');
      return;
    }

    if (!emailRegex.test(values.email)) {
      markInvalid(fields.email);
      showFeedback('Introduza um endereço de email válido.', 'error');
      return;
    }

    const subject = encodeURIComponent(values.subject);
    const body = encodeURIComponent(
      `Nome: ${values.name}\nEmail: ${values.email}\n\nMensagem:\n${values.message}`
    );

    showFeedback('Mensagem validada com sucesso. O seu cliente de email será aberto.', 'success');

    window.setTimeout(() => {
      window.location.href =
        `mailto:ayandaceciliavilanculos@gmail.com?subject=${subject}&body=${body}`;
    }, 120);
  });

  form.addEventListener('reset', () => {
    clearErrors();
    feedback.textContent = '';
    feedback.className = 'form-feedback';
  });
}

window.addEventListener('DOMContentLoaded', () => {
  setupTypewriter();
  setupMenu();
  setupHeaderAndActiveLinks();
  setupRevealAnimations();
  setupModelShowcase();
  setupContactForm();
});
