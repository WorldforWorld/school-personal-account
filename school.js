'use strict';

// Данные и права вымышленных сотрудников. Отдельные роли Марины имеют разные диалоги.
const school = (() => {
  const identities = {
    student:['Анна Ковалёва','Ученик','АК','9000000000'],
    teacher:['Елена Соколова','Преподаватель','ЕС','9000000001'],
    admin:['Ирина Орлова','Администратор','ИО','9000000002'],
    head:['Марина Кузмичева','Руководитель школы','МК','9000000003'],
    marina:['Марина Кузмичева','Преподаватель','МК','9000000003']
  };
  const roles = Object.keys(identities);
  const param = new URLSearchParams(location.search).get('role');
  const role = roles.includes(param)?param:'student';
  const staff = role!=='student';
  const teacher = role==='teacher'||role==='marina';
  const manager = role==='head'||role==='admin';
  const [name,title,initials,phone] = identities[role];
  function read(key,fallback) {
    try { return JSON.parse(sessionStorage.getItem('sewing-demo-'+key)) ?? fallback; } catch { return fallback; }
  }
  function write(key,value) {
    try { sessionStorage.setItem('sewing-demo-'+key,JSON.stringify(value)); } catch {}
  }
  function reset() {
    try {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith('sewing-demo-') && !key.startsWith('sewing-demo-pref-')) sessionStorage.removeItem(key);
      }
    } catch {}
  }
  const url = (key,page=key==='admin'||key==='head'?'chats':'home') => `?role=${key}#${page}`;
  function demoLinks(login=false) {
    return `<div class="demo-access"><b>${login?'Открыть демо без СМС':'Другие демо-профили'}</b><div>${roles.filter(k=>k!=='marina' && (login||k!==role && !(dual&&k==='head'))).map(k=>
      `<a href="${url(k,'demo')}">${icon(k==='teacher'?'BookOpen':k==='head'?'Landmark':k==='admin'?'MessagesSquare':'UserRound',17)}${dual&&!login&&k==='teacher'?'Елена Соколова':identities[k][1]}</a>`).join('')}</div></div>`;
  }
  function phoneRole(digits) {
    if (digits===identities.head[3]) return role==='marina'||role==='head'?role:read('pref-marina','head');
    return roles.find(k=>identities[k][3]===digits) || 'student';
  }
  const names = { anna:'Анна Ковалёва',olga:'Ольга Миронова',vika:'Виктория Лебедева',dina:'Дина Фомина',vera:'Вера Громова',ira:'Ирина Карпова',yulia:'Юлия Зорина',sonya:'Софья Сергеева',lena:'Елена Рыбакова',lisa:'Елизавета Котова',mila:'Мила Сорокина',alla:'Алла Романова' };
  const pupils = Object.fromEntries(Object.entries(names).map(([id,n],i)=>[id,{name:n,phone:`+7 000 000-10-${20+i}`}]));
  const courses = {
    linen:{title:'Шитьё из льна',code:'ЛЁН-08',days:'Пт',time:'10:00–13:00',owner:'teacher',image:'assets/dress.webp',people:['olga','vika','dina','vera','ira'],dates:['12-04','12-11','12-18','12-25','01-15','01-22']},
    cut:{title:'Кройка и шитьё',code:'КИШ-26',days:'Сб',time:'10:00–16:00',owner:'teacher',image:'assets/cutting.webp',people:['anna','dina','yulia','sonya','lena','lisa'],dates:['12-05','12-19','12-26','01-09','01-16','01-23','01-30']},
    model:{title:'Моделирование одежды',code:'КЖО-12',days:'Вт, Чт',time:'18:00–21:00',owner:'maria',image:'assets/dress.webp',people:['anna','ira','lisa','vera'],dates:['12-15','12-17','12-22','12-24','12-29','01-12']},
    design:{title:'Конструирование',code:'КОН-03',days:'Вт, Пт',time:'14:00–17:00',owner:'marina',image:'assets/denim.webp',people:['lisa','olga','lena','sonya'],dates:['12-15','12-18','12-22','12-25','12-29','01-12']},
    base:{title:'Основы шитья',code:'КИШ-18',days:'Пн, Ср',time:'10:00–14:00',owner:'teacher',image:'assets/denim.webp',people:['anna','mila','alla'],completed:'2026-10-28',dates:['10-19','10-21','10-26','10-28']},
    pattern:{title:'Построение выкроек',code:'ВЫК-05',days:'Чт',time:'11:00–14:00',owner:'marina',image:'assets/cutting.webp',people:['mila','alla'],completed:'2026-11-26',dates:['11-12','11-19','11-26']}
  };
  const groupIds = Object.keys(courses);
  const owned = groupIds.filter(k=>courses[k].owner===role);
  const audienceGroups = teacher?owned.filter(k=>!courses[k].completed):groupIds.filter(k=>!courses[k].completed);
  const currentPupils = new Set(audienceGroups.flatMap(k=>courses[k].people));
  const team = {
    teacher:{name:'Елена Соколова',avatar:'assets/chat-elena.webp',subtitle:'Преподаватель'},
    maria:{name:'Мария Петрова',avatar:'assets/chat-maria.webp',subtitle:'Преподаватель'},
    marina:{name:'Марина Кузмичева',avatar:'assets/chat-head.webp',subtitle:'Преподаватель'},
    admin:{name:'Администратор',avatar:'assets/chat-admin.webp',subtitle:'Ирина Орлова'},
    head:{name:'Руководитель школы',avatar:'assets/chat-head.webp',subtitle:'Марина Кузмичева'}
  };
  const contactId = (pupil,group)=>teacher?group+'_'+pupil:pupil;
  const chatKey = (key=role)=>'chats-'+(key==='student'?example:'role-'+key);
  function directory() {
    const contacts={}, sections=[], samples={}, unread={};
    const incoming = {
      teacher:{linen_olga:'Доброе утро! Можно взять на занятие лён с вискозой?',linen_vika:'Подскажите, сколько ткани взять на рубашку?',cut_dina:'Получится отработать субботу в пятницу?'},
      marina:{design_lisa:'Марина, принесу свою основу платья на проверку.',design_olga:'Сегодня начинаем моделирование рукава?'},
      admin:{olga:'Хочу записаться на следующий курс. Есть места?',dina:'Подскажите, когда начинается занятие в субботу?',teacher:'Ирина, в субботу работаем в большой мастерской?',mila:'Планируете мастер-класс по пошиву сумки?'},
      head:{lisa:'Марина, спасибо за встречу! Когда будет следующая?',olga:'Можно пригласить подругу на открытый урок?',teacher:'Подготовила программу весеннего курса.',alla:'Хочу вернуться к вам на занятия в январе.'}
    }[role];
    function student(pupil,group) {
      const key = contactId(pupil,group);
      const course = courses[group];
      const archived = teacher?!!course.completed:!currentPupils.has(pupil);
      const subtitle = teacher?course.title+' · '+course.code:archived?'Выпускница':audienceGroups.filter(g=>courses[g].people.includes(pupil)).map(g=>courses[g].code).join(' · ');
      contacts[key] = {name:names[pupil],pupil,subtitle,kind:archived?'alumni':'students',group,
        locked:teacher&&archived,phone:teacher&&archived?'':pupils[pupil].phone};
      if (pupil==='anna' && (!teacher||role==='teacher')) contacts[key].peer=['student',teacher?group:role];
      return key;
    }
    function addTeam() {
      const ids = teacher?['admin',...(role==='teacher'?['head']:[])]:role==='head'?['admin','teacher','maria']:['head','teacher','maria','marina'];
      for (const key of ids) contacts[key] = {...team[key],kind:'team',peer:key==='maria'?null:[key,role]};
      sections.push(['Сотрудники',ids]);
    }
    if (teacher) {
      for (const k of audienceGroups) sections.push([courses[k].title+' · '+courses[k].code,courses[k].people.map(p=>student(p,k))]);
      addTeam();
      for (const k of owned.filter(k=>courses[k].completed)) sections.push(['Архив · '+courses[k].code,courses[k].people.map(p=>student(p,k))]);
    } else {
      const ids = Object.keys(names).sort((a,b)=>Number(!!incoming[b])-Number(!!incoming[a]));
      sections.push(['Ученики',ids.filter(p=>currentPupils.has(p)).map(p=>student(p))]);
      addTeam();
      sections.push(['Выпускники',ids.filter(p=>!currentPupils.has(p)).map(p=>student(p))]);
    }
    for (const key of Object.keys(contacts)) {
      samples[key] = [];
      if (incoming[key]) {
        samples[key] = [['Сегодня',['10:18','09:52','09:31','09:10'][Object.keys(incoming).indexOf(key)],false,incoming[key]]];
        unread[key] = 1;
      }
    }
    if (role==='admin') {
      samples.vera = [['Вчера','17:20',false,'Как пройти в мастерскую?'],['Вчера','17:22',true,'Вход со двора, второй этаж.']];
      samples.lena = [['Вчера','14:15',false,'Спасибо, получила расписание!']];
    }
    if (role==='teacher') {
      samples.head=[['Сегодня','09:31',true,'Подготовила программу весеннего курса.']];
      samples.admin=[['Сегодня','09:31',true,'Ирина, в субботу работаем в большой мастерской?']];
    }
    return {contacts,sections,samples,unread};
  }
  const escape = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function avatar(key,person) {
    if (person.avatar) return `<img class="contact-photo" alt="" src="${person.avatar}">`;
    const colour = Object.keys(names).indexOf(person.pupil || key)%5;
    return `<span class="contact-photo contact-initial tone-${colour}" aria-hidden="true">${person.name.split(' ').map(s=>s[0]).join('')}</span>`;
  }
  function tel(number) { return `<a class="call-student" href="tel:${number.replace(/[ -]/g,'')}">${icon('Phone',16)}${number}</a>`; }
  const prefsKey='pref-'+(role==='marina'?'head':role);
  const prefs=read(prefsKey,{enabled:true,quiet:true,start:'21:00',end:'08:00'});
  const dual = ['marina','head'].includes(role);
  function switchRole() {
    if (!dual) return '';
    const other=role==='head'?'marina':'head';
    return `<h3 class="minor">Мои роли</h3><div class="role-options">
      <div>${icon('CircleCheck',20)}${title}</div>
      <a href="${url(other)}">${icon('ArrowLeftRight',20)}${identities[other][1]}${icon('ChevronRight',18)}</a></div>`;
  }
  function profileBody() {
    return `<div class="staff-id">${avatar(role,team[role])}<div><b>${name}</b><small>${title}</small></div></div>
      ${switchRole()}
      ${teacher?`<a class="row" href="#mail">${icon('Megaphone')}<span class="row-body">Рассылки</span>${icon('ChevronRight')}</a>`:''}
      ${preferences()}
      <button class="logout" data-action="logout">Выйти из кабинета</button>
      ${demoLinks()}`;
  }
  function preferences() {
    return `<section class="notify-prefs">
      <h3 class="minor">Уведомления</h3>
      <label>Сообщения и занятия<input type="checkbox" data-pref="enabled" ${prefs.enabled?'checked':''}></label>
      <label>Не беспокоить<input type="checkbox" data-pref="quiet" ${prefs.quiet?'checked':''}></label>
      <div class="quiet-time" ${prefs.quiet?'':'hidden'}>
        <label>С <input type="time" data-pref="start" value="${prefs.start}"></label>
        <label>до <input type="time" data-pref="end" value="${prefs.end}"></label>
      </div>
      <p class="row-sub quiet-label">Екатеринбург · демо без системных push-уведомлений</p>
    </section>`;
  }
  document.addEventListener('change',e=>{
    const f=e.target.dataset.pref;
    if (!f) return;
    if (e.target.type==='time' && !e.target.value) e.target.value=prefs[f];
    prefs[f]=e.target.type==='checkbox'?e.target.checked:e.target.value;
    write(prefsKey,prefs);
    document.querySelector('.bell use').setAttribute('href',muted()?'#i-BellOff':'#i-Bell');
    e.target.closest('.notify-prefs').querySelector('.quiet-time').hidden=!prefs.quiet;
  });
  function muted() {
    const t = new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Yekaterinburg'});
    return !prefs.enabled || prefs.quiet && (prefs.start<=prefs.end?t>=prefs.start&&t<prefs.end:t>=prefs.start||t<prefs.end);
  }
  return {role,staff,teacher,manager,identities,roles,name,title,initials,phone,dual,read,write,reset,escape,url,demoLinks,phoneRole,
    pupils,courses,groupIds,owned,audienceGroups,currentPupils,team,contactId,chatKey,directory,avatar,tel,profileBody,preferences,muted};
})();
