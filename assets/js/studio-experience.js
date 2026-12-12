(() => {
  'use strict';
  const hero = document.querySelector('.index-page #hero-carousel');
  const consoleBar = document.querySelector('[data-studio-console]');
  const panel = document.querySelector('[data-studio-guide]');
  if (!hero || !consoleBar || !panel) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const power = consoleBar.querySelector('.studio-power');
  const status = consoleBar.querySelector('[data-studio-status]');
  const visual = () => hero.querySelector('.carousel-item.active .hero-visual');
  let powered = true;
  let effectTimer;
  function animateScreen(on) {
    clearTimeout(effectTimer);
    hero.querySelectorAll('.hero-visual').forEach(el => el.classList.remove('studio-power-on', 'studio-power-off'));
    const el = visual();
    if (!el || motion.matches) return;
    // Restart only when the user operates the switch, not on every scroll.
    void el.offsetWidth;
    el.classList.add(on ? 'studio-power-on' : 'studio-power-off');
    effectTimer = setTimeout(() => el.classList.remove('studio-power-on', 'studio-power-off'), on ? 640 : 380);
  }
  power.addEventListener('click', () => {
    powered = !powered;
    hero.classList.toggle('studio-screen-off', !powered);
    power.setAttribute('aria-pressed', String(powered));
    power.setAttribute('aria-label', powered ? 'Apagar visualización' : 'Encender visualización');
    power.querySelector('span').textContent = powered ? 'Apagar pantalla' : 'Encender pantalla';
    status.textContent = powered ? 'Visualización activa' : 'Visualización en reposo';
    animateScreen(powered);
  });
  hero.addEventListener('slid.bs.carousel', () => {
    clearTimeout(effectTimer);
    hero.querySelectorAll('.hero-visual').forEach(el => el.classList.remove('studio-power-on', 'studio-power-off'));
  });
  consoleBar.hidden = false;
  if (!motion.matches && hero.getBoundingClientRect().bottom > 0) animateScreen(true);

  const steps = [
    {topic:'Bienvenida', title:'Conoce lo que podemos construir contigo.', text:'Somos Listo en Línea. Creamos tecnología adaptada a tu negocio, desde sistemas de gestión hasta automatización e inteligencia artificial.', link:'#explore', action:'Explorar soluciones'},
    {topic:'Soluciones por industria', title:'Cada negocio tiene necesidades distintas.', text:'Desarrollamos herramientas para consultorios, hospitales, fraccionamientos y comercios. Podemos conectar tus procesos, información y atención a clientes en una solución personalizada.', link:'#explore', action:'Ver soluciones por industria'},
    {topic:'Proyectos y demos', title:'Prueba la experiencia antes de decidir.', text:'Explora nuestro portafolio y los demos públicos de clínica dental y fraccionamientos, con datos ficticios y sin iniciar sesión. También tenemos un laboratorio de inteligencia artificial.', link:'#portfolio', action:'Conocer proyectos y demos'},
    {topic:'Tu próximo paso', title:'Hablemos de tu operación.', text:'Cuéntanos qué necesitas mejorar. Podemos ayudarte a definir una solución, mostrarte una demostración y preparar una propuesta adaptada a tu negocio. También puedes conversar con nuestro asistente comercial.', link:'#contact', action:'Solicitar asesoría'}
  ];
  const launchers = [...document.querySelectorAll('.studio-guide-open')];
  const floating = document.querySelector('.studio-guide-launcher');
  const mute = panel.querySelector('.studio-guide-mute');
  const close = panel.querySelector('.studio-guide-close');
  const prev = panel.querySelector('[data-guide-prev]');
  const next = panel.querySelector('[data-guide-next]');
  const note = panel.querySelector('[data-guide-note]');
  const link = panel.querySelector('.studio-guide-link');
  const supported = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const speech = supported ? window.speechSynthesis : null;
  let current = 0, voiceOn = false, lastLauncher = floating, spoken = null, generation = 0;
  function cancelVoice() {
    generation++;
    if (speech && spoken) speech.cancel();
    spoken = null;
  }
  function syncVoice() {
    mute.setAttribute('aria-pressed', String(voiceOn));
    mute.setAttribute('aria-label', voiceOn ? 'Silenciar voz' : 'Activar voz');
    mute.firstElementChild.className = voiceOn ? 'bi bi-volume-up' : 'bi bi-volume-mute';
    note.textContent = !supported ? 'La voz no está disponible en este navegador. Puedes leer todos los pasos.' : voiceOn ? 'Voz sintética del navegador activada.' : 'Activa la voz si prefieres escuchar el recorrido.';
  }
  function speak() {
    cancelVoice();
    if (!voiceOn || !speech || panel.hidden || document.hidden) return;
    const version = generation;
    const step = steps[current];
    const utterance = new SpeechSynthesisUtterance(step.title + ' ' + step.text);
    utterance.lang = 'es-MX'; utterance.rate = .96; utterance.pitch = 1;
    const voices = speech.getVoices();
    const preferred = voices.find(v => v.lang.toLowerCase() === 'es-mx' && v.localService) || voices.find(v => v.lang.toLowerCase() === 'es-mx') || voices.find(v => v.lang.toLowerCase().startsWith('es') && v.localService) || voices.find(v => v.lang.toLowerCase().startsWith('es'));
    if (preferred) utterance.voice = preferred;
    utterance.onend = () => { if (version === generation) spoken = null; };
    utterance.onerror = () => {
      if (version !== generation) return;
      spoken = null; voiceOn = false; syncVoice();
      note.textContent = 'No se pudo reproducir la voz. El recorrido sigue disponible en texto.';
    };
    spoken = utterance;
    try { speech.speak(utterance); }
    catch (_) { spoken = null; voiceOn = false; syncVoice(); note.textContent = 'La voz no está disponible. Continúa leyendo.'; }
  }
  function render() {
    const step = steps[current];
    panel.querySelector('[data-guide-step]').textContent = String(current + 1).padStart(2,'0') + ' / 04';
    panel.querySelector('[data-guide-topic]').textContent = step.topic;
    panel.querySelector('[data-guide-title]').textContent = step.title;
    panel.querySelector('[data-guide-text]').textContent = step.text;
    link.setAttribute('href', step.link);
    link.firstChild.textContent = step.action + ' ';
    prev.disabled = current === 0;
    next.innerHTML = current === steps.length - 1 ? 'Finalizar <i class="bi bi-check2" aria-hidden="true"></i>' : 'Siguiente <i class="bi bi-chevron-right" aria-hidden="true"></i>';
    syncVoice();
  }
  function hide(restoreFocus = true) {
    cancelVoice();
    voiceOn = false;
    panel.hidden = true; floating.hidden = false;
    launchers.forEach(el => el.setAttribute('aria-expanded','false'));
    if (restoreFocus) (lastLauncher?.isConnected ? lastLauncher : floating).focus({preventScroll:true});
  }
  function show(event) {
    lastLauncher = event.currentTarget;
    panel.hidden = false; floating.hidden = true;
    launchers.forEach(el => el.setAttribute('aria-expanded','true'));
    render(); close.focus({preventScroll:true});
  }
  launchers.forEach(el => el.addEventListener('click', show));
  mute.disabled = !supported;
  mute.addEventListener('click', () => { voiceOn = !voiceOn; syncVoice(); if (voiceOn) speak(); else cancelVoice(); });
  close.addEventListener('click', () => hide());
  prev.addEventListener('click', () => { if (current > 0) { current--; render(); speak(); } });
  next.addEventListener('click', () => { if (current === steps.length - 1) { hide(); current = 0; return; } current++; render(); speak(); });
  link.addEventListener('click', () => hide(false));
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); hide(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelVoice(); voiceOn = false; syncVoice(); } });
  document.querySelector('#le-growth-launcher')?.addEventListener('click', () => { if (!panel.hidden) hide(false); });
  window.addEventListener('pagehide', cancelVoice);
  floating.hidden = false;
  render();
})();
