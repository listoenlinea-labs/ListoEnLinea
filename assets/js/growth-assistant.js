(() => {
  'use strict';
  const script=document.currentScript;
  const api=new URL(script.dataset.api||'/growth-api/index.php',location.href);
  const logo=new URL('../img/icono/android-chrome-96x96.png',script.src).href;
  const wa='https://wa.me/523312306526';
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  const el=(tag,cls,text,parent)=>{const e=make(tag,cls,text);parent.append(e);return e;};
  const launcher=document.getElementById('le-growth-launcher');
  if(!launcher)return;
  const dialog=el('dialog','le-growth-dialog','',document.body);
  dialog.setAttribute('aria-label','Asistente de Listo en Línea');
  dialog.id='le-growth-chat';launcher.setAttribute('aria-controls',dialog.id);
  const shell=el('div','le-growth-shell','',dialog);
  const head=el('header','le-growth-head','',shell);
  const avatar=el('span','le-growth-avatar','',head);
  const img=el('img','','',avatar);img.alt='Listo en Línea';img.width=44;img.height=44;img.decoding='async';
  const title=el('div','','',head);el('strong','','Asistente Listo en Línea',title);el('small','','● Asistente virtual · 24/7',title);
  const close=el('button','le-growth-close','×',head);close.type='button';close.setAttribute('aria-label','Cerrar conversación');close.autofocus=true;
  const log=el('div','le-growth-log','',shell);log.setAttribute('role','log');log.setAttribute('aria-live','polite');
  const form=el('form','le-growth-compose','',shell);
  const input=el('textarea','','',form);input.placeholder='Escribe un mensaje…';input.maxLength=1200;input.rows=1;input.setAttribute('aria-label','Mensaje');input.required=true;
  const send=el('button','le-growth-send','',form);send.type='submit';send.setAttribute('aria-label','Enviar mensaje');send.innerHTML='<i class="bi bi-send-fill" aria-hidden="true"></i>';
  el('p','le-growth-note','IA de atención comercial. No compartas datos médicos, bancarios ni contraseñas. Los mensajes se procesan con un proveedor de IA.',shell);
  const history=[];let pending=false,leadOpen=false;
  const scroll=()=>{log.scrollTop=log.scrollHeight;};
  const fitInput=()=>{input.style.height='44px';const needed=input.scrollHeight+2;input.style.height=Math.min(100,Math.max(44,needed))+'px';input.style.overflowY=needed>100?'auto':'hidden';};
  input.addEventListener('input',fitInput);
  const bubble=(text,user=false)=>{const b=el('div','le-growth-bubble'+(user?' le-growth-user':''),'',log);el('span','',text,b);el('small','le-growth-time',new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'}),b);scroll();return b;};
  const human=()=>{const a=el('a','le-growth-link','Hablar con una persona por WhatsApp',log);a.href=wa;a.target='_blank';a.rel='noopener noreferrer';scroll();};
  async function request(action,body){
    const url=new URL(api);url.searchParams.set('action',action);
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),35000);
    try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'omit',signal:controller.signal,cache:'no-store'});if(!r.ok)throw Error('Solicitud no disponible');const data=await r.json();if(!data.ok)throw Error('Solicitud no disponible');return data;}finally{clearTimeout(timer);}
  }
  function lead(){
    if(leadOpen)return;leadOpen=true;
    const f=el('form','le-growth-lead','',log);el('strong','','Cuéntanos cómo contactarte',f);
    const fields={};
    for(const [key,label,type,max] of [['name','Tu nombre','text',100],['contact','Correo o WhatsApp','text',150],['need','¿Qué necesita tu negocio?','text',500]]){
      const l=el('label','',label,f);const x=el(key==='need'?'textarea':'input','','',l);if(key!=='need')x.type=type;x.maxLength=max;x.required=true;fields[key]=x;
    }
    const l=el('label','le-growth-consent','',f);const c=el('input','','',l);c.type='checkbox';c.required=true;l.append(document.createTextNode(' Autorizo a Listo en Línea a guardar estos datos y contactarme para atender mi solicitud.'));
    const btn=el('button','le-growth-link','Enviar solicitud',f);btn.type='submit';
    const cancel=el('button','le-growth-link','Cancelar',f);cancel.type='button';cancel.onclick=()=>{f.remove();leadOpen=false;};
    const status=el('p','','',f);status.setAttribute('role','status');
    f.addEventListener('submit',async e=>{e.preventDefault();btn.disabled=true;cancel.disabled=true;status.textContent='Enviando…';
      try{await request('lead',{name:fields.name.value,contact:fields.contact.value,need:fields.need.value,consent:c.checked});f.remove();leadOpen=false;bubble('¡Gracias! Registramos tu solicitud. Nuestro equipo podrá contactarte para conocer tu proyecto.');}
      catch{status.textContent='No pudimos registrar tu solicitud. Intenta de nuevo o utiliza WhatsApp.';btn.disabled=false;cancel.disabled=false;human();}});
    scroll();
  }
  async function talk(text){
    text=text.trim();if(!text||pending)return;
    pending=true;send.disabled=true;input.disabled=true;actions.querySelectorAll('button').forEach(b=>b.disabled=true);
    bubble(text,true);history.push({role:'user',content:text});
    const typing=el('div','le-growth-bubble le-growth-typing','Escribiendo…',log);scroll();
    try{const result=await request('chat',{messages:history.slice(-12)});if(typeof result.reply!=='string'||!result.reply.trim())throw Error('Respuesta inválida');typing.remove();bubble(result.reply);history.push({role:'assistant',content:result.reply});}
    catch{typing.remove();bubble('En este momento no pude conectarme. Si quieres, puedes dejar tu solicitud o escribirnos por WhatsApp.');human();}
    finally{pending=false;send.disabled=false;input.disabled=false;actions.querySelectorAll('button').forEach(b=>b.disabled=false);scroll();}
  }
  bubble('¡Hola! 👋 Soy el asistente de Listo en Línea. ¿Qué te gustaría mejorar en tu negocio?');
  const actions=el('div','le-growth-actions','',log);
  for(const text of ['Necesito un sistema','Automatización con IA','Solicitar cotización']){const b=el('button','',text,actions);b.type='button';b.onclick=()=>talk(text);}
  const capture=el('button','le-growth-link','Dejar mis datos / agendar demo',actions);capture.type='button';capture.onclick=lead;
  form.addEventListener('submit',e=>{e.preventDefault();const text=input.value.trim();if(text&&!pending){input.value='';fitInput();talk(text);}});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}});
  function resize(){
    if(!dialog.open)return;
    const v=window.visualViewport,w=v?.width||innerWidth,h=v?.height||innerHeight;
    const compact=h<500,atBottom=log.scrollHeight-log.clientHeight-log.scrollTop<48;
    const width=Math.max(1,Math.min(480,w-24)),height=Math.max(1,Math.min(690,h-(compact?12:24)));
    dialog.style.setProperty('--le-w',width+'px');dialog.style.setProperty('--le-h',height+'px');
    dialog.style.setProperty('--le-x',((v?.offsetLeft||0)+(w-width)/2)+'px');dialog.style.setProperty('--le-y',((v?.offsetTop||0)+(h-height)/2)+'px');
    dialog.classList.toggle('le-growth-compact',compact);if(atBottom)scroll();
  }
  launcher.disabled=false;
  launcher.onclick=()=>{if(dialog.open)return;if(!img.hasAttribute('src'))img.src=logo;dialog.showModal();launcher.setAttribute('aria-expanded','true');resize();scroll();};
  close.onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{launcher.setAttribute('aria-expanded','false');launcher.focus();});
  window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);window.visualViewport?.addEventListener('scroll',resize);
})();