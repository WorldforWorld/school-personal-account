'use strict';

const messageActions = (() => {
  const reactions = new Map([
    ['👍','Нравится'], ['❤️','Сердце'], ['😂','Смешно'], ['🔥','Огонь'], ['🙏','Спасибо'],
    ['👏','Аплодисменты'], ['😍','В восторге'], ['😊','Улыбка'], ['🤔','Думаю'],
    ['😮','Удивление'], ['😢','Грустно'], ['🎉','Поздравляю'], ['💯','На все сто'],
    ['👌','Отлично'], ['👎','Не нравится'], ['✂️','Ножницы'], ['🧵','Нитки']
  ]);
  const quickCount = 5;

  function reactionPicker(message,select) {
    const picker = document.createElement('div');
    picker.className = 'reaction-picker';
    picker.setAttribute('role','group');
    picker.setAttribute('aria-label','Реакции на сообщение');
    const expand = document.createElement('button');
    expand.type = 'button';
    expand.className = 'reaction-expand';
    expand.innerHTML = icon('ChevronDown',20);
    const extra = document.createElement('div');
    extra.className = 'reaction-extra';
    function showExtra(open) {
      extra.hidden = !open;
      expand.setAttribute('aria-expanded',String(open));
      expand.title = open?'Свернуть реакции':'Ещё реакции';
      expand.setAttribute('aria-label',expand.title);
    }
    expand.onclick = () => showExtra(extra.hidden);
    for (const [emoji,label] of reactions) {
      const selected = message.reaction===emoji;
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'reaction-option';
      option.textContent = emoji;
      option.title = selected?'Снять реакцию «'+label+'»':label;
      option.setAttribute('aria-label',option.title);
      option.setAttribute('aria-pressed',String(selected));
      option.onclick = () => {
        dialog.close();
        select(emoji);
      };
      (picker.childElementCount<quickCount?picker:extra).append(option);
    }
    showExtra(!!extra.querySelector('[aria-pressed=true]'));
    picker.append(expand,extra);
    return picker;
  }

  function mount(log,form,record,contactName,{changed,forward,releaseFiles}={}) {
    const {messages} = record;
    const context = form?.querySelector('.reply-context');
    const input = form?.querySelector('textarea');
    const findBubble = id => log.querySelector(`[data-message="${id}"]`);
    const atBottom = () => log.scrollHeight-log.scrollTop-log.clientHeight<24;

    function jump(id) {
      const target = findBubble(id);
      if (!target) return;
      target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
      target.classList.add('message-highlight');
      setTimeout(()=>target.classList.remove('message-highlight'),1600);
    }
    function excerpt(id,compact=false) {
      const source = messages[id];
      const box = document.createElement(compact && source?'button':'div');
      box.className = 'message-excerpt';
      if (!source) {
        box.classList.add('missing-message');
        box.textContent = 'Сообщение удалено';
        return box;
      }
      const author = document.createElement('b');
      author.textContent = source.mine?'Вы':contactName;
      const snippet = document.createElement('small');
      const attachment = chatFiles.summary(source.files);
      snippet.textContent = [attachment,source.text].filter(Boolean).join(' · ');
      box.append(author,snippet);
      if (compact) {
        box.type = 'button';
        box.title = 'Перейти к сообщению';
        box.onclick = () => jump(id);
      } else {
        author.textContent += ` · ${source.day.toLowerCase()}, ${source.time}`;
      }
      return box;
    }
    function quote(id) {
      const box = excerpt(id,true);
      box.classList.add('quoted-message');
      box.dataset.quote = id;
      return box;
    }
    function showReply() {
      const bottom = atBottom();
      context.replaceChildren();
      if (record.replyTo && messages[record.replyTo]) {
        context.innerHTML = `${icon('Reply',21)}
          <button type="button" class="icon-btn cancel-reply" aria-label="Отменить ответ">${icon('X',19)}</button>`;
        const cancel = context.querySelector('.cancel-reply');
        cancel.before(excerpt(record.replyTo,true));
        cancel.onclick = () => reply(null);
      }
      if (bottom) log.scrollTop = log.scrollHeight;
    }
    function reply(id) {
      record.replyTo = id;
      showReply();
      changed();
      const focus = form.classList.contains('has-voice') ? form.querySelector('.voice-play') : input;
      focus?.focus({preventScroll:true});
    }
    function markEdited(bubble) {
      const meta = bubble.querySelector('.message-meta') || bubble.querySelector('time');
      if (meta.querySelector('.edited')) return;
      const label = document.createElement('small');
      label.className = 'edited';
      label.textContent = 'изменено';
      if (meta.matches('time')) label.textContent+=' · ';
      meta.prepend(label);
    }
    function react(message,emoji) {
      if (!log.isConnected || messages[message.id]!==message || !reactions.has(emoji)) return;
      const bubble = findBubble(message.id);
      const bottom = atBottom();
      const focused = document.activeElement?.closest('.message-reaction');
      if (message.reaction===emoji) delete message.reaction;
      else message.reaction = emoji;
      renderReactions(bubble,message);
      if (focused && !focused.isConnected) bubble.querySelector('.message-more').focus({preventScroll:true});
      changed();
      if (bottom) log.scrollTop = log.scrollHeight;
    }
    function renderReactions(bubble,message) {
      bubble.querySelector('.message-reactions')?.remove();
      const items = new Set([message.contactReaction,message.reaction].filter(emoji=>reactions.has(emoji)));
      if (!items.size) return;
      const list = document.createElement('div');
      list.className = 'message-reactions';
      for (const emoji of items) {
        const mine = emoji===message.reaction;
        const shared = mine && emoji===message.contactReaction;
        const people = shared?'Вы и '+contactName:mine?'Вы':contactName;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'message-reaction';
        button.title = people+' · '+reactions.get(emoji);
        button.setAttribute('aria-pressed',String(mine));
        button.setAttribute('aria-label',button.title+(mine?'. Снять реакцию':'. Присоединиться'));
        const badge = document.createElement('b');
        badge.textContent = emoji;
        if (shared) {
          const count = document.createElement('small');
          count.textContent = '2';
          badge.append(count);
        }
        button.append(badge);
        if (form) button.onclick = () => react(message,emoji);
        else {
          button.disabled=true;
          button.setAttribute('aria-label',button.title);
        }
        list.append(button);
      }
      bubble.append(list);
    }
    function decorate(bubble,message) {
      bubble.dataset.message = message.id;
      if (message.replyTo) bubble.prepend(quote(message.replyTo));
      if (message.edited) markEdited(bubble);
      if (!form) return renderReactions(bubble,message);
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'message-more';
      more.title = 'Действия с сообщением';
      more.setAttribute('aria-haspopup','dialog');
      more.setAttribute('aria-label',`Действия с сообщением, ${message.mine?'вы':contactName}, ${message.time}`);
      more.innerHTML = icon('Ellipsis',20);
      bubble.append(more);
      renderReactions(bubble,message);
    }

    // Цитата хранит только номер исходной реплики. Её текст обновляется
    // при редактировании и не сохраняется в других сообщениях после удаления.
    function update(message,text) {
      if (!log.isConnected || !message.mine || messages[message.id]!==message) return;
      const bubble = findBubble(message.id);
      const bottom = atBottom();
      if (text===null) {
        if (record.replyTo===message.id) record.replyTo = null;
        delete messages[message.id];
        const divider = bubble.previousElementSibling;
        if (divider?.matches('.chat-date') && !bubble.nextElementSibling?.matches('.bubble')) divider.remove();
        bubble.remove();
        log.dataset.day = Object.values(messages).at(-1)?.day||'';
      } else {
        message.text = text;
        message.edited = true;
        bubble.querySelector('.message-text').textContent = text;
        markEdited(bubble);
      }
      for (const ref of log.querySelectorAll(`[data-quote="${message.id}"]`)) ref.replaceWith(quote(message.id));
      showReply();
      changed();
      if (text===null && message.files?.length) releaseFiles(message.files);
      if (bottom) log.scrollTop = log.scrollHeight;
    }
    function edit(message) {
      if (!message.mine) return;
      const withFiles = !!message.files?.length;
      showSheet('Изменить сообщение','',`<form class="message-editor">
        <label for="edit-message">${withFiles?'Подпись к вложению':'Текст сообщения'}</label>
        <textarea id="edit-message" rows="4" maxlength="4000" placeholder="${withFiles?'Добавьте подпись…':'Напишите сообщение…'}"></textarea>
        <div class="message-buttons">
          <button type="button" class="cancel-message" data-action="close">Отмена</button>
          <button type="submit" class="primary" disabled>Сохранить</button>
        </div>
      </form>`);
      const editor = $('.message-editor');
      const area = editor.querySelector('textarea');
      const submit = editor.querySelector('[type=submit]');
      area.value = message.text;
      area.oninput = () => {
        const value = area.value.trim();
        submit.disabled = value===message.text || (!value && !withFiles);
      };
      editor.onsubmit = event => {
        event.preventDefault();
        area.oninput();
        if (submit.disabled) return;
        dialog.close();
        update(message,area.value.trim());
      };
      area.focus();
      area.setSelectionRange(area.value.length,area.value.length);
    }
    function confirmRemoval(message) {
      if (!message.mine) return;
      showSheet('Удалить сообщение?','',`<div class="message-removal">
        <p>${message.files?.length?'Сообщение и вложения исчезнут из чата.':'Сообщение исчезнет из чата.'} Отменить удаление нельзя.</p>
        <div class="message-buttons">
          <button type="button" class="cancel-message" data-action="close">Отмена</button>
          <button type="button" class="primary confirm-removal">Удалить</button>
        </div>
      </div>`);
      $('.message-removal').prepend(excerpt(message.id));
      $('.confirm-removal').onclick = () => {
        dialog.close();
        update(message,null);
      };
    }
    function menu(message) {
      if (!message || form.dataset.capture || dialog.open) return;
      voiceMessages.pause();
      showSheet('Сообщение','',`<div class="message-options">
        <button type="button" data-message-action="reply">${icon('Reply',21)}Ответить</button>
        <button type="button" data-message-action="forward">${icon('Forward',21)}Переслать</button>
        ${message.mine?`
          <button type="button" data-message-action="edit">${icon('Pencil',20)}Редактировать</button>
          <button type="button" data-message-action="delete">${icon('Trash2',20)}Удалить</button>`:''}
      </div>`);
      const options = $('.message-options');
      options.before(excerpt(message.id),reactionPicker(message,emoji=>react(message,emoji)));
      options.onclick = event => {
        if (!log.isConnected || messages[message.id]!==message) return;
        const action = event.target.closest('[data-message-action]')?.dataset.messageAction;
        if (action==='reply') {
          dialog.close();
          reply(message.id);
        } else if (action==='forward') forward(message);
        else if (action==='edit') edit(message);
        else if (action==='delete') confirmRemoval(message);
      };
    }
    function openActions(event) {
      const bubble = event.target.closest('.bubble');
      if (!bubble || event.target.closest('button:not(.message-more),a,input,.voice-player')) return;
      if (event.type==='contextmenu') event.preventDefault();
      else if (!event.target.closest('.message-more') && !window.getSelection().isCollapsed) return;
      menu(messages[bubble.dataset.message]);
    }
    if (!form) return {decorate};
    log.addEventListener('click',openActions);
    log.addEventListener('contextmenu',openActions);
    showReply();
    return {decorate,showReply};
  }

  return {mount};
})();
