'use strict';

// Одна рассылка создаёт по одному сообщению в личном диалоге с каждым адресатом.
const mail=(()=>{
  if(!school.staff) return {};
  const {role,teacher,courses,pupils,escape,audienceGroups,team}=school;
  const {contacts}=school.directory();
  const key='mail-'+role;
  const log=school.read(key,[]);
  const templates=[
    ['Подготовка к уроку','На следующее занятие принесите ткань, нитки в тон и портновские ножницы. Ткань заранее постирайте и проутюжьте.'],
    ['Перенос занятия','Занятие переносится. Новые дата и время — '],
    ['Напоминание','Напоминаю о предстоящем занятии. Если не сможете прийти, пожалуйста, сообщите заранее.']
  ];
  const people=Object.keys(pupils).filter(p=>!teacher||school.currentPupils.has(p));
  const colleagues=teacher?[]:Object.keys(contacts).filter(k=>['teacher','marina','maria'].includes(k));
  const person=id=>pupils[id]||team[id];
  const format=t=>new Date(t).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
  const track=()=>school.write(key,log);
  const draftKey='draft-'+role;
  const fresh=()=>({ids:[],groups:[],draft:'',files:[],when:''});
  let draft=school.read(draftKey,fresh());
  const persist=()=>school.write(draftKey,draft);
  function idsForRecipients() {
    return draft.ids.map(p=>{
      if(!teacher) return p;
      const group=[...draft.groups,...audienceGroups].find(k=>audienceGroups.includes(k)&&courses[k].people.includes(p));
      return school.contactId(p,group);
    }).filter(k=>Object.hasOwn(contacts,k)&&!contacts[k].locked);
  }
  function dispatchDue(){
    const due=log.filter(m=>!m.sent && m.at<=Date.now());
    for (const m of due) {
      m.entries=chats.broadcast(m.ids,m.text,m.files);
      m.sent=true;
      delete m.files;
    }
    if (due.length) track();
    return due.length;
  }
  window.setInterval(()=>{
    if (login.signedIn()&&dispatchDue()&&['mail','chats'].includes(currentPage)&&!dialog.open&&!$('.composer[data-capture]')) draw();
  },5000);
  function history() {
    const list=log.filter(m=>filter.mailState==='all'||(m.sent?'sent':'scheduled')===filter.mailState);
    const hasDraft=!!(draft.draft||draft.files.length);
    return `${teacher?faculty.back('chats','Чаты'):''}
      ${headline('Рассылки',`<a class="primary" href="#compose">${icon('Plus',18)}Создать</a>`)}
      <div class="mail-grid">
        <section class="panel">
          ${panelHead('Мои рассылки')}
          ${tabs('mailState',{all:'Все',sent:'Отправлены',scheduled:'По плану'},'Статус рассылки')}
          ${hasDraft&&filter.mailState==='all'?`<a href="#compose" class="row">${icon('FilePenLine')}<div class="row-body"><b>Черновик</b><span class="last-message">${escape(draft.draft||chatFiles.summary(draft.files))}</span></div>${icon('ChevronRight',18)}</a>`:''}
          ${list.map(m=>`<button class="row broadcast-row" data-report="${log.indexOf(m)}">
            <span class="operation-icon">${icon(m.sent?'Send':'AlarmClock')}</span>
            <span class="row-body"><span class="row-title">${m.sent?'Отправлено':'Запланировано'} · ${m.ids.length}</span>
            <span class="last-message">${escape(m.text||m.summary)}</span>
            <span class="row-sub">${format(m.at)}</span></span>${icon('ChevronRight',18)}</button>`).join('')||
            (hasDraft&&filter.mailState==='all'?'':`<div class="no-mail">${icon('Megaphone',34)}<b>${filter.mailState==='scheduled'?'Нет отложенных рассылок':'Здесь появятся ваши рассылки'}</b><p>Каждый получит личное сообщение и сможет ответить вам в своём чате.</p></div>`)}
        </section>
        <section class="panel template-list">${panelHead('Шаблоны')}
          ${templates.map(([name,body],i)=>`<button class="row" data-template="${i}"><span class="row-body"><b>${name}</b>
            <span class="row-sub">${body}</span></span>${icon('ChevronRight',18)}</button>`).join('')}
        </section>
      </div>`;
  }
  function report(m) {
    showSheet(m.sent?'Отчёт об отправке':'Отложенная рассылка',format(m.at),`<p class="mail-text">${escape(m.text)}</p>
      ${m.summary?`<p class="row-sub">${escape(m.summary)}</p>`:''}
      ${m.sent?'':`<button class="wide-link" data-cancel-mail>${icon('Trash2',17)}Отменить отправку</button>`}
      <h3 class="minor">Получатели · ${m.ids.length}</h3>
      ${m.ids.map(id=>`<a class="row" href="#chats?to=${id}"><span class="row-body"><b>${contacts[id].name}</b>
      <span class="row-sub" data-receipt="${id}">${m.sent?chats.delivery(id,m.entries[id]):'Запланировано'}</span></span>${icon('ChevronRight',18)}</a>`).join('')}`);
    if (!m.sent) {
      $('[data-cancel-mail]').onclick=()=>{
        if (m.sent) return report(m);
        const index=log.indexOf(m);
        if (index!==-1) log.splice(index,1);
        for (const f of m.files) chatFiles.remove(f);
        track();
        dialog.close();
        draw();
      };
    } else {
      const current=$('[data-receipt]');
      const refresh=()=>{
        if (!current?.isConnected || !dialog.open) return;
        for (const node of document.querySelectorAll('[data-receipt]')) {
          const id=node.dataset.receipt;
          node.textContent=chats.delivery(id,m.entries[id]);
        }
        if (Date.now()-m.at<9000) setTimeout(refresh,450);
      };
      refresh();
    }
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if (!button) return;
    if (button.dataset.report) return report(log[Number(button.dataset.report)]);
    if (button.dataset.template) {
      const fill=()=>{
        draft.draft=templates[Number(button.dataset.template)][1];
        persist();
        dialog.close();
        location.hash='compose';
      };
      if (!draft.draft) return fill();
      showSheet('Заменить текст черновика?','',`<p>Вложения и получатели сохранятся.</p><div class="sheet-actions"><button class="primary" data-replace>Заменить</button></div>`);
      $('[data-replace]').onclick=fill;
    }
  });
  const targets=Object.fromEntries(audienceGroups.map(k=>[k,courses[k].people]));
  if (!teacher) Object.assign(targets,{active:people.filter(p=>school.currentPupils.has(p)),alumni:people.filter(p=>!school.currentPupils.has(p)),team:colleagues});
  const titles={active:'Все ученики',alumni:'Выпускники',team:'Преподаватели'};
  function recipients(refresh){
    const checked=new Set(draft.ids);
    const selected=new Set(draft.groups);
    const pools=Object.keys(targets);
    const peopleList=[...people,...colleagues];
    showSheet('Получатели','Личная рассылка',`<div class="audience">
      <h3 class="minor">Учебные группы</h3>
      ${pools.map(k=>`${k==='active'?'<h3 class="minor">Другие списки</h3>':''}
        <label class="target"><input type="checkbox" data-pool="${k}"><span>${courses[k]?.title||titles[k]}
        ${courses[k]?`<small>${courses[k].code} · ${weekdays(courses[k])}</small>`:''}</span><b>${targets[k].length}</b></label>`).join('')}
      <h3 class="minor">Выбрать по имени</h3>
      <label class="staff-search">${icon('Search',18)}<input type="search" aria-label="Поиск получателя" placeholder="Поиск по имени"></label>
      ${peopleList.map(p=>`<label class="target"><input type="checkbox" data-pupil="${p}"><span>${person(p).name}
        <small>${pupils[p]?audienceGroups.filter(k=>courses[k].people.includes(p)).map(k=>courses[k].code).join(' · ')||'Выпускница':'Преподаватель'}</small></span></label>`).join('')}
      <div class="target-foot"><button class="text-link" data-reset>Сбросить</button><button class="primary" data-done></button></div>
      </div>`);
    function render() {
      for (const input of document.querySelectorAll('[data-pool]')) {
        const ids=targets[input.dataset.pool];
        input.checked=ids.every(p=>checked.has(p));
        input.indeterminate=!input.checked&&ids.some(p=>checked.has(p));
      }
      for (const input of document.querySelectorAll('[data-pupil]')) input.checked=checked.has(input.dataset.pupil);
      $('[data-done]').textContent='Готово · '+checked.size;
    }
    $('.audience').onchange=e=>{
      const {pool,pupil}=e.target.dataset;
      if (pool) {
        if (e.target.checked) {
          selected.add(pool);
          targets[pool].forEach(p=>checked.add(p));
        } else {
          selected.delete(pool);
          targets[pool].forEach(p=>{
            if (![...selected].some(k=>targets[k].includes(p))) checked.delete(p);
          });
        }
      }
      if (pupil) e.target.checked?checked.add(pupil):checked.delete(pupil);
      render();
    };
    $('.audience input[type=search]').oninput=e=>{
      for (const node of document.querySelectorAll('[data-pupil]')) node.parentElement.hidden=!person(node.dataset.pupil).name.toLowerCase().includes(e.target.value.toLowerCase().trim());
    };
    $('[data-reset]').onclick=()=>{checked.clear();selected.clear();render();};
    $('[data-done]').onclick=()=>{
      draft.ids=[...checked];
      draft.groups=[...selected];
      dialog.close();
      refresh();
    };
    render();
  }
  function page() {
    if (audienceGroups.includes(filter.staffGroup)) {
      draft.groups=[filter.staffGroup];
      draft.ids=[...courses[filter.staffGroup].people];
    }
    return `${faculty.back('mail','Мои рассылки')}${headline('Новая рассылка')}
      <div class="compose-grid">
        <section class="panel destination">
          ${panelHead('Получатели')}
          <button class="row" data-recipients><span class="operation-icon">${icon('UsersRound')}</span><span class="row-body"></span>${icon('ChevronRight',18)}</button>
          <p class="note">${icon('LockKeyhole',17)}Каждый получит одно личное сообщение, даже если учится в нескольких группах.</p>
        </section>
        <section class="panel write-mail">
          ${panelHead('Сообщение',`<button class="text-link" data-insert>Шаблоны ${icon('ChevronDown',16)}</button>`)}
          ${chats.composer()}
          <div class="send-later"><label><input type="checkbox" ${draft.when?'checked':''}>Отправить позже</label>
            <div ${draft.when?'':'hidden'}><input type="datetime-local" aria-label="Время отправки" value="${escape(draft.when)}">
            <p class="row-sub">По времени устройства. Для отправки оставьте этот кабинет открытым.</p></div></div>
          <button class="primary" data-preview>Проверить рассылку ${icon('ArrowRight',18)}</button>
          <p class="row-sub mail-hint" role="status"></p>
        </section>
      </div>`;
  }
  function mount(){
    const form=$('.write-mail .composer');
    const field=form.querySelector('textarea');
    const later=$('.send-later input[type=checkbox]');
    const time=$('.send-later input[type=datetime-local]');
    const check=$('[data-preview]');
    field.value=draft.draft;
    field.rows=4;
    function refresh(){
      draft.draft=field.value;
      draft.when=later.checked?time.value:'';
      persist();
      const names=draft.ids.map(id=>person(id).name);
      const desc=draft.groups.map(k=>courses[k]?.code||titles[k]).join(', ');
      $('[data-recipients] .row-body').innerHTML=`<b>${names.length?(desc||'Выбрано вручную')+' · '+names.length:'Выбрать получателей'}</b>
        <span class="row-sub">${names.length?names.slice(0,3).join(', ')+(names.length>3?' и ещё '+(names.length-3):''):'Группы или отдельные люди'}</span>`;
      form.classList.toggle('has-content',!!(draft.draft||draft.files.length));
      check.disabled=!!form.dataset.capture||!names.length||!(draft.draft.trim()||draft.files.length)||!chatFiles.ready(draft.files);
      $('.mail-hint').textContent=!names.length?'Выберите получателей':!draft.draft.trim()&&!draft.files.length?'Добавьте текст или вложение':'Черновик сохранён в этой вкладке';
    }
    field.oninput=refresh;
    chatFiles.mount(form,draft,refresh);
    form.onsubmit=e=>e.preventDefault();
    $('[data-recipients]').onclick=()=>recipients(refresh);
    $('[data-insert]').onclick=()=>{
      showSheet('Шаблоны','Добавить к сообщению',templates.map(([name,text],i)=>`<button class="row" data-add-template="${i}"><span class="row-body"><b>${name}</b><span class="row-sub">${text}</span></span>${icon('Plus',17)}</button>`).join(''));
      for(const b of document.querySelectorAll('[data-add-template]')) b.onclick=()=>{
        field.value=(field.value+(field.value?'\n':'')+templates[b.dataset.addTemplate][1]).slice(0,4000);
        refresh();
        dialog.close();
        field.focus();
      };
    };
    later.onchange=()=>{time.parentElement.hidden=!later.checked;refresh();};
    time.onchange=()=>{time.setCustomValidity('');refresh();};
    check.onclick=()=>{
      if(form.dataset.capture||check.disabled) return;
      const schedule=later.checked;
      const at=schedule?new Date(time.value).getTime():Date.now();
      if (schedule&&!(at>Date.now())) {
        time.setCustomValidity('Выберите дату и время в будущем');
        return time.reportValidity();
      }
      voiceMessages.pause();
      const ids=idsForRecipients();
      const text=field.value.trim();
      const summary=chatFiles.summary(draft.files);
      showSheet('Проверить рассылку',schedule?'Отправка '+format(at):'Личные сообщения',`<p class="mail-text">${escape(text)}</p>
        ${summary?`<p>${escape(summary)}</p>`:''}
        <h3 class="minor">Получатели · ${ids.length}</h3><p>${ids.map(id=>contacts[id].name).join(', ')}</p>
        <p class="note">${icon('Info',17)}Демо. Сообщения останутся в этой вкладке.</p>
        <div class="sheet-actions"><button class="primary" data-send-mail>${icon('Send',18)}${schedule?'Запланировать':'Отправить'} · ${ids.length}</button></div>`);
      $('[data-send-mail]').onclick=e=>{
        e.currentTarget.disabled=true;
        const m={ids,at:schedule?at:Date.now(),text,summary,files:draft.files,sent:false};
        log.unshift(m);
        track();
        draft=fresh();
        persist();
        dispatchDue();
        dialog.close();
        location.hash='mail';
      };
    };
  }
  return {page,history,mount,dispatchDue};
})();
