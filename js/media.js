/* Sourced instructional photos and per-step YouTube chapters.
 * Photos are hosted locally; credits and licences are visible beside every photo.
 * The detailed videos create an iframe only after an explicit tap. */
(function (root) {
  'use strict';
  var CC = 'https://creativecommons.org/licenses/';
  function photo(file, original, author, license, licenseUrl, alt, focus) {
    return {file: file, source: 'https://commons.wikimedia.org/wiki/File:' + original,
      author: author, license: license, licenseUrl: licenseUrl, alt: alt, focus: focus || ''};
  }
  function posture(alt, focus) {
    return photo('posture', 'Postura_chitarra_classica_-_classical_guitar_posture.jpg',
      'Larry Jacobsen (ljguitar)', 'CC BY 2.0', CC + 'by/2.0/', alt, focus);
  }
  function hand(file, original, alt) {
    return photo(file, original, 'Brahmavihara', 'CC BY-SA 3.0', CC + 'by-sa/3.0/', alt);
  }
  function chordPhoto(id, original, author) {
    return photo('chord-' + id.toLowerCase(), original, author, 'CC BY-SA 3.0',
      CC + 'by-sa/3.0/', 'צילום תקריב של מיקום האצבעות באקורד ' + id);
  }
  function video(id, title, by, topic, start) {
    return {id: id, title: title, by: by, topic: topic, start: start || 0};
  }
  var BEATRIX = 'Minimal Effort, Maximum Comfort - how to hold the classical guitar PROPERLY';
  var KATJA = 'How to Sit with the Guitar: Footstool or Support | Guitar for Beginners';
  var ANDY = 'First 7 Chords To Learn on Guitar';
  function beatrix(topic, start) { return video('Rpalo0sbpj4', BEATRIX, 'Beatrix Kovács', topic, start); }
  function katja(topic, start) { return video('XZytx1TwEag', KATJA, 'Katja Hoder', topic, start); }
  function andy(topic, start) { return video('R_qmvyUDvEc', ANDY, 'Andy Guitar', topic, start); }
  function negina(id, chord) { return video(id, 'איך לנגן את אקורד ' + chord + ' בגיטרה - שיעור נגינה', 'Negina Israel', 'הדגמת האקורד ' + chord); }
  function lesson(id, chord) { return video(id, 'שיעור גיטרה למתחילים - אקורד ' + chord + ' (איך עושים ' + chord + ' בגיטרה)', 'לימוד גיטרה', 'הדגמת האקורד ' + chord); }

  var HOLD = {
    chair: {photos: [posture('תקריב הישיבה על כיסא ללא ידיות, כף רגל ימין על הרצפה', 'lower')],
      video: beatrix('גובה הכיסא', 639)},
    stool: {photos: [photo('footstool', 'Poggia_piede_per_chitarra_classica.jpg', 'Elenaf',
      'CC0 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/', 'הדום מתכוונן לכף הרגל'),
      posture('רגל שמאל על ההדום ורגל ימין על הרצפה', 'lower')],
      video: katja('כיסא והדום', 43)},
    contact: {photos: [posture('הגיטרה נשענת על הגוף ועל הירכיים; האמה הימנית נחה על גוף הגיטרה', 'full')],
      video: beatrix('מיקום הגיטרה על הגוף', 252)},
    angle: {photos: [posture('צוואר הגיטרה פונה מעלה וראש הגיטרה קרוב לגובה העיניים', 'guitar')],
      video: katja('מיקום הגיטרה והצוואר', 86)},
    back: {photos: [posture('פלג הגוף העליון זקוף, הכתפיים רפויות', 'upper')],
      video: beatrix('ישיבה מאוזנת לפני שמרימים את הגיטרה', 41)},
    right: {photos: [hand('right-hand', 'RechteHand_Gitarre.jpg', 'תקריב יד ימין, האגודל לצד מיתרי הבס והאצבעות מעל יתר המיתרים')],
      video: beatrix('מיקום יד ימין', 429)},
    left: {photos: [hand('left-side', 'Hand-linksTT.jpg', 'מבט צדי על האצבעות המעוגלות והאגודל מאחורי הצוואר'),
      hand('left-front', 'Aufsicht-LH-SW.jpg', 'מבט חזיתי על קצות האצבעות מעל הסריגים')],
      video: video('kIrriGJYnEY', 'Basic Left Hand Technique Tips for Classical Guitar', 'Bradford Werner / This is Classical Guitar', 'לחיצה נכונה ביד שמאל')}
  };

  var CHORDS = {
    Em: {photos: [chordPhoto('Em', 'Chord_Em.jpg', 'Mjchael')], video: negina('2uPw4Ki1mJI', 'Em')},
    Am: {photos: [chordPhoto('Am', 'Chord_Am.jpg', 'Mjchael')], video: negina('9Vxt29nswT4', 'Am')},
    E: {photos: [chordPhoto('E', 'Mi_maggiore_accordo_chitarra.JPG', 'Elenaf')], video: lesson('KqV8S8UCwLs', 'E'), otherGuitar: true},
    A: {photos: [chordPhoto('A', 'Chord_A.jpg', 'Mjchael')], video: andy('הדגמת האקורד A', 126)},
    D: {photos: [chordPhoto('D', 'Chord_D.jpg', 'Mjchael')], video: negina('l1-qGzEqi_E', 'D')},
    C: {photos: [chordPhoto('C', 'Chord_C.jpg', 'Mjchael')], video: lesson('tL0oIXV0KMI', 'C')},
    G: {photos: [chordPhoto('G', 'Sol_maggiore_accordo_chitarra.JPG', 'Elenaf')], video: andy('הדגמת האקורד G בשלוש אצבעות', 320), otherGuitar: true}
  };

  var beforePlay = function () {};
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function link(text, href) {
    var a = el('a', '', text); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a;
  }
  function renderPhoto(p) {
    var f = el('figure', 'lesson-photo');
    var a = link('', 'assets/photos/' + p.file + '.jpg');
    a.className = 'photo-view ' + p.focus;
    a.setAttribute('aria-label', p.alt + ' - לפתיחת התמונה המלאה');
    var img = el('img'); img.src = a.href; img.alt = p.alt; img.loading = 'lazy'; img.decoding = 'async';
    a.appendChild(img); f.appendChild(a);
    var caption = el('figcaption', 'photo-caption', p.alt);
    var credit = el('span', 'photo-credit');
    credit.appendChild(link(p.author + ' · Wikimedia Commons', p.source));
    credit.appendChild(document.createTextNode(' · '));
    credit.appendChild(link(p.license, p.licenseUrl));
    caption.appendChild(credit); f.appendChild(caption);
    return f;
  }
  function videoTime(seconds) {
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  function resetVideos() {
    document.querySelectorAll('.lesson-video').forEach(function (wrap) {
      var frame = wrap.querySelector('iframe'); if (frame) frame.remove();
      var btn = wrap.querySelector('button'); btn.setAttribute('aria-expanded', 'false');
      btn.textContent = btn.dataset.openLabel;
    });
  }
  function renderVideo(v) {
    var wrap = el('div', 'lesson-video');
    wrap.dataset.id = v.id; wrap.dataset.start = v.start;
    var label = 'לצפייה בהדגמה: ' + v.topic + (v.start ? ' (' + videoTime(v.start) + ')' : '');
    var btn = el('button', 'lesson-video-toggle', label);
    btn.type = 'button'; btn.dataset.openLabel = label; btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', function () {
      var wasOpen = btn.getAttribute('aria-expanded') === 'true';
      resetVideos();
      if (wasOpen) return;
      beforePlay();
      var frame = el('iframe', 'video-frame');
      frame.title = v.title + ' - ' + v.topic;
      frame.src = 'https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&rel=0' + (v.start ? '&start=' + v.start : '');
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; frame.allowFullscreen = true;
      btn.after(frame); btn.setAttribute('aria-expanded', 'true'); btn.textContent = 'סגירת ההדגמה';
    });
    wrap.appendChild(btn);
    var credit = el('p', 'video-credit lesson-video-credit');
    credit.appendChild(link('פתיחה ב-YouTube', 'https://www.youtube.com/watch?v=' + v.id + (v.start ? '&t=' + v.start + 's' : '')));
    credit.appendChild(document.createTextNode(' · ' + v.by));
    wrap.appendChild(credit);
    return wrap;
  }
  function fill(box, entry, isChord) {
    box.replaceChildren();
    entry.photos.forEach(function (p) { box.appendChild(renderPhoto(p)); });
    if (isChord) box.appendChild(el('p', 'muted small photo-note', 'בתצלום רואים היכן האצבעות לוחצות על המיתרים. לאחיזת אגודל ושורש כף היד יש להיעזר בשלב האחיזה.' +
      (entry.otherGuitar ? ' התצלום הוא מגיטרה מסוג אחר; מיקום הסריגים והמיתרים זהה.' : '')));
    if (!isChord) box.appendChild(renderVideo(entry.video));
  }
  root.GuitarMedia = {
    init: function (onPlay) {
      beforePlay = onPlay;
      document.querySelectorAll('#holdSteps .step').forEach(function (step) {
        var entry = HOLD[step.dataset.step];
        if (!entry) return;
        var box = el('div', 'lesson-media');
        step.insertBefore(box, step.querySelector('.check'));
        fill(box, entry, false);
      });
    },
    showChord: function (id) {
      resetVideos();
      var entry = CHORDS[id];
      if (entry) {
        fill(document.getElementById('chordMedia'), entry, true);
        document.getElementById('chordVideo').replaceChildren(renderVideo(entry.video));
      }
    },
    closeVideos: resetVideos
  };
})(window);
