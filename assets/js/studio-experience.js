(() => {
  'use strict';
  const hero = document.querySelector('.index-page #hero-carousel');
  const panel = document.querySelector('[data-studio-guide]');
  if (!hero || !panel) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const section = hero.closest('#hero');
  const trigger = hero.querySelector('.hero-play');
  const film = section.querySelector('#hero-film');
  const video = film.querySelector('video');
  const mediaStatus = film.querySelector('[data-film-status]');
  const reel = film.querySelector('.hero-reel');
  const toggle = film.querySelector('[data-film-toggle]');
  const filmClose = film.querySelector('[data-film-close]');
  const scenes = [...reel.querySelectorAll('[data-reel-scene]')];
  const progress = reel.querySelector('.reel-progress');
  const carousel = window.bootstrap?.Carousel.getOrCreateInstance(hero, {ride:false,pause:false,interval:8000});
  let inView = true, hovered = false, focused = false;
  let filmOpen = false, filmPaused = false, elapsed = 0, last = 0, frame = 0, mediaGeneration = 0, sceneIndex = -1;
  const reelLength = 24000;
  function syncMotion() {
    const allowed = inView && !document.hidden && !filmOpen && !motion.matches;
    // Keep the screen and background alive when the pointer rests over the artwork.
    // Keyboard focus, reduced motion, a hidden tab or the film still pause decoration.
    section.classList.toggle('le-motion-live', allowed && !focused);
    // A slide selected by keyboard or touch must still draw its chart from the start.
    section.classList.toggle('le-chart-live', allowed);
    if (allowed && !hovered && !focused) carousel?.cycle(); else carousel?.pause();
  }
  // Only annotate small SVG primitives, not transformed parent groups.
  hero.querySelectorAll('.hero-art').forEach(svg => {
    [...svg.querySelectorAll('rect')].filter(r => Number(r.getAttribute('height')) <= 12 && Number(r.getAttribute('width')) >= 20 && Number(r.getAttribute('width')) <= 72).slice(0,9).forEach((r,i) => {
      r.classList.add('le-kpi-motion'); r.style.setProperty('--le-delay', (-i*.38)+'s');
    });
    [...svg.querySelectorAll('circle')].filter(r=>Number(r.getAttribute('r'))>=3&&Number(r.getAttribute('r'))<=5).slice(-3).forEach(r=>r.classList.add('le-dot-motion'));
  });
  hero.addEventListener('pointerenter',()=>{hovered=true;syncMotion();});
  hero.addEventListener('pointerleave',()=>{hovered=false;syncMotion();});
  hero.addEventListener('focusin',()=>{focused=true;syncMotion();});
  hero.addEventListener('focusout',()=>{requestAnimationFrame(()=>{focused=hero.contains(document.activeElement);syncMotion();});});
  motion.addEventListener('change',()=>{document.querySelector('.le-tv-boot')?.remove();syncMotion();});
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries=>{
      inView=entries[0].isIntersecting;
      if(!inView&&filmOpen) pauseFilm();
      syncMotion();
    },{threshold:.12}).observe(section);
  }
  if (!motion.matches && !location.hash && window.scrollY < 40) {
    const boot = document.createElement('div');
    boot.className = 'le-tv-boot'; boot.setAttribute('aria-hidden','true');
    const line=document.createElement('span');line.className='le-tv-line';boot.append(line);
    document.body.append(boot);
    line.addEventListener('animationend',()=>boot.remove(),{once:true});
    setTimeout(()=>boot.remove(),1000);
  }
  syncMotion();
  function syncFilmButton() {
    film.classList.toggle('is-paused',filmPaused);
    toggle.setAttribute('aria-label',filmPaused?'Reproducir presentación':'Pausar presentación');
    toggle.firstElementChild.className=filmPaused?'bi bi-play-fill':'bi bi-pause-fill';
  }
  function stopFrame(){cancelAnimationFrame(frame);frame=0;last=0;}
  function drawReel() {
    const index=Math.min(scenes.length-1,Math.floor(elapsed/(reelLength/scenes.length)));
    if(index!==sceneIndex){sceneIndex=index;scenes.forEach((s,i)=>s.hidden=i!==index);}
    const fraction=Math.min(1,elapsed/reelLength);
    progress.firstElementChild.style.transform='scaleX('+fraction+')';
    progress.setAttribute('aria-valuenow',String(Math.round(fraction*100)));
  }
  function tick(now){
    frame=0;
    if(!filmOpen||filmPaused||!video.hidden)return;
    if(last)elapsed=Math.min(reelLength,elapsed+Math.min(100,now-last));
    last=now;drawReel();
    if(elapsed>=reelLength){closeFilm();return;}
    frame=requestAnimationFrame(tick);
  }
  function pauseFilm(){
    filmPaused=true;stopFrame();video.pause();syncFilmButton();
  }
  function resumeFilm(){
    if(!filmOpen)return;
    filmPaused=false;
    if(video.hidden){
      if(elapsed>=reelLength){elapsed=0;drawReel();}
      stopFrame();frame=requestAnimationFrame(tick);
    }else{
      if(video.ended)video.currentTime=0;
      const token=mediaGeneration;
      video.play().catch(()=>{if(filmOpen&&!video.hidden&&!video.error&&token===mediaGeneration){filmPaused=true;syncFilmButton();}});
    }
    syncFilmButton();
  }
  // Optional same-origin media manifest. No network before an explicit media request.
  let mediaConfig;
  function getMedia(){
    if(!mediaConfig)mediaConfig=fetch('assets/media/studio-media.json',{credentials:'same-origin',cache:'no-cache'}).then(r=>r.ok?r.json():{}).catch(()=>({}));
    return mediaConfig;
  }
  function safeMedia(value,kind){
    if(typeof value!=='string')return '';
    const name=value.startsWith('assets/media/')?value.slice(13):'';
    const pattern=kind==='video'?/^[a-z0-9_-]+[.](mp4|webm)$/i:kind==='poster'?/^[a-z0-9_-]+[.](webp|jpg|png)$/i:/^[a-z0-9_-]+[.](mp3|m4a|wav|ogg)$/i;
    return pattern.test(name)?value:'';
  }
  function setMediaLoading(loading){
    film.setAttribute('aria-busy',String(loading));
    if(mediaStatus)mediaStatus.hidden=!loading;
  }
  function chooseVideo(config){
    const connection=navigator.connection;
    const lightweight=window.matchMedia('(max-width: 767.98px)').matches||connection?.saveData||/^(slow-2g|2g|3g)$/.test(connection?.effectiveType||'');
    return (lightweight&&safeMedia(config?.video_mobile,'video'))||safeMedia(config?.video,'video');
  }
  function openFilm(){
    if(filmOpen)return;
    if(!panel.hidden)hide(false);
    filmOpen=true;filmPaused=false;elapsed=0;sceneIndex=-1;
    const header = document.getElementById('header');
    section.style.setProperty('--film-header', Math.ceil(header?.getBoundingClientRect().height || 0)+'px');
    section.classList.add('le-film-open');
    document.body.classList.add('le-film-view');
    film.hidden=false;hero.inert=true;trigger.setAttribute('aria-expanded','true');
    // Align the whole presentation below the fixed navigation, including on small screens.
    window.scrollTo({top:Math.max(0,window.scrollY+section.getBoundingClientRect().top),behavior:motion.matches?'instant':'smooth'});
    reel.hidden=false;video.hidden=true;film.classList.remove('is-video');drawReel();
    syncMotion();resumeFilm();filmClose.focus({preventScroll:true});
    const token=++mediaGeneration;
    getMedia().then(config=>{
      const src=chooseVideo(config);
      if(!src||!filmOpen||token!==mediaGeneration)return;
      stopFrame();
      video.poster=safeMedia(config?.poster,'poster');
      video.src=src;video.hidden=false;reel.hidden=true;film.classList.add('is-video');
      setMediaLoading(true);
      if(!filmPaused)resumeFilm();
    });
  }
  function closeFilm(restoreFocus=true){
    if(!filmOpen)return;
    mediaGeneration++;pauseFilm();filmOpen=false;setMediaLoading(false);
    video.removeAttribute('src');video.load();video.hidden=true;
    film.hidden=true;film.classList.remove('is-video');section.classList.remove('le-film-open');document.body.classList.remove('le-film-view');hero.inert=false;trigger.setAttribute('aria-expanded','false');
    if(restoreFocus){trigger.focus({preventScroll:true});trigger.scrollIntoView({block:'nearest',behavior:motion.matches?'instant':'smooth'});}
    syncMotion();
  }
  trigger.addEventListener('click',openFilm);
  filmClose.addEventListener('click',()=>closeFilm());
  toggle.addEventListener('click',()=>filmPaused?resumeFilm():pauseFilm());
  film.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();closeFilm();}});
  film.querySelector('.reel-cta').addEventListener('click',()=>closeFilm(false));
  video.addEventListener('error',()=>{
    if(!filmOpen||video.hidden)return;
    setMediaLoading(false);
    video.hidden=true;video.removeAttribute('src');video.load();reel.hidden=false;film.classList.remove('is-video');
    if(!filmPaused)resumeFilm();
  });
  video.addEventListener('playing',()=>setMediaLoading(false));
  video.addEventListener('loadeddata',()=>setMediaLoading(false));
  video.addEventListener('waiting',()=>{if(filmOpen&&!video.hidden&&!video.paused)setMediaLoading(true);});
  video.addEventListener('play',()=>{if(filmOpen&&!video.hidden){filmPaused=false;syncFilmButton();}});
  video.addEventListener('pause',()=>{if(filmOpen&&!video.hidden&&!video.error){filmPaused=true;syncFilmButton();}});
  video.addEventListener('ended',()=>{if(filmOpen&&!video.hidden)closeFilm();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&filmOpen)pauseFilm();syncMotion();});
  window.addEventListener('pagehide',()=>{if(filmOpen)closeFilm(false);});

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
  speech?.getVoices();
  let current = 0, voiceOn = false, lastLauncher = floating, spoken = null, generation = 0, guideAudio = null;
  function cancelVoice() {
    generation++;
    if (speech && spoken) speech.cancel();
    spoken = null;
    if (guideAudio) {guideAudio.pause();guideAudio.removeAttribute('src');guideAudio.load();guideAudio=null;}
  }
  function syncVoice() {
    mute.setAttribute('aria-pressed', String(voiceOn));
    mute.setAttribute('aria-label', voiceOn ? 'Silenciar voz' : 'Activar voz');
    mute.firstElementChild.className = voiceOn ? 'bi bi-volume-up' : 'bi bi-volume-mute';
    note.textContent = voiceOn ? 'Narración sintética activada.' : 'Activa la voz si prefieres escuchar el recorrido.';
  }
  function speak() {
    cancelVoice();
    if (!voiceOn || panel.hidden || document.hidden) return;
    const version = generation;
    const step = steps[current];
    getMedia().then(config=>{
      if(version!==generation||!voiceOn||panel.hidden||document.hidden)return;
      const src=safeMedia(config?.guide?.[current],'audio');
      if(src){
        const audio=new Audio(src);guideAudio=audio;
        note.textContent='Narración generada por IA.';
        let fallbackUsed=false;
        const fallback=()=>{if(fallbackUsed||version!==generation)return;fallbackUsed=true;audio.pause();guideAudio=null;speakBrowser(step,version);};
        audio.addEventListener('error',fallback,{once:true});
        audio.play().catch(fallback);
      }else speakBrowser(step,version);
    });
  }
  function speakBrowser(step,version){
    if(version!==generation||!voiceOn||panel.hidden||document.hidden)return;
    if(!speech){voiceOn=false;syncVoice();note.textContent='No hay voz disponible. Puedes leer todos los pasos.';return;}
    const utterance = new SpeechSynthesisUtterance(step.title + ' ' + step.text);
    utterance.lang='es-MX';utterance.rate=.96;utterance.pitch=1;
    const voices=speech.getVoices().filter(v=>/^es(?:-|$)/i.test(v.lang));
    const rank=v=>{
      const name=v.name||'';
      const male=/jorge|diego|raul|raúl|pablo|alvaro|álvaro|carlos|andres|andrés|alejandro|miguel|juan|daniel|enrique|rodrigo|gonzalo|male|masculin/i.test(name);
      const quality=/natural|neural|premium|enhanced/i.test(name);
      return (male?100:0)+(quality?65:0)+(/^es-MX$/i.test(v.lang)?40:/^es-US$/i.test(v.lang)?24:0)+(v.localService?4:0);
    };
    const preferred=voices.sort((a,b)=>rank(b)-rank(a))[0];
    if(preferred){utterance.voice=preferred;utterance.lang=preferred.lang; if(!/natural|neural|premium|enhanced/i.test(preferred.name||'')) utterance.pitch=.96;}
    note.textContent='Voz del dispositivo · la calidad depende de las voces instaladas.';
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
    if(filmOpen)closeFilm(false);
    lastLauncher = event.currentTarget;
    panel.hidden = false; floating.hidden = true;
    launchers.forEach(el => el.setAttribute('aria-expanded','true'));
    render(); close.focus({preventScroll:true});
  }
  launchers.forEach(el => el.addEventListener('click', show));
  mute.disabled = false;
  mute.addEventListener('click', () => { voiceOn = !voiceOn; syncVoice(); if (voiceOn) speak(); else cancelVoice(); });
  close.addEventListener('click', () => hide());
  prev.addEventListener('click', () => { if (current > 0) { current--; render(); speak(); } });
  next.addEventListener('click', () => { if (current === steps.length - 1) { hide(); current = 0; return; } current++; render(); speak(); });
  link.addEventListener('click', () => hide(false));
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); hide(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelVoice(); voiceOn = false; syncVoice(); } });
  document.querySelector('#le-growth-launcher')?.addEventListener('click', () => { if (!panel.hidden) hide(false); if(filmOpen)closeFilm(false); });
  window.addEventListener('pagehide', cancelVoice);
  floating.hidden = false;
  render();
})();

/* Homepage-only mobile layout enhancements. The real project links remain native. */
(() => {
  'use strict';
  if (!document.body.classList.contains('index-page')) return;
  const mobile = matchMedia('(max-width: 767.98px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const header=document.getElementById('header');
  const hero=document.getElementById('hero');
  const syncHeader=()=>hero?.style.setProperty('--le-header-height',Math.ceil(header?.getBoundingClientRect().height||76)+'px');
  syncHeader();
  if(header && 'ResizeObserver' in window) new ResizeObserver(syncHeader).observe(header);
  else window.addEventListener('resize',syncHeader,{passive:true});
  const timeline=document.querySelector('#pricing .plan-timeline');
  if(timeline && 'IntersectionObserver' in window && !reduced.matches){
    const timelineObserver=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return;
      timeline.classList.add('is-timeline-entering');
      timelineObserver.disconnect();
    },{threshold:.2});
    timelineObserver.observe(timeline);
  }
  const plans=[...document.querySelectorAll('#pricing .plan-disclosure')];
  const initialFaq=document.querySelector('#faq .commercial-question[open]');
  function layout(){
    plans.forEach(d=>d.open=!mobile.matches);
    if(initialFaq) initialFaq.open=!mobile.matches;
  }
  layout();
  mobile.addEventListener('change',layout);
  const rail=document.getElementById('project-rail');
  const toggle=document.querySelector('.project-rail-toggle');
  if(!rail||!toggle)return;
  let visible=false,paused=false,holding=false,focus=false,hover=false;
  let frame=0,last=0,direction=1,position=0,resumeAt=0;
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;last=0;rail.classList.remove('is-auto');
  }
  function allowed(){return mobile.matches&&!reduced.matches&&!document.hidden&&visible&&!paused&&!holding&&!focus&&!hover;}
  function tick(now){
    frame=0;
    if(!allowed()){stop();return;}
    if(now<resumeAt){last=0;frame=requestAnimationFrame(tick);return;}
    const max=rail.scrollWidth-rail.clientWidth;
    if(max<=1){stop();return;}
    if(!last){position=rail.scrollLeft;last=now;}
    position+=direction*Math.min(now-last,50)*.026;last=now;
    if((direction>0&&position>=max)||(direction<0&&position<=0)){
      position=Math.max(0,Math.min(max,position));
      direction=position===0?1:-1;
      resumeAt=now+700;last=0;
    }
    rail.classList.add('is-auto');
    rail.scrollLeft=position;
    frame=requestAnimationFrame(tick);
  }
  function sync(){if(!allowed()){stop();return;}if(!frame){position=rail.scrollLeft;frame=requestAnimationFrame(tick);}}
  function afterGesture(){holding=false;resumeAt=performance.now()+3200;sync();}
  rail.addEventListener('pointerdown',()=>{holding=true;stop();},{passive:true});
  window.addEventListener('pointerup',()=>{if(holding)afterGesture();},{passive:true});
  window.addEventListener('pointercancel',()=>{if(holding)afterGesture();},{passive:true});
  // Native mobile momentum scroll is not overridden; restart only after the last scroll.
  rail.addEventListener('scroll',()=>{if(!rail.classList.contains('is-auto'))resumeAt=performance.now()+3200;},{passive:true});
  rail.addEventListener('wheel',()=>{stop();resumeAt=performance.now()+3200;sync();},{passive:true});
  rail.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;sync();}});
  rail.addEventListener('pointerleave',()=>{hover=false;sync();});
  rail.addEventListener('focusin',()=>{focus=true;sync();});
  rail.addEventListener('focusout',()=>requestAnimationFrame(()=>{focus=rail.contains(document.activeElement);sync();}));
  toggle.addEventListener('click',()=>{
    paused=!paused;
    toggle.setAttribute('aria-pressed',String(paused));
    toggle.setAttribute('aria-label',paused?'Reanudar proyectos':'Pausar proyectos');
    toggle.firstElementChild.className=paused?'bi bi-play-fill':'bi bi-pause-fill';
    resumeAt=0;sync();
  });
  mobile.addEventListener('change',sync);
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.25}).observe(rail);
  // Without IntersectionObserver, leave the manually scrollable rail still.
})();
