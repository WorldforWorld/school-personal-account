'use strict';

// Имитация входа. Телефон и код остаются только в текущей форме.
// Флаг нужен для навигации между демонстрационными примерами в одной вкладке.
const login = (() => {
  const sessionKey = 'sewing-demo-open';
  let entered = false;
  try { entered = sessionStorage.getItem(sessionKey) === 'yes'; } catch {}
  let phone = '';
  let timer;
  let code = '';
  let resendAt = 0;

  function setSession(value) {
    entered = value;
    try {
      if (value) sessionStorage.setItem(sessionKey, 'yes');
      else sessionStorage.removeItem(sessionKey);
    } catch { /* Просмотр файла в браузере без хранилища. */ }
    clearInterval(timer);
    code = phone = '';
    resendAt = 0;
  }
  function frame(title, description, body) {
    document.title = title + ' · Школа Марины Кузмичевой';
    document.body.classList.add('signed-out');
    $('#page').innerHTML = `<section class="login-panel">
      <div class="login-photo" aria-hidden="true"></div>
      <div class="login-side">
        <div class="brand">${$('.masthead .brand').innerHTML}</div>
        <div class="login-text"><h1>${title}</h1><p>${description}</p></div>
        ${body}
      </div>
    </section>`;
    window.scrollTo(0,0);
  }
  function formatPhone(digits) {
    if (!digits) return '';
    return '(' + digits.slice(0,3) + (digits.length>3 ? ') ' + digits.slice(3,6) : '') +
      (digits.length>6 ? '-' + digits.slice(6,8) : '') + (digits.length>8 ? '-' + digits.slice(8,10) : '');
  }
  function phoneStep(focus = false) {
    clearInterval(timer);
    frame('Вход в кабинет', 'Введите номер телефона, который вы указали в школе.', `
      <form class="login-form" novalidate>
        <label for="phone">Номер телефона</label>
        <div class="phone-field"><span>+7</span>
          <input type="tel" id="phone" inputmode="tel" autocomplete="tel-national" placeholder="(900) 000-00-00"
            value="${formatPhone(phone)}" aria-describedby="login-error" required>
        </div>
        <div id="login-error" role="alert"></div>
        <button class="primary" type="submit">Получить код ${icon('ArrowRight',19)}</button>
        <div class="demo-hint">
          ${icon('Info',17)}<div>Демо-режим. СМС не отправляется.
          <button type="button" class="inline-action" id="test-phone">Подставить тестовый номер</button></div>
        </div>
      </form>${school.demoLinks(true)}`);
    const field = $('#phone');
    if (focus) field.focus();
    $('#test-phone').onclick = () => {
      phone = school.phone;
      field.value = formatPhone(phone);
      field.removeAttribute('aria-invalid');
      $('#login-error').textContent = '';
      $('.login-form .primary').focus();
    };
    field.oninput = () => {
      // Сохраняем положение курсора при редактировании номера в середине.
      const raw = field.value;
      let digits = raw.replace(/\D/g,'');
      let offset = raw.slice(0, field.selectionStart).replace(/\D/g,'').length;
      if ((digits.length===11 && /^[78]/.test(digits)) || raw.startsWith('+7')) {
        digits = digits.slice(1);
        offset--;
      }
      phone = digits.slice(0,10);
      field.value = formatPhone(phone);
      let cursor = 0;
      while (offset>0 && cursor<field.value.length) {
        if (/\d/.test(field.value[cursor])) offset--;
        cursor++;
      }
      field.setSelectionRange(cursor,cursor);
      field.removeAttribute('aria-invalid');
      $('#login-error').textContent = '';
    };
    $('.login-form').onsubmit = event => {
      event.preventDefault();
      field.oninput();
      if (phone.length!==10) {
        $('#login-error').textContent = 'Введите 10 цифр номера после +7.';
        field.setAttribute('aria-invalid','true');
        field.focus();
        return;
      }
      codeStep();
    };
  }
  function codeStep() {
    frame('Код из СМС', `Введите 5 цифр для номера <strong>+7 ${formatPhone(phone)}</strong>`,`
      <button type="button" id="change-phone" class="inline-action">Изменить номер</button>
      <form class="login-form code-form" novalidate>
        <label class="code-field">
          <input id="sms" type="text" inputmode="numeric" autocomplete="one-time-code" aria-label="Пятизначный код из СМС" aria-describedby="login-error" required>
          ${'<span aria-hidden="true"></span>'.repeat(5)}
        </label>
        <div id="login-error" role="alert"></div>
        <button type="submit" class="primary">Войти ${icon('ArrowRight',19)}</button>
        <button type="button" id="resend" class="inline-action"></button>
        <div class="demo-hint">
          ${icon('Info',17)}<div>Демокод <b id="demo-code" aria-live="polite"></b>
          <button type="button" class="inline-action" id="use-code">Ввести код автоматически</button></div>
        </div>
      </form>`);
    const field = $('#sms');
    const slots = document.querySelectorAll('.code-field span');
    const resend = $('#resend');
    function updateSlots() {
      slots.forEach((slot,i) => {
        slot.textContent = field.value[i] || '';
        slot.classList.toggle('writing',i===field.value.length);
      });
    }
    function check() {
      if (field.value!==code) {
        $('#login-error').textContent = field.value.length===5 ?
          'Код не подошёл. Проверьте цифры и попробуйте ещё раз.' : 'Введите все 5 цифр кода.';
        field.setAttribute('aria-invalid','true');
        field.focus();
        field.select();
        return;
      }
      const target = school.phoneRole(phone);
      setSession(true);
      field.blur();
      location.replace(target!==school.role ? school.url(target) : school.manager?'#chats':'#home');
    }
    function countdown() {
      const remaining = Math.ceil((resendAt-Date.now())/1000);
      resend.disabled = remaining>0;
      resend.textContent = remaining>0 ? `Получить новый код через ${remaining} с` : 'Получить новый код';
      if (remaining<=0) clearInterval(timer);
    }
    function issue() {
      clearInterval(timer);
      code = code==='48216' ? '73059' : '48216';
      $('#demo-code').textContent = code;
      resendAt = Date.now()+30000;
      field.value = '';
      field.removeAttribute('aria-invalid');
      $('#login-error').textContent = '';
      updateSlots();
      countdown();
      timer = setInterval(countdown,1000);
      field.focus();
    }
    $('#change-phone').onclick = () => phoneStep(true);
    resend.onclick = issue;
    $('#use-code').onclick = () => { field.value = code; field.oninput(); };
    field.oninput = () => {
      field.value = field.value.replace(/\D/g,'').slice(0,5);
      field.removeAttribute('aria-invalid');
      $('#login-error').textContent = '';
      updateSlots();
      if (field.value.length===5) check();
    };
    $('.code-form').onsubmit = event => {event.preventDefault(); check();};
    issue();
  }
  return {
    show() {
      setSession(false);
      if (location.hash!=='#login') location.replace('#login');
      else phoneStep();
    },
    enter: () => setSession(true),
    signedIn: () => entered
  };
})();
