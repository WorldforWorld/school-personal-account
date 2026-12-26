'use strict';

const $ = selector => document.querySelector(selector);
const { groups, accounts, visits, payments, today } = demo;
const active = Object.keys(groups).filter(id => !groups[id].completed);
const upcoming = active.filter(id => groups[id].next).sort((a,b) => groups[a].next.localeCompare(groups[b].next));
const months = [...new Set(visits.map(v => v.date.slice(0, 7)))];
const operations = [
  ...payments,
  ...visits.filter(v => v.charge).map(v => ({
    date: v.date, account: v.account, amount: -v.charge, visit: visits.indexOf(v)
  }))
].sort((a,b) => b.date.localeCompare(a.date));

const pages = school.staff ? faculty.pages() : {
  home: ['Главная', 'House', homePage],
  balance: ['Баланс', 'Wallet', balancePage],
  journal: ['Журнал', 'BookOpen', journalPage],
  groups: ['Мои группы', 'UsersRound', groupsPage],
  chats: ['Чаты', 'MessagesSquare', chats.page]
};
const marks = {
  unmarked: ['Без отметки', 'CircleDashed'],
  makeup: ['Отработано', 'CalendarCheck'],
  present: ['Посещено', 'CircleCheck'],
  absent: ['Пропуск', 'CircleX'],
  excused: ['По уваж. причине', 'CircleMinus'],
  late: ['Опоздание', 'Clock3'],
  cancelled: ['Отменено', 'CalendarX2'],
  planned: ['По плану', 'Clock3'],
  credit: ['Посещено в долг', 'CircleAlert']
};
const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const dialog = $('dialog');
let hidden = false;
let currentPage;
let filter;

function icon(name, size = 20) {
  return `<svg class="icon" width="${size}" height="${size}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
}
function rub(value, signed = false) {
  const sign = value < 0 ? '−' : (signed && value > 0 ? '+' : '');
  const text = sign + money.format(Math.abs(value) / 100) + ' ₽';
  return `<span class="rub" data-amount="${text}">${hidden ? '••••' : text}</span>`;
}
function dateText(date, options = {day:'numeric', month:'long'}) {
  return new Date(`${date}T12:00Z`).toLocaleDateString('ru-RU', {timeZone:'UTC', ...options});
}
function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function when(date) {
  const days = (Date.parse(date) - Date.parse(today)) / 86400000;
  return (days === 1 ? 'Завтра, ' : days === 0 ? 'Сегодня, ' : '') + dateText(date);
}
function photo(id) {
  return `<img class="thumb" src="${groups[id].image}" alt="">`;
}
function link(label, hash) {
  return `<a class="text-link" href="#${hash}">${label} ${icon('ArrowRight',17)}</a>`;
}
function eye() {
  return `<button class="eye icon-btn" data-action="eye" aria-label="${hidden?'Показать':'Скрыть'} суммы">${icon(hidden?'EyeOff':'Eye',19)}</button>`;
}
function headline(title, extra = '') {
  return `<div class="headline"><h1>${title}</h1>${extra}</div>`;
}
function panelHead(title, action = '') {
  return `<div class="panel-head"><h2>${title}</h2>${action}</div>`;
}
function empty(text) {
  return `<div class="empty">${icon('CalendarDays',28)}${text}</div>`;
}
function nextLesson() {
  const id = upcoming[0];
  const g = groups[id];
  return `<section class="next">
    <div class="kicker">${icon('CalendarDays')}Ближайшее занятие</div>
    ${g ? `<h2>${g.title}</h2>
      <p class="next-date">${when(g.next)}</p>
      <p class="time">${icon('Clock3',17)}${g.time}</p>
      <button class="primary" data-open="next:${id}">Подробнее ${icon('ArrowRight',18)}</button>`
      : '<h2>Занятий пока нет</h2><a class="primary" href="#groups">Мои группы</a>'}
  </section>`;
}
function balanceCard(compact = false) {
  return `<section class="wallet ${compact?'simple':''}">
    <div class="kicker">${icon('Wallet',21)}Общий баланс ${eye()}</div>
    <div class="amount">${rub(accounts.general.amount)}</div>
    ${compact ? `<p>На этом счёте средства хранятся отдельно от балансов групп.</p>` :
    `<a class="wallet-link" href="#balance" aria-label="Открыть баланс и операции">${icon('ArrowUpRight',22)}</a>
     <div class="wallet-parts">${Object.values(accounts).filter(a => a.groups.length).map(a =>
      `<div><span>${a.title}${a.amount < 0 ? ' · Долг' : ''}</span>${rub(a.amount)}</div>`).join('') || '<span>Отдельных балансов нет</span>'}</div>`}
  </section>`;
}
function mark(status) {
  const [label, symbol] = marks[status];
  return `<span class="status ${status}">${icon(symbol,15)}${label}</span>`;
}
function visitRow(v) {
  const g = groups[v.group];
  const month = dateText(v.date,{month:'short'}).replace('.','').slice(0,3);
  const cost = v.legacyCost != null ?
    `<span class="old"><small>Стоимость</small>${rub(v.legacyCost)}</span>` :
    v.charge ? rub(-v.charge) : '<span class="muted">—</span>';
  return `<button class="row visit" data-open="visit:${visits.indexOf(v)}">
    <time datetime="${v.date}"><b>${Number(v.date.slice(-2))}</b>${month}</time>
    <span class="row-title">${g.title}</span>
    <span class="row-sub">${g.time}</span>
    ${mark(v.onCredit ? 'credit' : v.status)}
    <span class="cost">${cost}</span>
    ${icon('ChevronRight',18)}
  </button>`;
}
function groupRow(id) {
  const g = groups[id];
  return `<button class="row group-row" data-open="group:${id}">
    ${photo(id)}
    <span class="row-body">
      <span class="row-title">${g.title}</span>
      <span class="row-sub">Группа ${g.code}</span>
      <span class="row-time">${icon('Clock3',15)}${g.days}  ${g.time}</span>
    </span>
    ${icon('ChevronRight',18)}
  </button>`;
}
function homePage() {
  const date = capitalize(dateText(today, {weekday:'long',day:'numeric',month:'long'}));
  return `${headline(`Здравствуйте, ${demo.student.split(' ')[0]}!`, `<div class="today">${icon('CalendarDays',18)}${date}</div>`)}
    <div class="dashboard">
      ${nextLesson()}
      ${balanceCard()}
      <section class="panel history">
        ${panelHead('Журнал посещений',link('Все записи','journal'))}
        ${attendanceCalendar('all',today.slice(0,7),true)}
      </section>
      <section class="panel my-groups">
        ${panelHead('Мои группы',link('Все группы','groups'))}
        ${active.map(groupRow).join('') || empty('Пока нет активных групп')}
        ${active.length === 1 ? subscription(groups[active[0]]) : ''}
      </section>
    </div>`;
}

function options(field, choices, title, selected = filter[field]) {
  const listId = 'choices-' + field;
  return `<span class="dropdown">
    <button type="button" class="picker" role="combobox" data-field="${field}" value="${selected}"
      aria-label="${title}" aria-expanded="false" aria-haspopup="listbox" aria-controls="${listId}">
      <span>${choices[selected]}</span>${icon('ChevronDown',16)}
    </button>
    <span id="${listId}" class="choices" role="listbox" aria-label="${title}" hidden>
      ${Object.entries(choices).map(([key,label],i) =>
        `<span role="option" id="${listId}-${i}" data-value="${key}" aria-selected="${key===selected}">
          <span>${label}</span>${icon('Check',18)}
        </span>`).join('')}
    </span>
  </span>`;
}
function tabs(field, choices, label) {
  return `<div class="tabs" role="group" aria-label="${label}">${Object.entries(choices).map(([key,title]) =>
    `<button data-field="${field}" value="${key}" aria-pressed="${key===filter[field]}">${title}</button>`).join('')}</div>`;
}
function accountCodes(a) {
  return a.groups.map(id => groups[id].code + (groups[id].completed ? ' (архив)' : '')).join(' · ');
}
function balancePage() {
  const {account, kind} = filter;
  const list = operations.filter(o => (account === 'all' || o.account === account)
    && (kind === 'all' || (kind === 'in' ? o.amount > 0 : o.amount < 0)));
  const choices = {all:'Все счета'};
  for (const [id,a] of Object.entries(accounts)) choices[id] = a.title;
  return `${headline('Баланс')}
    <div class="finances">
      <div class="accounts">
        ${balanceCard(true)}
        <section class="panel">
          ${panelHead('Балансы групп')}
          ${Object.entries(accounts).filter(([,a]) => a.groups.length).map(([id,a]) =>
            `<button class="row account" data-open="account:${id}">
              <span class="row-body"><span class="row-title">${a.title}</span><span class="row-sub">${accountCodes(a)}</span></span>
              <span class="${a.amount<0?'debt':''}">${a.amount<0?'<small>Долг</small>':''}${rub(a.amount)}</span>${icon('ChevronRight',18)}
            </button>`).join('') || empty('Нет отдельных балансов')}
        </section>
      </div>
      <section class="panel operations" id="operations">
        ${panelHead('История операций', options('account',choices,'Счёт'))}
        ${tabs('kind',{all:'Все',in:'Пополнения',out:'Списания'},'Тип операции')}
        ${list.map(o => `<button class="row operation ${o.amount>0?'plus':''}" data-open="${o.visit!=null?'visit:'+o.visit:'payment:'+operations.indexOf(o)}">
          <span class="operation-icon">${icon(o.amount>0?'ArrowDownLeft':'ArrowUpRight',21)}</span>
          <span class="row-body">
            <span class="row-title">${o.amount>0?'Пополнение':groups[visits[o.visit].group].title}</span>
            <span class="row-sub">${dateText(o.date)}${o.amount>0?' · '+accounts[o.account].title:''}</span>
          </span>
          ${rub(o.amount,true)}${icon('ChevronRight',18)}
        </button>`).join('') || empty('Нет операций по выбранным условиям')}
        <p class="note">${icon('Info',17)}Показаны только подтверждённые операции. Стоимость прошлых занятий можно посмотреть в журнале.</p>
      </section>
    </div>`;
}
function journalPage() {
  const {group, month, status} = filter;
  const statuses = {present:['present','late','makeup'], absent:['absent','excused'], cancelled:['cancelled']};
  const items = visits.filter(v => v.date.startsWith(month) && (group==='all' || v.group===group)
    && (status==='all' || statuses[status].includes(v.status)));
  const choices = {all:'Все группы'};
  for (const [id,g] of Object.entries(groups)) choices[id] = g.title + ' · ' + g.code;
  const monthsList = Object.fromEntries(months.map(m => [m, capitalize(dateText(m+'-01',{month:'long',year:'numeric'}).replace(' г.',''))]));
  const monthIndex = months.indexOf(month);
  return `${headline('Журнал посещений')}
    <section class="panel ledger">
      <div class="period">
        <div class="months">
          <button class="icon-btn" data-field="month" value="${months[monthIndex+1]}" aria-label="Предыдущий месяц" ${monthIndex>=months.length-1?'disabled':''}>${icon('ChevronLeft')}</button>
          ${options('month',monthsList,'Месяц')}
          <button class="icon-btn" data-field="month" value="${months[monthIndex-1]}" aria-label="Следующий месяц" ${monthIndex<=0?'disabled':''}>${icon('ChevronRight')}</button>
        </div>
        ${options('group',choices,'Группа')}
      </div>
      ${tabs('status',{all:'Все',present:'Посещения',absent:'Пропуски',cancelled:'Отмены'},'Отметка')}
      ${group!=='all' && items.length ? `<div class="journal-days">${daysGrid([...items].reverse(),false)}</div>`:''}
      ${items.map(visitRow).join('') || empty('За этот месяц подходящих записей нет')}
    </section>`;
}
function subscription(g) {
  if (g.remaining == null) return '';
  return `<div class="subscription">
    <div>Осталось по абонементу <b>${g.remaining} из ${g.total}</b></div>
    <div class="ticks" aria-hidden="true">${Array.from({length:g.total},(_,i)=>`<span class="${i<g.remaining?'left':''}"></span>`).join('')}</div>
  </div>`;
}
function groupsPage() {
  const ids = Object.keys(groups).filter(id => !!groups[id].completed === (filter.list === 'archive'));
  return `${headline('Мои группы',tabs('list',{active:'Активные',archive:'Архив'},'Группы'))}
    <div class="group-grid">
      ${ids.map(id=>{
        const g = groups[id];
        return `<section class="panel group-panel">
          <div class="group-top">${photo(id)}<div><p class="row-sub">Группа ${g.code}</p><h2>${g.title}</h2></div></div>
          <div class="info-line group-teacher">${icon('UserRound',18)}${g.teacher}
            <a class="teacher-chat" href="#chats?to=${id}">${icon('MessageCircle',17)}${g.completed?'История':'Написать'}</a>
          </div>
          <div class="info-line">${icon('CalendarDays',18)}${weekdays(g)} · ${g.time}</div>
          ${attendanceCalendar(id)}
          ${g.completed ? `<div class="info-line">${icon('CalendarCheck',18)}Завершено ${dateText(g.completed)}</div>` : subscription(g)}
          <button class="wide-link" data-open="group:${id}">О группе ${icon('ArrowRight',18)}</button>
        </section>`;
      }).join('') || empty(filter.list==='archive'?'Завершённых групп пока нет':'Пока нет активных групп')}
    </div>`;
}

function details(rows) {
  return `<dl>${rows.map(([term,value]) => `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}
function journalLink(id) {
  const latest = visits.find(v => v.group === id);
  return `<a class="primary" href="#journal?group=${id}&month=${latest.date.slice(0,7)}">Журнал группы ${icon('ArrowRight',18)}</a>`;
}
function groupAccountLinks(id) {
  const linked = Object.entries(accounts).filter(([,a]) => a.groups.includes(id));
  if (!linked.length) return '<p class="note">Отдельный баланс не привязан</p>';
  return linked.map(([key,a]) => `<button class="row account" data-open="account:${key}">
    <span class="row-body"><span class="row-title">${linked.length>1 ? a.title:'Баланс группы'}</span>
    ${a.groups.length>1 ? `<span class="row-sub">Один счёт для ${a.groups.length} групп</span>`:''}</span>
    ${rub(a.amount)}${icon('ChevronRight',18)}
  </button>`).join('');
}
function sheetBody(type, id, date) {
  if (school.staff && ['profile','notices'].includes(type)) return faculty.sheet(type);
  const g = groups[id];
  switch (type) {
    case 'attach':
      return chatFiles.pickerSheet();
    case 'photo':
      return chatFiles.photoSheet();
    case 'statuses':
      return chats.statusSheet(id);
    case 'group':
      return [g.title, `Группа ${g.code}`, `
        ${details([
          ['Преподаватель',g.teacher], ['Дни занятий',weekdays(g)], ['Время',g.time],
          g.completed?['Завершено',dateText(g.completed)]:['Ближайшее занятие',g.next?when(g.next):'Уточняется']
        ])}
        ${attendanceCalendar(id,date?.slice(0,7))}
        ${subscription(g)}${groupAccountLinks(id)}
        <div class="sheet-actions">${journalLink(id)}
          <a class="teacher-chat" href="#chats?to=${id}">${icon('MessageCircle',18)}${g.completed?'История переписки':'Написать преподавателю'}</a>
        </div>`];
    case 'planned':
    case 'next':
      return [g.title, type==='next'?'Ближайшее занятие':'Занятие запланировано', `
        <div class="lesson-date">${icon('CalendarDays',24)}<div><b>${capitalize(dateText(date || g.next,{day:'numeric', month:'long',year:'numeric',weekday:'long'}))}</b><p>${g.time} · Екатеринбург</p></div></div>
        ${details([['Группа',g.code], ['Преподаватель',g.teacher],['Тариф за занятие',rub(g.tariff)]])}
        <div class="sheet-actions"><button class="primary" data-open="group:${id}:${date || g.next}">О группе ${icon('ArrowRight',18)}</button></div>`];
    case 'visit': {
      const v = visits[id];
      const course = groups[v.group];
      const info = [['Группа',course.code],['Преподаватель',course.teacher],['Время по расписанию',course.time],['Отметка',mark(v.onCredit?'credit':v.status)]];
      if (v.makeup) info.push(['Дата отработки',dateText(v.makeup)]);
      if (v.replacement) info[1][1]=v.replacement+' · замена';
      if (v.charge) info.push(['Списано со счёта',rub(v.charge)],['Счёт',accounts[v.account].title],['По абонементу','−1 занятие']);
      else if (v.legacyCost != null) info.push(['Стоимость занятия',rub(v.legacyCost)]);
      else info.push(['Списания','Нет']);
      return [course.title, capitalize(dateText(v.date,{weekday:'long', day:'numeric', month:'long',year:'numeric'})), `
        ${details(info)}
        ${v.legacyCost!=null?`<p class="note">${icon('Info',18)}Стоимость взята из старого журнала. Полная история списаний и возвратов за этот урок не сохранилась.</p>`:''}
        ${v.message?`<p class="note">${v.message}</p>`:''}
        <div class="sheet-actions"><button class="primary" data-open="group:${v.group}:${v.date}">О группе ${icon('ArrowRight',18)}</button></div>`];
    }
    case 'account': {
      const a = accounts[id];
      return [a.title,a.amount<0?'Задолженность':'Баланс групп',`
        <div class="sheet-amount">${rub(a.amount)}${eye()}</div>
        ${a.groups.length>1 ? '<p class="note">Обе группы используют один счёт. Остаток учитывается один раз.</p>' : ''}
        ${a.groups.map(key=>`<button class="row account" data-open="group:${key}">
          <span class="row-body"><span class="row-title">${groups[key].title}</span>
          <span class="row-sub">Группа ${groups[key].code}${groups[key].completed?' · Архив':''}</span></span>
          ${icon('ChevronRight',18)}</button>`).join('')}
        <div class="sheet-actions"><a class="primary" href="#balance?account=${id}">Операции по счёту ${icon('ArrowRight',18)}</a></div>`];
    }
    case 'payment': {
      const payment = operations[id];
      return ['Пополнение',dateText(payment.date,{day:'numeric',month:'long',year:'numeric'}),`
        <div class="sheet-amount">${rub(payment.amount,true)}${eye()}</div>
        ${details([['Счёт',accounts[payment.account].title],['Статус','Зачислено']])}`];
    }
    case 'notices': {
      const n = $('.bell');
      n.classList.remove('unread');
      n.setAttribute('aria-label','Уведомления');
      return ['Уведомления','',`
        ${upcoming.length ? `<button class="row notice" data-open="next:${upcoming[0]}">
          ${icon('CalendarClock',22)}<span class="row-body"><b>${groups[upcoming[0]].title}</b>
          <span class="row-sub">${when(groups[upcoming[0]].next)} · ${groups[upcoming[0]].time}</span></span>${icon('ChevronRight',18)}</button>`:''}
        ${payments.length ? `<button class="row notice" data-open="payment:${operations.indexOf(payments[0])}">
          ${icon('Wallet',22)}<span class="row-body"><b>Зачислено ${rub(payments[0].amount)}</b>
          <span class="row-sub">${dateText(payments[0].date)} · ${accounts[payments[0].account].title}</span></span>${icon('ChevronRight',18)}</button>` : ''}
        ${!payments.length && !upcoming.length ? empty('Новых уведомлений нет') : ''}`];
    }
    case 'profile':
      return [demo.student,'Профиль',`
        <p>Школа швейного искусства Марины Кузмичевой</p>
        ${details([['Время школы','Екатеринбург, UTC+5'],['Активные группы',active.length]])}
        <p class="note">${icon('Info',18)}Это пример кабинета на 25 декабря 2026 года. Имена, расписание и суммы вымышлены.</p>
        <div class="caption">Посмотреть другие примеры</div>
        ${Object.entries(examples).map(([id,title]) =>
          `<a class="row example" href="?example=${id}#home" ${id===example?'aria-current="true"':''}>${title} ${icon(id===example?'Check':'ChevronRight',18)}</a>`).join('')}
        ${school.preferences()}
        <button class="logout" data-action="logout">Выйти из кабинета</button>${school.demoLinks()}`];
  }
}

function openSheet(key) {
  showSheet(...sheetBody(...key.split(':')));
}
function showSheet(title,subtitle,body) {
  $('#sheet').innerHTML = `
    <div class="sheet-heading">
      <div>${subtitle?`<div class="caption">${subtitle}</div>`:''}<h2 id="sheet-title">${title}</h2></div>
      <button class="icon-btn close" data-action="close" aria-label="Закрыть" autofocus>${icon('X',22)}</button>
    </div>${body}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('.close').focus({preventScroll:true});
}

function setPrivacy() {
  hidden = !hidden;
  document.body.classList.toggle('private',hidden);
  for (const button of document.querySelectorAll('.eye')) {
    button.setAttribute('aria-label',hidden?'Показать суммы':'Скрыть суммы');
    button.innerHTML = icon(hidden?'EyeOff':'Eye',19);
  }
  for(const amount of document.querySelectorAll('.rub')) amount.textContent = hidden ? '••••' : amount.dataset.amount;
}

function draw() {
  voiceMessages.leave();
  $('#page').innerHTML = pages[currentPage][2]();
  if (currentPage==='chats') chats.mount();
  if (currentPage==='compose') mail.mount();
}

function route() {
  const [path,query] = location.hash.slice(1).split('?');
  if(dialog.open) dialog.close();
  if (path==='demo') {
    login.enter();
    location.replace(school.manager?'#chats':'#home');
    return;
  }
  if (!login.signedIn() || path==='login') {
    const leaving=login.signedIn();
    currentPage = 'login';
    chats.clear();
    school.reset();
    if (leaving) return location.reload();
    $('nav').replaceChildren();
    return login.show();
  }
  document.body.classList.remove('signed-out');
  if (school.staff) {
    document.body.classList.add('staff',school.role);
    $('.avatar').textContent=school.initials;
    $('.masthead .brand-type').textContent=school.title;
    $('.masthead .brand strong').textContent=school.name;
    $('.masthead .brand').href=school.manager?'#chats':'#home';
    if (school.dual) school.write('pref-marina',school.role);
    mail.dispatchDue();
  }
  $('.bell use').setAttribute('href',school.muted()?'#i-BellOff':'#i-Bell');
  const params = new URLSearchParams(query);
  currentPage = Object.hasOwn(pages,path) ? path : school.manager?'chats':'home';
  const account = params.get('account'), group = params.get('group'), month = params.get('month');
  filter = {
    account: Object.hasOwn(accounts,account) ? account : 'all', kind:'all',
    group: Object.hasOwn(groups,group) ? group : 'all', status:'all',
    month: months.includes(month) ? month : months[0], list: active.length ? 'active' : 'archive',
    contact: params.get('to'), staffGroup: params.get('group'), lessonId:params.get('id'),
    period: path==='schedule'&&month==='2027-01'?month:'2026-12', classId:'all', segment:params.get('from')==='past'?'past':'upcoming', mailState:'all', origin:params.get('from')
  };
  if (school.teacher && filter.origin==='archive') filter.list='archive';
  document.title = `${pages[currentPage][0]} · Школа Марины Кузмичевой`;
  const navPage=pages[currentPage][3] || currentPage;
  $('nav').innerHTML = Object.entries(pages).filter(([,p])=>!p[3]).map(([id,[label,symbol]]) =>
    `<a href="#${id}" ${navPage===id?'aria-current="page"':''}>${icon(symbol)}<span>${id==='groups'&&!school.staff?'<span class="nav-prefix">Мои </span>группы':label}</span></a>`).join('');
  draw();
  chats.updateBadge();
  window.scrollTo(0,0);
  if (currentPage==='balance' && filter.account!=='all') $('#operations').scrollIntoView({block:'start'});
}

function applyFilter(control) {
  const field = control.dataset.field;
  const selector = `${control.localName}[data-field="${field}"]`;
  const position = [...document.querySelectorAll(selector)].indexOf(control);
  filter[field] = control.value;
  draw();
  document.querySelectorAll(selector)[position]?.focus({preventScroll:true});
}

function activePicker() {
  return $('.picker[aria-expanded="true"]');
}

function closePicker(button) {
  button.setAttribute('aria-expanded','false');
  button.removeAttribute('aria-activedescendant');
  button.nextElementSibling.hidden = true;
}

function highlightChoice(button, item) {
  const list = button.nextElementSibling;
  list.querySelector('.current')?.classList.remove('current');
  item.classList.add('current');
  button.setAttribute('aria-activedescendant',item.id);
  if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop - 6;
  if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight + 6;
  }
}

function openPicker(button) {
  const list = button.nextElementSibling;
  button.focus({preventScroll:true});
  button.setAttribute('aria-expanded','true');
  list.hidden = false;
  const rect = button.getBoundingClientRect();
  const nav = $('nav');
  const bottom = getComputedStyle(nav).position==='fixed' ? nav.getBoundingClientRect().top : innerHeight;
  const above = rect.top - 14;
  const below = bottom - rect.bottom - 14;
  const up = below < list.scrollHeight + 2 && above > below;
  list.classList.toggle('above',up);
  list.style.maxHeight = Math.min(320, Math.max(56, up ? above : below)) + 'px';
  highlightChoice(button, list.querySelector('[aria-selected="true"]'));
}

function selectChoice(button, item) {
  closePicker(button);
  if (button.value === item.dataset.value) return;
  button.value = item.dataset.value;
  if (button.dataset.field === 'calendar') changeCalendar(button);
  else applyFilter(button);
}

function dismissPicker(event) {
  const button = activePicker();
  if (button && !button.parentElement.contains(event.target)) closePicker(button);
}
document.addEventListener('pointerdown',dismissPicker);
document.addEventListener('focusin',dismissPicker);
// Сохраняем фокус на кнопке до выбора, иначе браузер переводит его на main до click.
document.addEventListener('mousedown', event => {
  if (event.target.closest('.choices [role="option"]')) event.preventDefault();
});
document.addEventListener('click', event => {
  const trigger = event.target.closest('.picker');
  const item = event.target.closest('.choices [role="option"]');
  if (trigger) {
    if (trigger === activePicker()) closePicker(trigger);
    else openPicker(trigger);
  } else if (item) {
    selectChoice(item.parentElement.previousElementSibling, item);
  }
});

document.addEventListener('keydown', event => {
  const button = event.target.closest('.picker');
  if (!button) return;
  const list = button.nextElementSibling;
  const key = event.key;
  if (key === 'Escape' || key === 'Tab') {
    if (!list.hidden) closePicker(button);
    return;
  }
  if (key === 'Enter' || key === ' ') {
    event.preventDefault();
    if (list.hidden) openPicker(button);
    else selectChoice(button, list.querySelector('.current'));
    return;
  }
  const jump = ['ArrowDown','ArrowUp','Home','End'].includes(key);
  const search = key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey;
  if (!jump && !search) return;
  event.preventDefault();
  if (list.hidden) openPicker(button);
  const current = list.querySelector('.current');
  const target = {
    ArrowDown: current.nextElementSibling,
    ArrowUp: current.previousElementSibling,
    Home: list.firstElementChild,
    End: list.lastElementChild
  }[key];
  const match = search && [...list.children].find(item =>
    item.textContent.trim().toLowerCase().startsWith(key.toLowerCase()));
  highlightChoice(button, target || match || current);
});

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button?.dataset.open) openSheet(button.dataset.open);
  if (button?.dataset.action === 'close') dialog.close();
  if (button?.dataset.action === 'logout') location.hash = 'login';
  if (button?.dataset.action === 'eye') setPrivacy();
  if (button?.dataset.field && !button.matches('.picker')) applyFilter(button);
  if (event.target === dialog) dialog.close();
  const link = event.target.closest('a');
  if (link && link.search === location.search && link.hash === location.hash) {
    event.preventDefault();
    route();
  }
});
dialog.addEventListener('close', () => {
  if (!dialog.open) $('#sheet').replaceChildren();
});
window.addEventListener('hashchange', route);
window.addEventListener('pageshow', event=>{ if (event.persisted) location.reload(); });
if (!upcoming.length && !payments.length) {
  $('.bell').classList.remove('unread');
  $('.bell').setAttribute('aria-label','Уведомления');
}
route();
