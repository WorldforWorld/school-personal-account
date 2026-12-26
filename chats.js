'use strict';

// Только демонстрация. Сообщения и черновики хранятся в текущей вкладке.
const chats = (() => {
  const narrow = matchMedia('(max-width: 760px)');
  const {staff,role,teacher,escape}=school;
  const admin=role==='admin';
  const teachers = Object.fromEntries(Object.entries(demo.groups).map(([id,g])=>[id,{
    name: g.teacher, subtitle: `${g.title} · ${g.code}`,
    avatar: id==='form' ? 'assets/chat-maria.webp' : 'assets/chat-elena.webp',
    group: id
  }]));
  let contacts = {
    ...teachers,
    head: { name:'Руководитель школы', subtitle:'Марина Кузмичева', avatar:'assets/chat-head.webp' },
    admin: { name:'Администратор', subtitle:'Расписание и оплата', avatar:'assets/chat-admin.webp' }
  };
  const teacherIds = Object.keys(teachers);
  let sections = [
    ['Преподаватели групп',teacherIds.filter(id=>!demo.groups[id].completed)],
    ['Школа',['head','admin']],
    ['Завершённые группы',teacherIds.filter(id=>demo.groups[id].completed)]
  ];

  let samples = {
    cut: [
      ['Вчера','16:14',true,'Елена, добрый день! На следующем занятии уже будем кроить юбку?'],
      ['Вчера','16:28',false,'Анна, здравствуйте! Да, сначала проверим выкройки, а потом перенесём их на ткань.'],
      ['Сегодня','10:05',true,'А ткань нужно заранее постирать? У меня хлопок.',null,null,'❤️'],
      ['Сегодня','10:12',false,'Да, хлопок лучше постирать и проутюжить до раскроя.'],
      ['Сегодня','10:13',false,'И захватите завтра выкройку, мел и портновские ножницы.']
    ],
    form: [
      ['Вчера','20:04',true,'Мария, я успела смоделировать только переднюю часть платья. Можно принести её на проверку?'],
      ['Вчера','20:21',false,'Конечно! На занятии посмотрим, как перенести вытачки на спинке.']
    ],
    base: [
      ['28 октября','14:15',true,'Елена, спасибо за курс! Уже закончила свою первую юбку.',null,null,'❤️'],
      ['28 октября','15:02',false,'Поздравляю, Анна! Очень рада за вас.']
    ],
    head: [
      ['23 декабря','14:35',true,'Марина, добрый день! Подскажите, какой курс выбрать после базового? Хочу научиться строить выкройки.'],
      ['23 декабря','15:08',false,'Анна, добрый день! Советую начать с конструирования женской одежды. На курсе вы построите основу по своим меркам.']
    ],
    admin: [
      ['Сегодня','09:12',true,'Здравствуйте! Где посмотреть остаток занятий по абонементу?'],
      ['Сегодня','09:18',false,'Доброе утро! В разделе «Мои группы» под календарём есть строка «Осталось по абонементу».']
    ]
  };
  let unread = { cut:2, admin:1 };
  if (staff) {
    const seed=samples;
    ({contacts,sections,samples,unread}=school.directory());
    for (const [id,c] of Object.entries(contacts)) {
      if (c.peer?.[0]==='student') samples[id]=seed[c.peer[1]].map(([day,time,mine,text,,,reaction])=>[day,time,!mine,text,null,null,null,reaction]);
    }
  } else {
    for(const id of teacherIds) contacts[id].locked=!!demo.groups[id].completed;
    if (example==='full') {
      contacts.cut.peer=['teacher','cut_anna'];
      contacts.base.peer=['teacher','base_anna'];
      contacts.admin.peer=['admin','anna'];
      contacts.head.peer=['head','anna'];
    }
  }
  const statuses = {
    sending:   ['Clock3','Отправляется','Идёт отправка сообщения.'],
    accepted:  ['Check','Принято сервисом','Сервис получил запрос на отправку.'],
    sent:      ['Check','Отправлено','Сервис подтвердил отправку.'],
    delivered: ['CheckCheck','Доставлено','Сообщение дошло до получателя.'],
    read:      ['CheckCheck','Прочитано','Собеседник открыл сообщение.'],
    failed:    ['CircleX','Ошибка отправки','Можно повторить отправку.'],
    unknown:   ['CircleAlert','Статус неизвестен','Проверьте результат перед повторной отправкой.']
  };
  // Демо имитирует подтверждения. Отсчёт от начала попытки сохраняет этап при перезагрузке.
  const timeline = [[1400,'sending'],[2600,'accepted'],[4200,'sent'],[6700,'delivered']];
  let statusTimer;
  const nextAttempt = new Map();
  let records = {};
  const readThreads=key=>school.read(school.chatKey(key),{});
  const writeThreads=(key,data)=>school.write(school.chatKey(key),data);
  records=readThreads(role);
  // Номер сообщения постоянен внутри диалога. После удаления его нельзя
  // выдать повторно, иначе старые цитаты будут указывать на чужой текст.
  function makeRecord(id,previous = {}) {
    if (previous.messages) return previous;
    const record = {
      messages:{}, nextId:1, replyTo:null, draft:previous.draft || '',
      files:previous.files || [], read:!!previous.read,
      queue:admin?(id==='vera'||id==='anna'?'mine':id==='lena'?'closed':'new'):undefined
    };
    // Сохраняем переписку и вложения из предыдущего формата демо.
    const history = [...samples[id],...(previous.sent || [])];
    history.forEach(([day,time,mine,text,receipt,files,contactReaction,reaction],index)=>{
      if (index >= samples[id].length && !receipt) receipt = { started:0, outcome:'unknown' };
      const key = record.nextId++;
      record.messages[key] = { id:key, day, time, mine, text, receipt, files, contactReaction, reaction };
    });
    return record;
  }
  for (const id of Object.keys(contacts)) records[id] = makeRecord(id,records[id]);
  function latest(id) {
    return Object.values(records[id].messages).at(-1) || {day:'',time:'',text:contacts[id].locked?'Нет сообщений':'Начать переписку'};
  }

  // В одной демо-вкладке личный диалог видят только две его стороны.
  // Не переносим черновики, локальные ошибки и настройки собеседника.
  const versions={};
  function snapshot(id) { return JSON.stringify(records[id].messages); }
  for (const key of Object.keys(contacts)) versions[key]=snapshot(key);
  function save() {
    writeThreads(role,records);
    for (const [id,person] of Object.entries(contacts)) {
      if (!person.peer || person.locked || snapshot(id)===versions[id]) continue;
      const previous=JSON.parse(versions[id]);
      versions[id]=snapshot(id);
      const [target,to]=person.peer;
      const threads=readThreads(target);
      const local=records[id];
      const other=threads[to] ||= {draft:'',files:[],messages:{},read:true};
      const failed=m=>m.mine && m.receipt && m.receipt.outcome!=='read';
      const messages=Object.values(local.messages).filter(m=>!failed(m));
      const added=messages.filter(m=>m.mine && (!previous[m.id]||failed(previous[m.id]))).length;
      if (added) {
        other.unseen=(other.read?0:other.unseen||0)+added;
        other.read=false;
        if (target==='admin' && other.queue!=='mine') other.queue='new';
      }
      const unsent=Object.values(other.messages).filter(failed);
      other.messages=Object.fromEntries(messages.map(m=>[m.id,{...m,mine:!m.mine,reaction:m.contactReaction,contactReaction:m.reaction}]));
      other.nextId=Math.max(other.nextId||1,local.nextId);
      for (const m of unsent) {
        if (other.messages[m.id]) m.id=other.nextId++;
        other.messages[m.id]=m;
      }
      writeThreads(target,threads);
    }
  }
  // У каждого сообщения своя подпись и свои отметки, а содержимое файла
  // общее для всех пересылок. Освобождаем его после удаления последней копии.
  function releaseFiles(files) {
    const remaining = new Set();
    for (const record of Object.values(records)) {
      for (const file of record.files) remaining.add(file.id);
      for (const message of Object.values(record.messages)) {
        for (const file of message.files || []) remaining.add(file.id);
      }
    }
    for (const file of files) {
      if (remaining.has(file.id)) continue;
      const shared=school.roles.some(r=>r!==role && JSON.stringify(readThreads(r)).includes(file.id));
      if (!shared) chatFiles.remove(file);
    }
  }
  function clear() {
    voiceMessages.leave();
    clearTimeout(statusTimer);
    nextAttempt.clear();
    chatFiles.clear();
    for (const id of Object.keys(contacts)) { records[id] = makeRecord(id); versions[id]=snapshot(id); }
  }
  function count(id) {
    return records[id].read ? 0 : (records[id].unseen ?? unread[id] ?? 0);
  }
  function updateBadge() {
    const link = $('nav a[href="#chats"]');
    if (!link) return;
    const total = Object.keys(contacts).reduce((sum,id)=>sum+count(id),0);
    link.classList.toggle('has-unread',total>0);
    link.setAttribute('aria-label', total ? `Чаты, непрочитанных сообщений ${total}` : 'Чаты');
  }
  function selected() {
    if (Object.hasOwn(contacts,filter.contact)) return filter.contact;
    return narrow.matches ? null : staff?sorted()[0]:sections.flatMap(([,ids])=>ids)[0];
  }
  function portrait(id) {
    return school.avatar(id,contacts[id]);
  }
  function contactRow(id, current) {
    const {name,subtitle} = contacts[id];
    return `<a class="chat-link" href="#chats?to=${id}" data-chat="${id}" ${id===current?'aria-current="true"':''}>
      ${portrait(id)}
      <span class="contact-copy">
        <span class="contact-top"><b>${name}</b><span class="contact-stamp"><span class="preview-status"></span><time></time></span></span>
        <span class="contact-sub">${subtitle}${admin&&latest(id).id?` · <span class="queue-${queue(id)}">${queueLabels[queue(id)]}</span>`:''}</span>
        <span class="contact-bottom"><span class="last-message"></span>
          ${count(id)?`<span class="unread-count" aria-label="Непрочитанных сообщений ${count(id)}">${count(id)}</span>`:''}
        </span>
      </span>
    </a>`;
  }
  function contactList(current) {
    if (staff) return staffList(current);
    return `<aside class="contacts" aria-label="Диалоги">${sections.map(([title,ids])=>
      ids.length ? `<section><h2>${title}</h2>${ids.map(id=>contactRow(id,current)).join('')}</section>`:''
    ).join('')}</aside>`;
  }
  function updatePreview(id) {
    const row = $(`[data-chat="${id}"]`);
    const {draft,files,replyTo} = records[id];
    const {day,time,mine,text,files:attachments,forwarded} = latest(id);
    row.querySelector('time').textContent = day==='Сегодня'?time:day;
    const preview = row.querySelector('.last-message');
    const pending = draft.trim() || chatFiles.summary(files) || (replyTo ? 'Ответ на сообщение' : '');
    preview.textContent = pending ? `Черновик: ${pending}` : (mine?'Вы: ':'') + (text || chatFiles.summary(attachments));
    preview.classList.toggle('has-draft',!!pending);
    const media = pending ? files : attachments;
    if (forwarded && !pending) {
      preview.insertAdjacentHTML('afterbegin',icon('Forward',16));
    } else if (media?.length) {
      const symbol = media[0].voice ? 'Mic' : media.every(f=>f.photo) ? 'Images' : 'Paperclip';
      preview.insertAdjacentHTML('afterbegin',icon(symbol,15));
    }
  }
  function outgoing(id,text,files,{replyTo=null,forwarded=false}={}) {
    const record = records[id];
    const time = new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Yekaterinburg'});
    const receipt = { started:Date.now(), outcome:nextAttempt.get(id) || 'read' };
    nextAttempt.delete(id);
    const entry = { id:record.nextId++, day:'Сегодня',time,mine:true,text,receipt,files,replyTo,forwarded };
    record.messages[entry.id] = entry;
    return entry;
  }
  function forwardSheet(from,message) {
    const recipients = sections.flatMap(([,ids])=>ids).filter(id=>id!==from&&!contacts[id].locked);
    const files = message.files || [];
    showSheet('Переслать сообщение','',`<form class="forward-form">
      <div class="forward-preview">
        <div class="forward-files"></div>
        <p></p>
      </div>
      <div class="forward-notice" role="status"></div>
      <fieldset>
        <legend>Выберите чат</legend>
        ${recipients.map(id=>`<label class="forward-contact">
          ${portrait(id)}
          <span class="contact-copy">
            <b>${contacts[id].name}</b>
            <span class="contact-sub">${contacts[id].subtitle}${groups[id]?.completed?' · Завершена':''}</span>
          </span>
          <input type="radio" name="recipient" value="${id}" required>
        </label>`).join('')}
      </fieldset>
      <div class="message-buttons">
        <button type="button" class="cancel-message" data-action="close">Отмена</button>
        <button type="submit" class="primary forward-send" disabled>${icon('Forward',19)}Переслать</button>
      </div>
    </form>`);
    const form = $('.forward-form');
    const submit = form.querySelector('.forward-send');
    const notice = form.querySelector('.forward-notice');
    const recipient = () => form.querySelector('input:checked')?.value;
    let available = !files.length;
    form.querySelector('.forward-preview p').textContent = message.text;
    form.onchange = () => {
      submit.disabled = !available || !recipients.includes(recipient());
    };
    if (files.length) {
      notice.textContent = 'Проверяем вложения…';
      chatFiles.forwardPreview(form.querySelector('.forward-files'),files).then(ready=>{
        if (!form.isConnected) return;
        available = ready;
        notice.textContent = ready ? '' : 'Не все вложения доступны. Переслать это сообщение целиком не получится.';
        form.onchange();
      });
    }
    form.onsubmit = event => {
      event.preventDefault();
      const to = recipient();
      if (!dialog.open || !form.isConnected || submit.disabled || !recipients.includes(to)
        || !available || records[from].messages[message.id]!==message) return;
      submit.disabled = true;
      // Не копируем автора, цитату, реакции и статус исходного сообщения.
      outgoing(to,message.text,files.map(file=>({...file})),{forwarded:true});
      save();
      dialog.close();
      location.hash = 'chats?to='+to;
    };
  }
  function statusSheet(id) {
    const mode = nextAttempt.get(id) || 'read';
    const choices = { read:'Обычно', failed:'Ошибка', unknown:'Нет ответа' };
    return ['Статусы сообщений','',`
      <div class="status-guide">
        ${Object.entries(statuses).map(([key,[symbol,label,description]])=>`
          <div class="guide-item" data-state="${key}">
            ${icon(symbol,20)}<div><b>${label}</b><p>${description}</p></div>
          </div>`).join('')}
      </div>
      <section class="status-demo" data-thread="${id}">
        <h3>Следующее сообщение в демо</h3>
        <div class="tabs" role="group" aria-label="Имитировать результат отправки">
          ${Object.entries(choices).map(([key,label])=>
            `<button data-outcome="${key}" aria-pressed="${mode===key}">${label}</button>`).join('')}
        </div>
        <p>Все статусы имитируются. Сообщения остаются в этой вкладке.</p>
      </section>`];
  }
  function updateHint(id) {
    const mode = nextAttempt.get(id);
    const hint = $('.delivery-hint');
    if (hint) hint.textContent = mode ? `Демо · ${statuses[mode][1]}` : 'Демо · Сообщения видны только вам';
  }
  function paintStatus(node, state, compact) {
    if (node.dataset.state===state) return;
    const [symbol,label] = statuses[state];
    node.dataset.state = state;
    if (compact) {
      node.title = label;
      node.setAttribute('aria-label',label);
      node.setAttribute('role','img');
      node.innerHTML = icon(symbol,16);
      return;
    }
    const bubble = node.closest('.bubble');
    bubble.dataset.state = state;
    node.innerHTML = `${icon(symbol,16)}${label}`;
    bubble.querySelector('.receipt-action')?.remove();
    if (state==='failed' || state==='unknown') {
      const action = document.createElement('button');
      action.className = 'receipt-action';
      action.textContent = state==='failed'?'Повторить':'Проверить';
      action.setAttribute('aria-label', state==='failed'?'Повторить отправку':'Проверить статус');
      bubble.append(action);
    }
  }

  function refreshStatuses() {
    clearTimeout(statusTimer);
    if (!$('.chat-page')) return;
    const now = Date.now();
    let next = Infinity;
    function stateOf(receipt) {
      // В исходных примерах собеседник уже ответил.
      if (!receipt) return 'read';
      const elapsed = now - receipt.started;
      if (receipt.outcome!=='read' && elapsed>=timeline[0][0]) return receipt.outcome;
      for (const [end,state] of timeline) {
        if (elapsed < end) {
          next = Math.min(next,end-elapsed);
          return state;
        }
      }
      return 'read';
    }

    for (const id of Object.keys(contacts)) {
      const last = latest(id);
      const preview = $(`[data-chat="${id}"] .preview-status`);
      if (last.mine) paintStatus(preview,stateOf(last.receipt),true);
      else if (preview.dataset.state) {
        const empty = document.createElement('span');
        empty.className = 'preview-status';
        preview.replaceWith(empty);
      }
    }
    const log = $('.chat-log');
    if (log) {
      const bottom = log.scrollHeight - log.clientHeight - log.scrollTop < 24;
      const messages = records[log.dataset.thread].messages;
      for (const bubble of log.querySelectorAll('.outgoing')) {
        const receipt = messages[bubble.dataset.message].receipt;
        paintStatus(bubble.querySelector('.message-status'),stateOf(receipt),false);
      }
      if (bottom) log.scrollTop = log.scrollHeight;
    }
    if (Number.isFinite(next)) statusTimer = setTimeout(refreshStatuses,next);
  }

  document.addEventListener('click', event => {
    const choice = event.target.closest('.status-demo [data-outcome]');
    const action = event.target.closest('.receipt-action');
    if (!choice && !action) return;
    const id = (choice || action).closest('[data-thread]').dataset.thread;
    if (choice) {
      nextAttempt.set(id,choice.dataset.outcome);
      if (choice.dataset.outcome==='read') nextAttempt.delete(id);
      updateHint(id);
      dialog.close();
      return;
    }
    const bubble = action.closest('.outgoing');
    const entry = records[id].messages[bubble.dataset.message];
    const previous = entry.receipt.outcome;
    if (previous!=='failed' && previous!=='unknown') return;
    // Повтор меняет попытку у той же записи. Проверка только уточняет статус.
    const started = Date.now() - (previous==='unknown' ? timeline[1][0] : 0);
    entry.receipt = { started, outcome:'read' };
    save();
    refreshStatuses();
  });

  const queueLabels={new:'Новое',mine:'В работе',closed:'Решено'};
  const queue=id=>records[id].queue||'new';
  let category='all', query='', unreadOnly=false;
  function sorted() {
    const score=id=>{
      const m=latest(id);
      return m.receipt?.started || (m.day==='Сегодня'?2e4:m.day==='Вчера'?1e4:0)+Number(m.time.replace(':',''));
    };
    return Object.keys(contacts).filter(id=>latest(id).id||records[id].draft||records[id].files.length).sort((a,b)=>score(b)-score(a));
  }
  function matches(id,search) {
    const {name,subtitle,phone,group}=contacts[id];
    const q=search.toLowerCase().trim().replaceAll('ё','е');
    const text=[name,subtitle,school.courses[group]?.title].join(' ').toLowerCase().replaceAll('ё','е');
    const digits=q.replace(/\D/g,'');
    return text.includes(q) || !!(digits&&phone?.replace(/\D/g,'').includes(digits));
  }
  function queueBar(id) {
    const key=queue(id);
    return `<div class="queue-bar"><span class="queue-${key}">${icon(key==='new'?'Inbox':key==='mine'?'UserRoundCheck':'CircleCheck',17)}${key==='mine'?'В работе · '+school.name:queueLabels[key]}</span>
      <button data-queue="${key==='mine'?'closed':'mine'}">${key==='mine'?'Решено':key==='closed'?'Вернуть в работу':'Взять в работу'}</button></div>`;
  }
  function setQueue(id,value) {
    records[id].queue=value;
    save();
    $('.queue-bar').outerHTML=queueBar(id);
    $('.contacts').outerHTML=contactList(id);
    for(const key of Object.keys(contacts)) updatePreview(key);
    setupList();
    refreshStatuses();
  }
  const searchField = (id,placeholder)=>`<label class="staff-search">${icon('Search',19)}<input type="search" id="${id}" aria-label="${placeholder}" placeholder="${placeholder}"></label>`;
  function staffList(current) {
    const ids=sorted();
    const unreadTotal=ids.filter(id=>count(id)).length;
    const filters=admin?{all:'Все',new:'Новые',mine:'В работе',closed:'Решено'}:
      {all:'Все',students:'Ученики',team:'Сотрудники',alumni:teacher?'Архив':'Выпускники'};
    const people=[...ids,...Object.keys(contacts).filter(id=>!ids.includes(id))];
    return `<aside class="contacts" aria-label="Диалоги"><div class="inbox-controls">
      <div class="search-bar">${searchField('find-thread','Имя, телефон или группа')}
        <button data-unread aria-label="Только непрочитанные, ${unreadTotal}" title="Только непрочитанные" aria-pressed="${unreadOnly}">${icon('MailOpen',18)}${unreadTotal}</button></div>
      <div class="chat-chips">${Object.entries(filters).map(([k,t])=>
        `<button data-inbox="${k}" aria-pressed="${k===category}">${t}</button>`).join('')}</div>
      </div>
      <section><h2>${admin?'Обращения':'Диалоги'}</h2>${people.map(id=>contactRow(id,current)).join('')}
      <p class="nothing-found" hidden>Подходящих диалогов нет</p></section></aside>`;
  }
  function setupList() {
    const field=$('#find-thread');
    field.value=query;
    function filterRows() {
      const existing=sorted();
      let countVisible=0;
      for(const row of document.querySelectorAll('[data-chat]')) {
        const id=row.dataset.chat;
        const show=(!unreadOnly||count(id))&&(category==='all'||category===contacts[id].kind||admin&&queue(id)===category);
        row.hidden=!(show && matches(id,query) && (existing.includes(id)||query||row.hasAttribute('aria-current')));
        if (!row.hidden) countVisible++;
      }
      $('.nothing-found').hidden=!!countVisible;
      $('.contacts h2').textContent=unreadOnly?'Непрочитанные':admin?'Обращения':'Диалоги';
    }
    $('[data-unread]').onclick=e=>{
      unreadOnly=!unreadOnly;
      e.currentTarget.setAttribute('aria-pressed',unreadOnly);
      filterRows();
    };
    field.oninput=()=>{query=field.value;filterRows();};
    for (const button of document.querySelectorAll('[data-inbox]')) {
      button.onclick=()=>{
        category=button.dataset.inbox;
        for(const chip of document.querySelectorAll('[data-inbox]')) chip.setAttribute('aria-pressed',chip===button);
        filterRows();
      };
    }
    filterRows();
  }
  document.addEventListener('click',e=>{
    if (!staff) return;
    const btn=e.target.closest('button');
    if (!btn) return;
    if(btn.dataset.queue) return setQueue(selected(),btn.dataset.queue);
    if(btn.hasAttribute('data-start-chat')){
      showSheet('Написать','Личные сообщения',`${searchField('find-person','Имя, телефон или группа')}
        ${sections.map(([title,ids])=>`<div class="choose-section"><h3 class="minor">${title}</h3>
        ${ids.filter(id=>!contacts[id].locked).map(id=>`<a href="#chats?to=${id}" class="row" data-dialog="${id}">${portrait(id)}
          <span class="row-body"><b>${contacts[id].name}</b><span class="row-sub">${contacts[id].subtitle}</span></span>${icon('ChevronRight',18)}</a>`).join('')}</div>`).join('')}
        <p class="nothing-found" hidden>Никого не нашли</p>`);
      const input=$('#find-person');
      input.oninput=()=>{
        for (const row of document.querySelectorAll('[data-dialog]')) row.hidden=!matches(row.dataset.dialog,input.value);
        for (const section of document.querySelectorAll('.choose-section')) section.hidden=!section.querySelector('a:not([hidden])');
        $('#sheet .nothing-found').hidden=!!$('#sheet a:not([hidden])');
      };
      input.oninput();
    }
    if(btn.dataset.person){
      const id=btn.dataset.person;
      const c=contacts[id];
      const groups=c.pupil?(teacher?[c.group]:school.groupIds.filter(k=>school.courses[k].people.includes(c.pupil))):[];
      showSheet(c.name,c.subtitle,`${c.phone?school.tel(c.phone):''}
        ${groups.map(k=>{
          const g=school.courses[k];
          return `<div class="row"><div class="row-body"><b>${g.title} · ${g.code}</b><div class="row-sub">${g.completed?'Обучение завершено':weekdays(g)+' · '+g.time}</div></div>
            ${teacher?link('Группа','roster?group='+k):''}</div>`;
        }).join('')}
        <p class="note">${icon('LockKeyhole',17)}${admin?'Обращение доступно администраторам школы.':'Личный диалог. История доступна только участникам.'}</p>`);
    }
  });
  function highlights(limit,onlyNew=false) {
    return sorted().filter(id=>!onlyNew||count(id)).slice(0,limit).map(id=>
      `<a class="row short-chat" href="#chats?to=${id}">${portrait(id)}<span class="row-body"><b>${contacts[id].name}</b>
      <span class="last-message">${escape(latest(id).text||chatFiles.summary(latest(id).files))}</span></span>
      ${count(id)?`<span class="unread-count">${count(id)}</span>`:icon('ChevronRight',17)}</a>`).join('') || '<p class="row-sub">Нет новых сообщений</p>';
  }
  function otherAlerts(other) {
    const data=readThreads(other);
    const defaults=other==='head'?['lisa','olga','teacher','alla']:['design_lisa','design_olga'];
    return [...new Set([...defaults,...Object.keys(data)])].filter(k=>!data[k]?.read&&(defaults.includes(k)||data[k]?.unseen)).map(id=>{
      const person=school.pupils[id.split('_').at(-1)]||school.team[id];
      return `<a class="row" href="${school.url(other,'chats?to='+id)}">${icon('MessageCircle')}<span class="row-body">${person?.name||'Новое сообщение'}</span>${icon('ChevronRight',18)}</a>`;
    }).join('')||'<p class="row-sub">Нет новых сообщений</p>';
  }
  function broadcast(ids,text,files) {
    const result={};
    for (const id of new Set(ids)) {
      if (!Object.hasOwn(contacts,id)||contacts[id].locked) continue;
      const entry=outgoing(id,text,files.map(file=>({...file})));
      result[id]=entry.id;
    }
    save();
    return result;
  }
  function delivery(id,number) {
    const m=records[id]?.messages[number];
    if (!m) return 'Удалено';
    const receipt=m.receipt;
    if (!receipt) return 'Прочитано';
    const elapsed=Date.now()-receipt.started;
    return statuses[receipt.outcome!=='read'&&elapsed>=1400?receipt.outcome:timeline.find(([ms])=>elapsed<ms)?.[1]||'read'][1];
  }
  function conversation(id) {
    const {name,subtitle,group} = contacts[id];
    return `<section class="conversation" aria-label="Переписка, ${name}">
      <header class="thread-head">
        <a class="icon-btn chat-back" href="#chats" aria-label="К списку чатов">${icon('ArrowLeft',22)}</a>
        ${portrait(id)}
        <div class="contact-copy"><h2>${name}</h2><span class="contact-sub">${subtitle}</span></div>
        ${staff ? `<button class="icon-btn chat-group" data-person="${id}" aria-label="О собеседнике">${icon('Info',21)}</button>`:group ? `<button class="icon-btn chat-group" data-open="group:${id}" aria-label="О группе ${groups[id].code}">${icon('UsersRound',21)}</button>`:''}
      </header>
      ${admin?queueBar(id):''}
      <div class="chat-log" data-thread="${id}" role="log" aria-label="История сообщений" tabindex="0"></div>
      ${contacts[id].locked?`<div class="read-only">${icon('LockKeyhole',17)} Группа завершена. Доступна история переписки.${staff?'':'<div><a href="#chats?to=admin">Администратор</a><a href="#chats?to=head">Руководитель</a></div>'}</div>`:composer(id)}
    </section>`;
  }
  function composer(id) {
    return `<form class="composer">
        <div class="reply-context"></div>
        ${chatFiles.controls()}
        ${voiceMessages.controls()}
        <div class="compose-line">
          <div class="voice-review"></div>
          <button type="button" class="attach-btn" aria-label="Прикрепить фото или файл" aria-haspopup="dialog" title="Прикрепить фото или файл">${icon('Paperclip',23)}</button>
          <textarea rows="1" aria-label="Сообщение" placeholder="Напишите сообщение…" maxlength="4000"></textarea>
          <button type="button" class="mic-btn" aria-label="Записать голосовое сообщение" title="Записать голосовое сообщение">${icon('Mic',23)}</button>
          <button type="submit" class="send-btn" aria-label="Отправить сообщение" disabled>${icon('SendHorizontal',22)}</button>
        </div>
        ${id?`<div class="delivery-tools">
          <span class="delivery-hint"></span>
          <button type="button" class="status-help" data-open="statuses:${id}" aria-label="Статусы сообщений">${icon('CheckCheck',17)}Статусы</button>
        </div>`:''}
      </form>`;
  }
  function page() {
    const id = selected();
    if (id && !records[id].read) {
      records[id].read = true;
      records[id].unseen = 0;
      save();
    }
    return `<div class="chat-page ${id?'chat-open':''}">
      ${headline('Чаты',staff?`<div class="chat-tools">${teacher?`<a href="#mail" class="icon-btn soft-btn" aria-label="Рассылки">${icon('Megaphone')}</a>`:''}<button class="primary" data-start-chat>${icon('Pencil',17)}Написать</button></div>`:'')}
      <div class="messenger">${contactList(id)}${id?conversation(id):''}</div>
    </div>`;
  }
  function addBubble(log, message, actions) {
    const {day,time,mine,text,files} = message;
    if (log.dataset.day !== day) {
      log.dataset.day = day;
      const separator = document.createElement('div');
      separator.className = 'chat-date';
      separator.textContent = day;
      log.append(separator);
    }
    const bubble = document.createElement('div');
    bubble.className = mine?'bubble outgoing':'bubble';
    const body = document.createElement('span');
    body.className = 'message-text';
    body.textContent = text;
    const stamp = document.createElement('time');
    stamp.textContent = time;
    stamp.setAttribute('aria-label',(mine?'Вы, ':'Собеседник, ')+time);
    if (message.forwarded) {
      const mark = document.createElement('div');
      mark.className = 'forwarded-mark';
      mark.innerHTML = icon('Forward',16)+'Переслано';
      bubble.append(mark);
    }
    if (files?.length) chatFiles.appendMessage(bubble,files);
    bubble.append(body);
    if (mine) {
      if (message.receipt) bubble.dataset.sent = message.id;
      const meta = document.createElement('div');
      meta.className = 'message-meta';
      const status = document.createElement('div');
      status.className = 'message-status';
      status.setAttribute('role','status');
      meta.append(stamp,status);
      bubble.append(meta);
    } else bubble.append(stamp);
    actions.decorate(bubble,message);
    log.append(bubble);
  }
  function sizeForKeyboard() {
    const chat = $('.conversation');
    if (!chat || !narrow.matches || !window.visualViewport) return;
    const log = chat.querySelector('.chat-log');
    const atBottom = log.scrollHeight - log.clientHeight - log.scrollTop < 24;
    chat.style.setProperty('--visible-height',visualViewport.height+'px');
    chat.style.setProperty('--visible-top',visualViewport.offsetTop+'px');
    dialog.style.setProperty('--chat-height',visualViewport.height+'px');
    dialog.style.setProperty('--chat-bottom',(visualViewport.offsetTop+visualViewport.height)+'px');
    if (atBottom) log.scrollTop = log.scrollHeight;
  }
  function mount() {
    for (const key of Object.keys(contacts)) updatePreview(key);
    if (staff) setupList();
    const id = selected();
    if (!id) return refreshStatuses();
    if (!narrow.matches) $('.chat-link[aria-current]')?.scrollIntoView({block:'nearest'});
    const record = records[id];
    const log = $('.chat-log');
    const form = $('.composer');
    if (contacts[id].locked) {
      const readonly=messageActions.mount(log,null,record,contacts[id].name);
      for (const entry of Object.values(record.messages)) addBubble(log,entry,readonly);
      sizeForKeyboard();
      refreshStatuses();
      log.scrollTop=log.scrollHeight;
      return;
    }
    function showEmpty() {
      if (!latest(id).id) log.innerHTML=`<div class="empty-dialog">${portrait(id)}<strong>${contacts[id].name}</strong>${contacts[id].subtitle}<span>Начните личную переписку</span></div>`;
    }
    showEmpty();
    const input = form.querySelector('textarea');
    const send = form.querySelector('.send-btn');
    const actions = messageActions.mount(log,form,record,contacts[id].name,{
      changed() {
        save();
        showEmpty();
        updatePreview(id);
        refreshStatuses();
      },
      forward: message=>forwardSheet(id,message),
      releaseFiles
    });
    for (const entry of Object.values(record.messages)) addBubble(log,entry,actions);
    updateHint(id);
    refreshStatuses();
    function canSend() {
      return !form.dataset.capture && (input.value.trim() || record.files.length) && chatFiles.ready(record.files);
    }
    function fitInput() {
      input.style.height = 'auto';
      input.style.height = input.scrollHeight + 'px';
      form.classList.toggle('has-content',!!(input.value.trim() || record.files.length));
      send.setAttribute('aria-label',record.files[0]?.voice?'Отправить голосовое сообщение':'Отправить сообщение');
      send.disabled = !canSend();
    }
    input.value = record.draft;
    sizeForKeyboard();
    input.oninput = () => {
      record.draft = input.value;
      save();
      fitInput();
      updatePreview(id);
    };
    const refreshFiles = chatFiles.mount(form,record,input.oninput);
    log.scrollTop = log.scrollHeight;
    input.onkeydown = event => {
      if (event.key==='Enter' && !narrow.matches && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        form.requestSubmit();
      }
    };
    send.onmousedown = event => event.preventDefault();
    form.onsubmit = event => {
      event.preventDefault();
      if (!canSend()) return;
      if (record.files[0]?.voice) voiceMessages.pause();
      const entry = outgoing(id,input.value.trim(),record.files,{replyTo:record.replyTo});
      log.querySelector('.empty-dialog')?.remove();
      if (admin && queue(id)!=='mine') setQueue(id,'mine');
      updateHint(id);
      addBubble(log,entry,actions);
      record.replyTo = null;
      actions.showReply();
      record.files = [];
      input.value = '';
      refreshFiles();
      refreshStatuses();
      if (!narrow.matches) input.focus({preventScroll:true});
      log.scrollTop = log.scrollHeight;
    };
  }
  document.addEventListener('DOMContentLoaded',()=>{
    narrow.addEventListener('change',()=>{
      if (currentPage!=='chats') return;
      // Не заменяем поле ввода при повороте телефона, если диалог остался открыт.
      if (($('.chat-log')?.dataset.thread ?? null) === selected()) return sizeForKeyboard();
      draw();
      updateBadge();
    });
    window.visualViewport?.addEventListener('resize',sizeForKeyboard);
    window.visualViewport?.addEventListener('scroll',sizeForKeyboard);
  });
  return { page,mount,updateBadge,clear,statusSheet,composer,highlights,otherAlerts,broadcast,delivery };
})();
