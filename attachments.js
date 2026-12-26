'use strict';

// В истории остаются только метаданные. Бинарные данные храним отдельно от
// sessionStorage, чтобы крупная фотография не вытеснила переписку и черновики.
const chatFiles = (() => {
  const sessionKey = 'sewing-demo-attachment-session';
  const urls = new Map();
  let session, database;
  try { session = sessionStorage.getItem(sessionKey); } catch {}

  function uniqueId() {
    return crypto.getRandomValues(new Uint32Array(4)).join('-');
  }
  function openDatabase() {
    return database ??= new Promise((resolve,reject)=>{
      const request = indexedDB.open('sewing-demo-attachments',1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('files').createIndex('created','created');
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        // Удаляем оставшиеся после закрытия вкладок копии старше суток.
        const store = db.transaction('files','readwrite').objectStore('files');
        const expired = IDBKeyRange.upperBound(Date.now()-86400000);
        store.index('created').openKeyCursor(expired).onsuccess = e => {
          const cursor = e.target.result;
          if (!cursor) return;
          store.delete(cursor.primaryKey);
          cursor.continue();
        };
        resolve(db);
      };
    });
  }
  async function access(mode,key,blob) {
    const db = await openDatabase();
    return new Promise((resolve,reject)=>{
      const tx = db.transaction('files',mode==='get'?'readonly':'readwrite');
      const store = tx.objectStore('files');
      const request = mode==='put' ? store.put({blob,created:Date.now()},key) : store[mode](key);
      tx.oncomplete = () => resolve(request.result?.blob);
      tx.onabort = () => reject(tx.error);
    });
  }
  function add(file,voice) {
    const id = uniqueId();
    const photo = /^image\/(jpeg|png|gif|webp|avif|bmp|heif|heic)$/i.test(file.type)
      || (!file.type && /\.(jpe?g|png|gif|webp|avif|bmp|heif|heic)$/i.test(file.name));
    const blob = file.slice(0,file.size,photo || voice ? file.type : 'application/octet-stream');
    urls.set(id,URL.createObjectURL(blob));
    const item = {id, name:file.name, size:file.size, photo,voice};
    if (!session) {
      try {
        const token = uniqueId() + '/';
        sessionStorage.setItem(sessionKey,token);
        session = token;
      } catch { /* Доступно только до обновления страницы. */ }
    }
    return {item, saved:session ? access('put',session+id,blob) : Promise.reject()};
  }
  async function source(item) {
    if (urls.has(item.id)) return urls.get(item.id);
    if (!session) return;
    const token = session;
    const blob = await access('get',token+item.id).catch(()=>null);
    if (!blob || session!==token) return;
    if (!urls.has(item.id)) urls.set(item.id,URL.createObjectURL(blob));
    return urls.get(item.id);
  }
  function remove(item) {
    if (urls.has(item.id)) URL.revokeObjectURL(urls.get(item.id));
    urls.delete(item.id);
    if (session) access('delete',session+item.id).catch(()=>{});
  }
  function clear() {
    for (const url of urls.values()) URL.revokeObjectURL(url);
    urls.clear();
    if (!session) return;
    const token = session;
    session = null;
    try { sessionStorage.removeItem(sessionKey); } catch {}
    if (window.IDBKeyRange) access('delete',IDBKeyRange.bound(token,token+'\uffff')).catch(()=>{});
  }

  function size(bytes) {
    const unit = bytes<1024 ? 0 : bytes<1048576 ? 1 : bytes<1073741824 ? 2 : 3;
    const value = (bytes / (1024 ** unit)).toLocaleString('ru-RU',{maximumFractionDigits:1});
    return value+' '+['Б','КБ','МБ','ГБ'][unit];
  }
  function summary(files) {
    if (!files?.length) return '';
    if (files[0].voice) return 'Голосовое сообщение · '+voiceMessages.clock(Math.ceil(files[0].voice.seconds));
    if (files.length===1) return files[0].photo ? 'Фото' : files[0].name;
    return files.every(f=>f.photo) ? 'Фото · '+files.length : 'Вложения · '+files.length;
  }

  async function forwardPreview(container,files) {
    const sources = await Promise.all(files.map(source));
    if (!container.isConnected) return false;
    for (const [index,item] of files.entries()) {
      const url = sources[index];
      const row = document.createElement('div');
      row.className = 'forward-file';
      row.innerHTML = `<div class="file-icon">${icon(item.voice?'Mic':item.photo?'Images':'FileText',21)}</div>
        <div class="file-info"><b></b><small></small></div>`;
      row.querySelector('b').textContent = item.voice ? summary([item]) : item.name;
      row.querySelector('small').textContent = url ? size(item.size) : 'Файл недоступен';
      if (item.photo && url) {
        const image = new Image();
        image.alt = '';
        image.onload = () => row.firstElementChild.replaceWith(image);
        image.src = url;
      }
      container.append(row);
    }
    return sources.every(Boolean);
  }

  function pickerSheet() {
    const options = [
      ['camera','Camera','Сделать фото','Открыть камеру телефона'],
      ['gallery','Images','Выбрать из галереи','Одну или несколько фотографий'],
      ['files','FileText','Выбрать файл','Выкройки, документы и другие файлы']
    ];
    return ['Прикрепить','',`<div class="file-options">${options.map(([key,symbol,title,hint])=>
      `<button type="button" data-pick="${key}">
        <span class="file-icon">${icon(symbol,23)}</span>
        <span><b>${title}</b><small>${hint}</small></span>${icon('ChevronRight',18)}
      </button>`).join('')}</div>`];
  }

  function photoSheet() {
    return ['Фото','',`<div class="photo-viewer">
      <img alt="">
      <div class="photo-info"><div><b></b><small></small></div>
        <a class="icon-btn" download aria-label="Скачать фото" title="Скачать фото">${icon('Download',22)}</a>
      </div>
    </div>`];
  }
  function showPhoto(item) {
    openSheet('photo');
    const viewer = $('.photo-viewer');
    const img = viewer.querySelector('img');
    img.src = urls.get(item.id);
    img.alt = item.name;
    viewer.querySelector('b').textContent = item.name;
    viewer.querySelector('small').textContent = size(item.size);
    const link = viewer.querySelector('a');
    link.href = img.src;
    link.download = item.name;
  }
  function fileCard(item,url) {
    const card = document.createElement(url?'a':'div');
    card.className = 'file-card';
    card.innerHTML = `<div class="file-icon">${icon('FileText',22)}</div>
      <div class="file-info"><b></b><small></small></div>${url?icon('Download',19):''}`;
    card.querySelector('b').textContent = item.name;
    card.querySelector('small').textContent = url ? size(item.size) : 'Файл недоступен';
    if (url) {
      card.href = url;
      card.download = item.name;
      card.setAttribute('aria-label','Скачать '+item.name);
      card.title = 'Скачать '+item.name;
    }
    return card;
  }
  // При восстановлении вложений держим последнюю реплику на экране,
  // если ученик ещё не прокрутил историю вверх.
  function replaceSlot(slot,node) {
    const log = slot.closest('.conversation')?.querySelector('.chat-log');
    const bottom = log && log.scrollHeight-log.scrollTop-log.clientHeight<24;
    slot.replaceChildren(node);
    if (bottom) log.scrollTop = log.scrollHeight;
  }
  function display(slot,item,url) {
    if (item.voice && url) {
      replaceSlot(slot,voiceMessages.player(item,url));
      return;
    }
    if (!item.photo || !url) {
      replaceSlot(slot,fileCard(item,url));
      return;
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chat-photo';
    button.setAttribute('aria-label','Открыть фото '+item.name);
    button.onclick = () => showPhoto(item);
    const image = new Image();
    image.alt = item.name;
    image.loading = 'lazy';
    // Например, HEIC на устройстве без декодера остаётся доступен как файл.
    image.onerror = () => {
      item.photo = false;
      replaceSlot(slot,fileCard(item,url));
    };
    image.src = url;
    button.append(image);
    replaceSlot(slot,button);
  }

  function appendMessage(bubble,files) {
    const grid = document.createElement('div');
    grid.className = 'message-files';
    bubble.classList.add('with-files');
    if (files[0].voice) bubble.classList.add('with-voice');
    let remaining = 0;
    for (const [index,item] of files.entries()) {
      const slot = document.createElement('div');
      // Нечётную серию снимков начинаем с крупного фото, остальные идут парами.
      if (item.photo) {
        while (files[index+remaining]?.photo) remaining++;
        if (!files[index-1]?.photo && remaining%2) slot.className = 'full-photo';
        remaining--;
      } else slot.className = 'document-slot';
      grid.append(slot);
      if (urls.has(item.id)) display(slot,item,urls.get(item.id));
      else source(item).then(url=>display(slot,item,url));
    }
    bubble.append(grid);
  }

  function controls() {
    return `<input type="file" name="camera" accept="image/*" capture="environment" hidden>
      <input type="file" name="gallery" accept="image/*" multiple hidden>
      <input type="file" name="files" multiple hidden>
      <div class="draft-files" aria-label="Вложения"></div>
      <div class="file-alert" role="status"></div>`;
  }
  function mount(form,record,changed) {
    const tray = form.querySelector('.draft-files');
    const review = form.querySelector('.voice-review');
    const notice = form.querySelector('.file-alert');
    const input = form.querySelector('textarea');
    const log = form.previousElementSibling;
    const attach = form.querySelector('.attach-btn');
    const conversation = form.closest('.conversation') || form;
    function refresh() {
      const bottom = log.scrollHeight-log.scrollTop-log.clientHeight<24;
      tray.replaceChildren();
      review.replaceChildren();
      form.classList.toggle('has-voice',!!record.files[0]?.voice);
      for (const item of record.files) {
        const slot = item.voice ? review : document.createElement('div');
        if (urls.has(item.id)) display(slot,item,urls.get(item.id));
        else source(item).then(url=>{
          if (!slot.isConnected || !record.files.includes(item)) return;
          display(slot,item,url);
          if (!url) notice.textContent = item.voice ? 'Удалите недоступную запись и запишите сообщение заново.' : 'Удалите недоступный файл и выберите его заново.';
          changed();
        });
        if (item.voice) continue;
        const part = document.createElement('div');
        part.className = 'draft-item';
        part.append(slot);
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'remove-file';
        removeBtn.innerHTML = icon('X',15);
        removeBtn.setAttribute('aria-label','Убрать '+item.name);
        removeBtn.onclick = () => {
          record.files.splice(record.files.indexOf(item),1);
          remove(item);
          refresh();
          attach.focus({preventScroll:true});
        };
        part.append(removeBtn);
        tray.append(part);
      }
      input.placeholder = record.files.length ? 'Добавьте подпись…' : 'Напишите сообщение…';
      notice.textContent = record.files.some(f=>f.temporary) ? 'После обновления страницы вложение будет недоступно.' : '';
      changed();
      if (bottom) log.scrollTop = log.scrollHeight;
    }
    function select(files,voice) {
      if (!files.length || !form.isConnected || form.dataset.capture || record.files[0]?.voice) return;
      let empty = false;
      for (const file of files) {
        if (!file.size) { empty = true; continue; }
        const {item,saved} = add(file,voice);
        record.files.push(item);
        saved.catch(()=>{
          item.temporary = true;
          if (form.isConnected && record.files.includes(item)) {
            notice.textContent = 'После обновления страницы вложение будет недоступно.';
          }
        });
      }
      refresh();
      tray.scrollLeft = tray.scrollWidth;
      if (empty) notice.textContent = 'Пустые файлы нельзя прикрепить. Выберите другой файл.';
    }
    voiceMessages.mount(form,(file,voice)=>select([file],voice),()=>{
      if (!record.files[0]?.voice) return;
      remove(record.files.shift());
      refresh();
    });
    attach.onclick = () => {
      openSheet('attach');
      $('.file-options').onclick = event => {
        const button = event.target.closest('[data-pick]');
        if (!button) return;
        dialog.close();
        if (form.isConnected) form.elements.namedItem(button.dataset.pick).click();
      };
    };
    for (const picker of form.querySelectorAll('input[type=file]')) {
      picker.onchange = () => {
        select(picker.files);
        picker.value = '';
      };
    }
    input.onpaste = event => {
      if (!event.clipboardData?.files.length) return;
      event.preventDefault();
      select(event.clipboardData.files);
    };
    conversation.ondragover = event => {
      if (event.dataTransfer.types.includes('Files')) event.preventDefault();
    };
    conversation.ondrop = event => {
      if (!event.dataTransfer.files.length) return;
      event.preventDefault();
      select(event.dataTransfer.files);
    };
    refresh();
    return refresh;
  }
  function ready(files) {
    return files.every(item=>urls.has(item.id));
  }
  return { controls, mount, ready, appendMessage, remove, clear, pickerSheet, photoSheet, summary, forwardPreview };
})();
