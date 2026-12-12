/* Baraem Noor: Quran memorization for kids (iPhone web / PWA build) */
(function () {
  'use strict';

  var APP_VERSION = '1.1.3';

  var DATA = null;          // surahs.json
  var ayahPlayer = null;    // single reused Audio element (iOS gesture-friendly)
  var LISTEN_GOAL = 3;

  // ---------- storage ----------
  function loadJSON(k, d) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; }
  }
  function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function getStars() { return loadJSON('baraem_stars', 0); }
  function setStars(n) { saveJSON('baraem_stars', n); refreshStars(); }
  function getProgress() { return loadJSON('baraem_progress', {}); } // {surahId: [ayah n]}
  function markAyahDone(surahId, ayahN) {
    var p = getProgress();
    if (!p[surahId]) p[surahId] = [];
    if (p[surahId].indexOf(ayahN) === -1) {
      p[surahId].push(ayahN);
      saveJSON('baraem_progress', p);
    }
  }
  function firstPracticeIndex(s) { return s.id === 1 ? 1 : 0; }
  function practiceCount(s) { return s.ayahs.length - firstPracticeIndex(s); }
  function surahDoneCount(s) {
    var done = getProgress()[String(s.id)] || [];
    return s.ayahs.slice(firstPracticeIndex(s)).filter(function (a) {
      return done.indexOf(a.n) !== -1;
    }).length;
  }

  function refreshStars() {
    var n = getStars();
    ['home-stars', 'list-stars', 'mem-stars'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = n;
    });
  }

  // ---------- screens ----------
  function show(id) {
    stopAudio();
    var screens = document.querySelectorAll('.screen');
    for (var i = 0; i < screens.length; i++) screens[i].classList.add('hid');
    document.getElementById(id).classList.remove('hid');
    window.scrollTo(0, 0);
  }

  // ---------- audio: per-ayah clips (streamed, cached by the service worker) ----------
  function stopAudio() {
    if (ayahPlayer) { try { ayahPlayer.pause(); } catch (e) {} }
    var p = document.getElementById('surah-audio');
    if (p) { try { p.pause(); } catch (e) {} }
    var b = document.getElementById('btn-listen');
    if (b) b.classList.remove('playing');
  }
  function ayahError(showIt) {
    var el = document.getElementById('ayah-audio-error');
    if (el) el.classList.toggle('hid', !showIt);
  }
  function playAyah(globalN, btn, onEnd) {
    stopAudio();
    ayahError(false);
    if (!ayahPlayer) ayahPlayer = new Audio();
    var clip = ayahPlayer;
    if (btn) btn.classList.add('playing');
    clip.onended = function () {
      if (ayahPlayer !== clip) return;
      if (btn) btn.classList.remove('playing');
      if (onEnd) onEnd();
    };
    clip.onerror = function () {
      if (btn) btn.classList.remove('playing');
      ayahError(true);
    };
    clip.src = 'audio/' + globalN + '.mp3';
    try {
      var pr = clip.play();
      if (pr && pr.catch) pr.catch(function () {
        if (btn) btn.classList.remove('playing');
        ayahError(true);
      });
    } catch (e) {
      if (btn) btn.classList.remove('playing');
      ayahError(true);
    }
  }

  // ---------- audio: whole surah, streamed from MP3Quran ----------
  function setSurahAudio(s) {
    var player = document.getElementById('surah-audio');
    var n = ('00' + s.id).slice(-3);
    player.src = 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r3/' + n + '.mp3';
    document.getElementById('audio-error').classList.add('hid');
  }

  // ---------- home ----------
  function initHome() {
    document.getElementById('tile-quran').addEventListener('click', function () {
      renderList();
      show('scr-list');
    });
    var soons = document.querySelectorAll('.soon-tile');
    for (var i = 0; i < soons.length; i++) {
      soons[i].addEventListener('click', function () {
        toastSoon();
      });
    }
    var v = document.getElementById('app-version');
    if (v) v.textContent = APP_VERSION;
  }

  var soonT = null;
  function toastSoon() {
    var bar = document.getElementById('stars-bar');
    bar.innerHTML = 'القسم ده جاي في تحديث قريب إن شاء الله!';
    clearTimeout(soonT);
    soonT = setTimeout(function () {
      bar.innerHTML = '<img src="img/2b50.png" class="ic-s"> نجومك: <span id="home-stars">' + getStars() + '</span> نجمة — أحسنت يا بطل! <img src="img/2b50.png" class="ic-s">';
    }, 1800);
  }

  function ayahWord(n) {
    if (n === 2) return 'آيتين';
    if (n >= 3 && n <= 10) return n + ' آيات';
    return n + ' آية';
  }

  // ---------- surah list ----------
  function renderList() {
    var wrap = document.getElementById('surah-list');
    wrap.innerHTML = '';
    DATA.surahs.forEach(function (s, idx) {
      var done = surahDoneCount(s);
      var complete = done >= practiceCount(s);
      var card = document.createElement('button');
      card.className = 'surah-card' + (complete ? ' done' : '');
      card.innerHTML =
        '<div class="surah-num">' + (idx + 1) + '</div>' +
        '<div class="surah-info">' +
          '<div class="surah-name">سورة ' + s.name + '</div>' +
          '<div class="surah-meta">' + ayahWord(s.ayahs.length) + (complete ? ' — خلصتها!' : '') + '</div>' +
        '</div>' +
        '<div class="surah-stars">' + done + '/' + practiceCount(s) + ' <img src="img/2b50.png" alt=""></div>';
      card.addEventListener('click', function () { startSurah(s); });
      wrap.appendChild(card);
    });
    refreshStars();
  }

  // ---------- memorize ----------
  var cur = { surah: null, idx: 0, listens: 0 };

  function startSurah(s) {
    cur.surah = s;
    cur.idx = firstPracticeIndex(s);
    cur.listens = 0;
    document.getElementById('mem-surah-name').textContent = 'سورة ' + s.name;
    renderAyah();
    show('scr-mem');
    setSurahAudio(s);
    // The basmala is an intro even in Al-Fatiha. Keep canonical ayah numbers.
    playAyah(DATA.basmalaGlobal, null, function () {
      playAyah(currentAyah().g, document.getElementById('btn-listen'));
    });
  }

  function currentAyah() {
    return cur.surah.ayahs[cur.idx];
  }

  function renderAyah() {
    var s = cur.surah;

    var txt = document.getElementById('ayah-text');
    var badge = document.getElementById('ayah-badge');

    var a = currentAyah();
    txt.textContent = a.text + ' ﴿' + a.n + '﴾';
    badge.textContent = 'الآية ' + a.n;

    // progress
    var step = cur.idx - firstPracticeIndex(s);
    var doneFrac = step / practiceCount(s);
    document.getElementById('mem-progress').style.width = Math.round(doneFrac * 100) + '%';
    document.getElementById('mem-progress-txt').textContent = (s.id === 1 ? 'خطوة الحفظ ' : 'الآية ') + (step + 1) + ' من ' + practiceCount(s);

    // reset listen dots
    cur.listens = 0;
    updateDots();
  }

  function updateDots() {
    var dots = document.querySelectorAll('#listen-dots .dot');
    for (var i = 0; i < dots.length; i++) {
      dots[i].classList.toggle('on', i < cur.listens);
    }
  }

  function listenCurrent(again) {
    playAyah(currentAyah().g, document.getElementById('btn-listen'));
    if (!again && cur.listens < LISTEN_GOAL) {
      cur.listens++;
      updateDots();
    }
  }

  function doneCurrent() {
    stopAudio();
    var s = cur.surah;
    var a = currentAyah();
    var wasDone = (getProgress()[String(s.id)] || []).indexOf(a.n) !== -1;
    markAyahDone(String(s.id), a.n);
    if (!wasDone) {
      setStars(getStars() + 1);
      starFly();
    }
    if (cur.idx + 1 < s.ayahs.length) {
      cur.idx++;
      renderAyah();
    } else {
      // surah complete
      celebrate(s);
    }
  }

  function starFly() {
    var el = document.getElementById('star-fly');
    el.classList.remove('hid');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    setTimeout(function () { el.classList.add('hid'); }, 1000);
  }

  function celebrate(s) {
    document.getElementById('mem-progress').style.width = '100%';
    document.getElementById('mem-progress-txt').textContent = 'خلصت السورة!';
    var stars = document.getElementById('celebrate-stars');
    stars.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var img = document.createElement('img');
      img.src = 'img/2b50.png';
      stars.appendChild(img);
    }
    document.getElementById('celebrate-sub').textContent = 'حفظت سورة ' + s.name + ' كلها!';
    document.getElementById('celebrate').classList.remove('hid');
  }

  function initMem() {
    document.getElementById('btn-listen').addEventListener('click', function () { listenCurrent(false); });
    document.getElementById('btn-again').addEventListener('click', function () { listenCurrent(true); });
    document.getElementById('btn-done').addEventListener('click', doneCurrent);
    document.getElementById('mem-back').addEventListener('click', function () {
      renderList();
      show('scr-list');
    });
    document.getElementById('celebrate-ok').addEventListener('click', function () {
      document.getElementById('celebrate').classList.add('hid');
      renderList();
      show('scr-list');
    });
    document.getElementById('surah-audio').addEventListener('error', function () {
      document.getElementById('audio-error').classList.remove('hid');
    });
    document.getElementById('audio-retry').addEventListener('click', function () {
      setSurahAudio(cur.surah);
      var playing = document.getElementById('surah-audio').play();
      if (playing) playing.catch(function () {
        document.getElementById('audio-error').classList.remove('hid');
      });
    });
  }

  // ---------- boot ----------
  function boot() {
    new Promise(function (resolve, reject) {
      if (window.SURAHS_DATA) return resolve(window.SURAHS_DATA);
      fetch('data/surahs.json').then(function (r) { return r.json(); }).then(resolve, reject);
    }).then(function (d) {
      DATA = d;
      initHome();
      initMem();
      document.getElementById('list-back').addEventListener('click', function () { show('scr-home'); });
      refreshStars();
      show('scr-home');
      // deep links (used for previews/testing)
      if (location.hash === '#list') { renderList(); show('scr-list'); }
      if (location.hash === '#mem') { startSurah(DATA.surahs[0]); }
      if (location.hash === '#mem2') { startSurah(DATA.surahs[9]); }
    }).catch(function (e) {
      document.body.innerHTML = '<div style="padding:40px;text-align:center;font-weight:800">حصلت مشكلة في تحميل البيانات</div>';
    });
  }

  // hardware/browser back: returns true when handled inside the app
  window.appBack = function () {
    var cel = document.getElementById('celebrate');
    if (cel && !cel.classList.contains('hid')) {
      cel.classList.add('hid');
      renderList();
      show('scr-list');
      return true;
    }
    var mem = document.getElementById('scr-mem');
    if (mem && !mem.classList.contains('hid')) {
      renderList();
      show('scr-list');
      return true;
    }
    var list = document.getElementById('scr-list');
    if (list && !list.classList.contains('hid')) {
      show('scr-home');
      return true;
    }
    return false;
  };

  document.addEventListener('DOMContentLoaded', boot);
})();
