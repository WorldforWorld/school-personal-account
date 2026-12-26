'use strict';

// Одна запись или один проигрыватель одновременно во всех диалогах.
const voiceMessages = (() => {
  let capture, playing;
  const bars = 40;

  function clock(seconds) {
    const n = Math.max(0,Math.floor(seconds));
    return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  }
  function controls() {
    return `<div class="voice-panel">
      <div class="voice-head">
        <b role="status">Голосовое сообщение</b>
        <button type="button" class="voice-delete">${icon('Trash2',17)}Удалить</button>
      </div>
      <div class="voice-live">
        <div class="voice-bars" aria-hidden="true"></div>
        <div class="voice-time">0:00</div>
        <button type="button" class="voice-stop">${icon('Square',15)}Стоп</button>
      </div>
    </div>`;
  }
  function compress(peaks) {
    return Array.from({length:bars},(_,i)=>{
      const start = Math.floor(i*peaks.length/bars);
      const end = Math.max(start+1,Math.floor((i+1)*peaks.length/bars));
      let level = 0;
      for (let j=start;j<end;j++) level = Math.max(level,peaks[j] || 0);
      return level;
    });
  }
  function drawWave(node,peaks) {
    if (!node.childElementCount) node.innerHTML = '<i></i>'.repeat(bars);
    for (let i=0;i<bars;i++) node.children[i].style.height = (4 + (peaks[i] || 0)*0.26)+'px';
  }
  function pause() {
    playing?.pause();
    playing = null;
  }
  function player(item,url) {
    const block = document.createElement('div');
    block.className = 'voice-player';
    block.innerHTML = `<audio preload="metadata" playsinline></audio>
      <button type="button" class="voice-play" aria-label="Прослушать голосовое сообщение">${icon('Play',19)}</button>
      <div class="voice-track">
        <div class="voice-bars" aria-hidden="true"></div>
        <input type="range" min="0" max="1000" value="0" aria-label="Перемотка голосового сообщения">
      </div>
      <div class="voice-time"></div>`;
    const audio = block.querySelector('audio');
    const toggle = block.querySelector('.voice-play');
    const seek = block.querySelector('input');
    const wave = block.querySelector('.voice-bars');
    const time = block.querySelector('.voice-time');
    drawWave(wave,item.voice.peaks);
    // В WebM от MediaRecorder длительность бывает неизвестна до конца первого воспроизведения.
    const length = () => Number.isFinite(audio.duration) && audio.duration>0 ? audio.duration : item.voice.seconds;
    function progress() {
      const duration = length();
      const elapsed = audio.ended ? 0 : audio.currentTime;
      const ratio = Math.min(1,elapsed/duration);
      seek.value = Math.round(ratio*1000);
      const total = clock(Math.ceil(duration));
      seek.setAttribute('aria-valuetext',clock(elapsed)+' из '+total);
      time.textContent = audio.paused && !elapsed ? total : clock(elapsed);
      for (let i=0;i<bars;i++) wave.children[i].classList.toggle('played',i<ratio*bars);
    }
    function state() {
      toggle.innerHTML = icon(audio.paused?'Play':'Pause',19);
      toggle.setAttribute('aria-label',audio.paused?'Прослушать голосовое сообщение':'Приостановить воспроизведение');
      progress();
    }
    function failed() {
      if (!block.isConnected) return;
      audio.pause();
      const link = document.createElement('a');
      link.textContent = 'Не удалось воспроизвести. Скачать запись';
      link.href = url;
      link.download = item.name;
      block.replaceChildren(link);
    }
    toggle.onclick = () => {
      if (capture) return;
      if (!audio.paused) return audio.pause();
      pause();
      playing = audio;
      audio.play().catch(err=>{ if (err.name!=='AbortError') failed(); });
    };
    seek.oninput = () => {
      audio.currentTime = length()*Number(seek.value)/1000;
      progress();
    };
    audio.ontimeupdate = audio.ondurationchange = progress;
    audio.onplay = audio.onpause = audio.onended = state;
    audio.onerror = failed;
    audio.src = url;
    progress();
    return block;
  }

  function mount(form,saveVoice,removeVoice) {
    const start = form.querySelector('.mic-btn');
    const stop = form.querySelector('.voice-stop');
    const discard = form.querySelector('.voice-delete');
    const heading = form.querySelector('.voice-head b');
    const wave = form.querySelector('.voice-live .voice-bars');
    const time = form.querySelector('.voice-live .voice-time');
    const notice = form.querySelector('.file-alert');
    const log = form.previousElementSibling;
    function mode(value,label) {
      const bottom = log.scrollHeight-log.scrollTop-log.clientHeight<24;
      form.dataset.capture = value;
      for (const button of log.querySelectorAll('.voice-play')) button.disabled = !!value;
      heading.textContent = label;
      stop.disabled = value!=='recording';
      discard.lastChild.textContent = value==='waiting'?'Отмена':'Удалить';
      if (bottom) log.scrollTop = log.scrollHeight;
    }
    start.onclick = async () => {
      if (capture || form.classList.contains('has-content')) return;
      notice.textContent = '';
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        notice.textContent = 'Запись недоступна. Откройте кабинет в браузере с поддержкой микрофона по HTTPS.';
        return;
      }
      pause();
      let stream, recorder, timer, context, analyser, buffer, began, elapsed;
      const chunks = [], peaks = [];
      const job = {cancel,finish};
      capture = job;
      function release() {
        clearInterval(timer);
        stream?.getTracks().forEach(track=>track.stop());
        context?.close().catch(()=>{});
        context = null;
      }
      function cancel(message='') {
        if (capture!==job) return;
        capture = null;
        if (recorder?.state==='recording') recorder.stop();
        release();
        mode('','Голосовое сообщение');
        notice.textContent = message;
        if (form.isConnected) start.focus({preventScroll:true});
      }
      function finish() {
        if (capture!==job) return;
        if (!recorder) return cancel();
        if (recorder.state!=='recording') return;
        elapsed = performance.now()-began;
        mode('finishing','Сохраняем запись…');
        recorder.stop();
        release();
      }
      function sample() {
        time.textContent = clock((performance.now()-began)/1000);
        if (!analyser) return;
        analyser.getByteTimeDomainData(buffer);
        let peak = 0;
        for (const n of buffer) peak = Math.max(peak,Math.abs(n-128));
        peaks.push(Math.round(100*Math.sqrt(peak/128)));
        const recent = peaks.slice(-bars);
        drawWave(wave,Array(bars-recent.length).fill(0).concat(recent));
      }
      mode('waiting','Ждём доступа к микрофону…');
      discard.focus({preventScroll:true});
      try {
        stream = await navigator.mediaDevices.getUserMedia({audio:true});
        if (capture!==job) { release(); return; }
        if (!form.isConnected || document.hidden) { cancel(); return; }
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = event=>{ if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => cancel('Запись прервалась. Попробуйте ещё раз.');
        recorder.onstop = () => {
          if (capture!==job) return;
          release();
          if (!chunks.length) return cancel('Не удалось записать звук. Попробуйте ещё раз.');
          const type = chunks[0].type || recorder.mimeType;
          const ext = type.includes('mp4')?'m4a':type.includes('ogg')?'ogg':'webm';
          const file = new File(chunks,'Голосовое сообщение.'+ext,{type});
          const seconds = Math.max(0.01,(elapsed ?? performance.now()-began)/1000);
          capture = null;
          mode('','Голосовое сообщение');
          saveVoice(file,{seconds,peaks:compress(peaks)});
          form.querySelector('.voice-review .voice-play')?.focus({preventScroll:true});
        };
        // Отсутствие Web Audio не мешает записать звук через MediaRecorder.
        try {
          context = new AudioContext();
          analyser = context.createAnalyser();
          context.createMediaStreamSource(stream).connect(analyser);
          buffer = new Uint8Array(analyser.fftSize);
          context.resume().catch(()=>{});
        } catch { analyser = null; }
        recorder.start();
        began = performance.now();
        mode('recording','Идёт запись');
        drawWave(wave,[]);
        sample();
        timer = setInterval(sample,80);
        stop.focus({preventScroll:true});
      } catch (error) {
        const denied = ['NotAllowedError','SecurityError'].includes(error.name);
        cancel(denied ? 'Разрешите доступ к микрофону в настройках браузера и попробуйте ещё раз.'
          : 'Микрофон недоступен. Проверьте подключение и повторите попытку.');
      }
    };
    stop.onclick = () => capture?.finish();
    discard.onclick = () => {
      if (capture) return capture.cancel();
      pause();
      removeVoice();
      start.focus({preventScroll:true});
    };
  }
  function leave() {
    capture?.cancel();
    pause();
  }
  window.addEventListener('pagehide',leave);
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden) return;
    pause();
    capture?.finish();
  });
  return {controls, mount, player, pause, leave, clock};
})();
