'use strict';

// Записи привязаны к исходному занятию, в том числе при отработке.
const faculty = (() => {
  const {courses,pupils,role,teacher,owned,audienceGroups,escape} = school;
  const journal = school.read('journal',{});
  const replacement = 'model-2026-12-22';
  const dateOf = short => (short.startsWith('01')?'2027-':'2026-')+short;
  const lessons = school.groupIds.flatMap(group=>courses[group].dates.map(short=>{
    const date=dateOf(short), id=group+'-'+date;
    return {group,date,id,g:courses[group],sub:id===replacement};
  })).filter(l=>owned.includes(l.group) || role==='teacher' && l.sub).sort((a,b)=>a.date.localeCompare(b.date));
  const live = lessons.filter(l=>!l.g.completed);
  const payList=(role==='marina'?
    [['12-20',12400],['12-05',13600],['11-20',14200],['11-05',13500]]:
    [['12-20',18500],['12-05',16200],['11-20',17200],['11-05',14800],['10-20',16900],['10-05',15300]])
    .map(([date,amount])=>({date:dateOf(date),amount:amount*100}));
  const labels = {present:'Присутствовал',late:'Опоздал',absent:'Пропуск',excused:'По уваж. причине',makeup:'Отработано'};
  const byId = id=>lessons.find(l=>l.id===id);
  const statusOf = (lesson,p)=>{
    const saved=journal[lesson.id]?.[p];
    if (saved) return saved;
    if (lesson.date>=demo.today) return {};
    if (p==='anna') {
      const match=demo.visits.find(v=>v.date===lesson.date && v.group===(lesson.sub?'form':lesson.group));
      if (match) return {status:match.status};
    }
    const missing={'cut-2026-12-19':'dina','linen-2026-12-18':'olga','design-2026-12-22':'lisa'};
    return {status:missing[lesson.id]===p?'absent':'present'};
  };
  if (!school.staff && example==='full') {
    for (const visit of demo.visits) {
      const group=visit.group==='form'?'model':visit.group;
      const key=group+'-'+visit.date;
      if (key===replacement) visit.replacement=school.identities.teacher[0];
      const saved=journal[key]?.anna;
      if (!saved || !['cut','model'].includes(group)) continue;
      const course=demo.groups[visit.group];
      const charge=['present','makeup'].includes(saved.status) ? course.tariff : 0;
      const delta=charge-(visit.charge||0);
      visit.account=group==='cut'?'sew':'model';
      demo.accounts[visit.account].amount-=delta;
      course.remaining-=delta/course.tariff;
      Object.assign(visit,{status:saved.status||'unmarked',makeup:saved.makeup,charge});
    }
  }
  function pages() {
    const common={chats:['Чаты','MessagesSquare',chats.page],mail:['Рассылки','Megaphone',mail.history,teacher?'chats':null],
      compose:['Новая рассылка','Megaphone',mail.page,teacher?'chats':'mail']};
    if (!teacher) return {...common,profile:['Профиль','UserRound',()=>`${headline('Профиль')}<div class="panel staff-profile">${school.profileBody()}</div>`]};
    return {home:['Главная','House',home],schedule:['Расписание','CalendarDays',schedule],groups:['Группы','UsersRound',groupPage],
      ...common,pay:['Выплаты','Wallet',pay],lesson:['Журнал','BookOpen',lessonPage,'schedule'],roster:['Группа','UsersRound',roster,'groups']};
  }
  function countText(n) { return n+' '+(n===1?'ученик':n>=2&&n<=4?'ученика':'учеников'); }
  function back(page,text) {return `<a class="back-link" href="#${page}">${icon('ArrowLeft',18)}${text}</a>`;}
  function groupTop(g) {
    return `<div class="group-top"><img class="thumb" src="${g.image}" alt=""><div><p class="row-sub">Группа ${g.code}</p><h2>${g.title}</h2></div></div>`;
  }
  function facts(g) { return `<div class="info-line">${icon('CalendarDays',18)}${weekdays(g)} · ${g.time}</div>
    <div class="info-line">${icon('UsersRound',18)}${countText(g.people.length)}${g.completed?' · Завершено '+dateText(g.completed):''}</div>`; }
  function progress(l) {
    const n=l.g.people.filter(p=>statusOf(l,p).status).length;
    return l.date>today?'Запланировано':n===l.g.people.length?'Журнал заполнен':n?`Отмечено ${n} из ${l.g.people.length}`:'Нужно отметить';
  }
  function lessonRow(l,origin='schedule') {
    const {g,date,id,sub}=l;
    const state=progress(l);
    return `<a class="row lesson-row" href="#lesson?id=${id}&from=${origin}">
      <time class="date-block" datetime="${date}"><b>${date.slice(-2)}</b>${dateText(date,{month:'short'}).slice(0,3)}</time>
      <span class="row-body"><span class="row-title">${origin==='roster'?capitalize(dateText(date,{weekday:'long'})):g.title}</span>
      <span class="row-sub">${capitalize(dateText(date,{weekday:'short'}))} · ${g.time} · ${g.code}</span>
      <span class="progress-label ${date>today?'':state==='Журнал заполнен'?'done':'pending'}">${sub?'Замена · ':''}${state}</span></span>${icon('ChevronRight',18)}</a>`;
  }
  function home() {
    const lesson=live.find(l=>l.date>=today);
    const {g,id}=lesson;
    const greeting=school.name.split(' ')[0];
    const next=live.filter(l=>l.date>today).slice(0,2);
    const recent=live.filter(l=>l.date<today).slice(-2).reverse();
    const label=progress(lesson);
    return `${headline('Здравствуйте, '+greeting+'!',`<div class="today">${icon('CalendarDays',18)}${capitalize(dateText(today,{weekday:'long',day:'numeric',month:'long'}))}</div>`)}
      <div class="dashboard faculty-home">
        <section class="next"><div class="kicker">${icon('CalendarDays')}${when(lesson.date)}</div>
          <h2>${g.title}</h2><p class="next-date">${g.code} · ${countText(g.people.length)}</p>
          <p class="time">${icon('Clock3',17)}${g.time}</p>
          <a class="primary" href="#lesson?id=${id}&from=home">${label==='Нужно отметить'?'Отметить посещаемость':'Открыть журнал'} ${icon('ArrowRight',18)}</a>
        </section>
        <section class="panel inbox-home">${panelHead('Сообщения',link('Все чаты','chats'))}
          ${chats.highlights(2)}
          <a class="wide-link" href="#compose">${icon('Megaphone',18)}Рассылка по группе ${icon('ArrowRight',17)}</a>
        </section>
        <section class="panel">${panelHead('Ближайшие занятия',link('Все','schedule'))}${next.map(l=>lessonRow(l,'home')).join('')}</section>
        <section class="panel">${panelHead('Журнал',link('Прошедшие','schedule?from=past'))}${recent.map(l=>lessonRow(l,'home')).join('')}</section>
      </div>`;
  }
  function periodPicker(list) {
    const months=Array.from(new Set(list.map(l=>l.date.slice(0,7)))).sort();
    const current=filter.period;
    const i=months.indexOf(current);
    const choices=Object.fromEntries(months.map(m=>[m,capitalize(dateText(m+'-01',{month:'long',year:'numeric'}).replace(' г.',''))]));
    const move=(d,title,symbol)=>`<button class="icon-btn" data-field="period" value="${months[i+d]||''}" aria-label="${title}" ${months[i+d]?'':'disabled'}>${icon(symbol)}</button>`;
    return `<div class="months">${move(-1,'Предыдущий месяц','ChevronLeft')}${options('period',choices,'Месяц')}${move(1,'Следующий месяц','ChevronRight')}</div>`;
  }
  function schedule() {
    const ids=[...new Set(live.map(l=>l.group))];
    const classList={all:'Все группы',...Object.fromEntries(ids.map(k=>[k,courses[k].code+(owned.includes(k)?'':' · Замена')]))};
    const items=live.filter(l=>l.date.startsWith(filter.period)&&(filter.classId==='all'||filter.classId===l.group));
    const first=new Date(filter.period+'-01T12:00Z');
    const days=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    let calendar=Object.keys(dayNames).map(d=>`<b>${d}</b>`).join('')+'<i></i>'.repeat((first.getUTCDay()+6)%7);
    for(let d=1;d<=days;d++) {
      const date=filter.period+'-'+String(d).padStart(2,'0');
      const l=items.find(l=>l.date===date);
      calendar+=l?`<a href="#lesson?id=${l.id}" class="${l.sub?'substitute':''} ${date===today?'is-today':''}" aria-label="${dateText(date)}, ${l.g.title}">${d}</a>`:`<span>${d}</span>`;
    }
    const upcoming=items.filter(l=>l.date>=today);
    const past=items.filter(l=>l.date<today).reverse();
    const selected=filter.segment==='past'&&past.length || !upcoming.length ? 'past':'upcoming';
    const list=selected==='past'?past:upcoming;
    return `${headline('Расписание',options('classId',classList,'Группа'))}
      <div class="group-grid class-calendar"><section class="panel">
      ${periodPicker(live)}<div class="month-grid">${calendar}</div>
      <div class="class-key"><span>Занятие</span>${items.some(l=>l.sub)?'<span>Замена</span>':''}</div></section>
      <section class="panel"><div class="tabs">${[['upcoming','Ближайшие',upcoming],['past','Прошедшие',past]].map(([k,t,arr])=>
        `<button data-field="segment" value="${k}" aria-pressed="${selected===k}" ${arr.length?'':'disabled'}>${t} · ${arr.length}</button>`).join('')}</div>
      ${list.map(l=>lessonRow(l)).join('')||empty('В этом месяце занятий нет')}</section></div>`;
  }
  function groupPage() {
    const items=owned.filter(k=>!!courses[k].completed===(filter.list==='archive'));
    return `${headline('Мои группы',tabs('list',{active:'Активные',archive:'Архив'},'Группы'))}
      <div class="group-grid">${items.map(k=>{
        const g=courses[k];
        return `<section class="panel group-panel">${groupTop(g)}${facts(g)}
          <a class="wide-link" href="#roster?group=${k}">Ученики и журнал ${icon('ArrowRight',18)}</a>
          ${g.completed?'':`<a href="#compose?group=${k}" class="wide-link">${icon('Megaphone',18)}Рассылка по группе</a>`}</section>`;
      }).join('')}</div>`;
  }
  function roster() {
    const k=filter.staffGroup;
    if (!owned.includes(k)) return back('groups','К моим группам');
    const g=courses[k];
    const list=lessons.filter(l=>l.group===k);
    return `${back('groups'+(g.completed?'?from=archive':''),'Мои группы')}
      <div class="group-grid roster-grid"><div class="roster-intro"><section class="panel group-panel">
        ${groupTop(g)}${facts(g)}${g.completed?'':`<a class="wide-link" href="#compose?group=${k}">${icon('Megaphone',18)}Рассылка по группе ${icon('ArrowRight',17)}</a>`}
        </section></div>
        <section class="panel roster-list">${panelHead('Ученики')}
        ${g.people.map(p=>`<div class="row">
          ${school.avatar(p,pupils[p])}<div class="row-body"><div class="row-title">${pupils[p].name}</div>
          ${g.completed?'':school.tel(pupils[p].phone)}</div>
          <a class="icon-btn soft-btn" href="#chats?to=${school.contactId(p,k)}" aria-label="${g.completed?'История':'Написать'} · ${pupils[p].name}">${icon(g.completed?'History':'MessageCircle')}</a>
        </div>`).join('')}</section>
        <section class="panel roster-dates">${panelHead('Журнал группы')}
        ${[...list.filter(l=>l.date===today),...list.filter(l=>l.date<today).reverse(),...list.filter(l=>l.date>today)].map(l=>lessonRow(l,'roster')).join('')}</section>
      </div>`;
  }
  function lessonPage() {
    const l=byId(filter.lessonId);
    if (!l) return back('schedule','К расписанию')+empty('Занятие недоступно');
    const {g,sub,date,group}=l;
    const future=date>today;
    const open=!future&&!g.completed;
    const pupilsPresent=g.people.filter(p=>['present','makeup','late'].includes(statusOf(l,p).status)).length;
    const unmarked=g.people.filter(p=>!statusOf(l,p).status).length;
    const previous=filter.origin==='home'?back('home','На главную'):filter.origin==='roster'&&!sub?back('roster?group='+group,'К группе'):back('schedule?month='+date.slice(0,7)+(date<today?'&from=past':''),'Расписание');
    return `${previous}${headline('Журнал занятия')}
      <div class="register">
        <section class="panel group-panel">
          ${groupTop(g)}
          <div class="info-line">${icon('CalendarDays',18)}${capitalize(dateText(date,{weekday:'long',day:'numeric',month:'long'}))} · ${g.time}</div>
          ${sub?`<p class="note">${icon('ArrowLeftRight',17)}Замена Марии Петровой. Доступно только это занятие.</p>`:
            `<a class="wide-link" href="#roster?group=${group}">${icon('UsersRound',18)}Открыть группу ${icon('ArrowRight',17)}</a>`}
        </section>
        <section class="panel register-list">
          ${panelHead('Посещаемость',open&&unmarked?`<button class="text-link" data-mark-all>${icon('CheckCheck',18)}Все пришли</button>`:'')}
          <p class="summary-line" role="status">${future?'Отметки можно поставить в день занятия':`Пришли ${pupilsPresent} из ${g.people.length} · ${progress(l)}`}</p>
          ${g.people.map(p=>{
            const {status,reason,makeup}=statusOf(l,p);
            const tag=open?'button':'div';
            return `<${tag} class="row register-row" ${open?'data-mark="'+p+'"':''}>
              <span class="row-body"><span class="row-title">${pupils[p].name}</span>
              ${makeup||reason?`<span class="row-sub">${makeup?'Отработка '+dateText(makeup):escape(reason)}</span>`:''}</span>
              ${status?`<span class="status ${status}">${icon(marks[status][1],15)}${labels[status]}</span>`:open?'<span class="status unmarked">Отметить</span>':''}
              ${open?icon('ChevronDown',16):''}</${tag}>`;
          }).join('')}
          ${open?`<p class="note">${icon('Info',17)}Каждая отметка сохраняется сразу. Чтобы исправить её или указать отработку, нажмите на строку ученика.</p>`:''}
          ${journal[l.id]?.changes?.length?`<button class="wide-link" data-audit>${icon('History',17)}История изменений ${icon('ChevronRight',18)}</button>`:''}
        </section>
      </div>`;
  }
  function saveMarks(l,people,next) {
    const data=journal[l.id] ??= {changes:[]};
    for (const p of people) {
      const was=statusOf(l,p);
      if (JSON.stringify(was)===JSON.stringify(next)) continue;
      data.changes.unshift({who:school.name,p,was,next,time:new Date().toLocaleString('ru-RU',{timeZone:'Asia/Yekaterinburg',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})});
      data[p]=next;
    }
    school.write('journal',journal);
    dialog.close();
    draw();
    const status=$('.summary-line');
    status.classList.add('saved');
    status.insertAdjacentHTML('beforeend',`<span>${icon('Check',14)} Сохранено</span>`);
  }
  function chooseStatus(l,p) {
    const prev=statusOf(l,p);
    const canMakeup=['absent','excused','makeup'].includes(prev.status)&&l.date<today;
    showSheet(pupils[p].name,`${l.g.code} · ${dateText(l.date)}`,`<div class="mark-options">
      ${Object.keys(labels).filter(k=>k!=='makeup'||canMakeup).map(k=>
        `<button class="row ${k}" data-select-mark="${k}">${icon(marks[k][1],21)}<span class="row-body">${k==='excused'?'По уважительной причине':labels[k]}</span>${k===prev.status?icon('Check',19):['excused','makeup'].includes(k)?icon('ChevronRight',19):''}</button>`).join('')}</div>
      ${prev.status?'<button class="wide-link" data-select-mark="clear">Снять отметку</button>':''}`);
    $('#sheet').querySelectorAll('[data-select-mark]').forEach(button=>button.onclick=()=>{
      const status=button.dataset.selectMark;
      const isMakeup=status==='makeup';
      if (!isMakeup && status!=='excused') return saveMarks(l,[p],status==='clear'?{}:{status});
      const min=new Date(Date.parse(l.date)+86400000).toISOString().slice(0,10);
      showSheet(isMakeup?'Отработка':'Уважительная причина',pupils[p].name,`<form class="mark-details">
        ${isMakeup?`<p>Пропуск за ${dateText(l.date)} сменится на «Отработано». В журнале останется одно занятие.</p>
         <label>Когда ученик отработал пропуск?<input type="date" min="${min}" max="${today}" value="${prev.makeup||today}" required></label>`:
         `<label>Причина пропуска<input type="text" required maxlength="160" placeholder="Например, болезнь" value="${escape(prev.reason||'')}"></label>`}
        <button class="primary">Сохранить отметку ${icon('Check',18)}</button></form>`);
      $('.mark-details').onsubmit=e=>{
        e.preventDefault();
        const field=e.target.querySelector('input');
        const value=field.value.trim();
        if (!value) { field.value=''; field.reportValidity(); return; }
        saveMarks(l,[p],{status,[isMakeup?'makeup':'reason']:value});
      };
    });
  }
  function markDescription(m) {
    return (labels[m.status]||'Нет отметки')+(m.makeup?' · '+dateText(m.makeup):m.reason?' · '+escape(m.reason):'');
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-mark],[data-mark-all],[data-audit]');
    if (!button||!teacher) return;
    const l=byId(filter.lessonId);
    if (!l || l.date>today || l.g.completed) return;
    if (button.hasAttribute('data-audit')) {
      showSheet('История изменений',l.g.code+' · '+dateText(l.date),journal[l.id].changes.map(c=>
        `<div class="row"><div class="row-body"><b>${pupils[c.p].name}</b>
          <div>${markDescription(c.was)} → ${markDescription(c.next)}</div><p class="row-sub">${c.who} · ${c.time}</p></div></div>`).join(''));
    } else if (button.hasAttribute('data-mark-all')) {
      const list=l.g.people.filter(p=>!statusOf(l,p).status);
      showSheet('Все пришли?',l.g.code,`<p>Отметим присутствие у тех, кто пока без отметки (${list.length}). Остальные записи сохранятся.</p>
        <div class="sheet-actions"><button class="primary" data-save-all>Отметить присутствие</button></div>`);
      $('[data-save-all]').onclick=()=>saveMarks(l,list,{status:'present'});
    } else if (l.g.people.includes(button.dataset.mark)) chooseStatus(l,button.dataset.mark);
  });
  function pay() {
    const list=payList.filter(p=>p.date.startsWith(filter.period));
    return `${headline('Мои выплаты',periodPicker(payList))}
      <div class="group-grid pay-grid">
        <section class="wallet simple">
          <div class="kicker">${icon('Wallet')}Получено за месяц ${eye()}</div>
          <div class="amount">${rub(list.reduce((sum,p)=>sum+p.amount,0))}</div>
          <div class="wallet-parts">${school.name}</div>
        </section>
        <section class="panel">${panelHead('История выплат')}
          ${list.map(p=>`<div class="row operation plus"><span class="operation-icon">${icon('ArrowDownLeft',21)}</span>
            <span class="row-body"><span class="row-title">${dateText(p.date)}</span><span class="row-sub">Выплачено</span></span>${rub(p.amount,true)}</div>`).join('')}
          <p class="note">${icon('Info',17)}Здесь показаны только фактические выплаты зарплаты.</p>
        </section>
      </div>`;
  }
  function sheet(type) {
    if(type==='profile') return ['Профиль','Школа Марины Кузмичевой',school.profileBody()];
    $('.bell').classList.remove('unread');
    $('.bell').setAttribute('aria-label','Уведомления');
    const other=role==='head'?'marina':'head';
    const lesson=live.find(l=>l.date===today);
    return ['Уведомления','',`
      ${school.muted()?`<p class="note">${icon('BellOff',18)}Уведомления сейчас отключены</p>`:''}
      ${lesson?lessonRow(lesson,'home'):''}
      ${chats.highlights(5,true)}
      ${school.dual?`<h3 class="minor">${school.identities[other][1]}</h3>${chats.otherAlerts(other)}`:''}
      <button class="wide-link" data-open="profile">Настроить уведомления ${icon('ChevronRight',17)}</button>`];
  }
  return {pages,sheet,back};
})();
