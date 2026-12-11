'use strict';

const { grade, groups } = window.questVocabulary;
const quest = document.querySelector('#quest');
const announcer = document.querySelector('#announcer');
const soundControl = document.querySelector('#sound');
const audio = new Audio();
const art = 'assets/art/';
const audioFolder = 'assets/audio/';

const activities = [
  { id: 'words', title: 'Look, Listen and Repeat', hint: 'Tap a card. Say the word.', art: 'book', colour: 'mint' },
  { id: 'missing', title: 'What’s Missing?', hint: 'Spot the picture that disappears.', art: 'mitten', colour: 'rose' },
  { id: 'shop', title: 'Christmas Shop', hint: 'Listen and fill the basket.', art: 'basket', colour: 'honey' },
  { id: 'guests', title: 'Christmas Guests', hint: 'Match the cards to the guests.', art: 'parcel', colour: 'ice' },
];
const guests = [
  { name: 'Snowman', art: 'snowman' },
  { name: 'Fox', art: 'fox' },
  { name: 'Hare', art: 'hare' },
  { name: 'Reindeer', art: 'reindeer' },
];
const icons = {
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></svg>',
  mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4zm5 4 5 6m0-6-5 6"/></svg>',
  arrow: '<span aria-hidden="true">→</span>',
};

const vocabulary = Object.values(groups).map(entries => entries.map(([word, phrase, numeral]) => ({
  word,
  phrase,
  numeral,
  id: word.toLowerCase().replaceAll(' ', '-'),
})));

let round;
let screen = 'home';
let game;
let soundOn = true;
let soundError = false;
let cueVersion = 0;
let cancelClip = () => {};
let hideTimer;

function shuffle(values) {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

function makeRound() {
  const picks = vocabulary.map(cards => shuffle(cards).slice(0, 3));
  const targets = [0, 1, 2].map(index => shuffle(picks.map(cards => cards[index])));
  const cards = shuffle(picks.flat());

  return {
    cards,
    done: new Set(),
    missing: targets[0].map(target => {
      const shown = shuffle([target, ...shuffle(cards.filter(card => card !== target)).slice(0, 3)]);
      const options = shuffle([target, ...shuffle(shown.filter(card => card !== target)).slice(0, 2)]);
      return { target, shown, options };
    }),
    shop: targets[1].map(target => ({
      target,
      options: shuffle([target, ...shuffle(cards.filter(card => card !== target)).slice(0, 2)]),
    })),
    guests: targets[2],
    guestOptions: shuffle(targets[2]),
  };
}

function stopAudio() {
  cueVersion++;
  cancelClip();
  audio.pause();
}

function playClip(id) {
  return new Promise(resolve => {
    function cancel() {
      finish(true);
    }
    function finish(ok) {
      if (cancelClip !== cancel) return;
      audio.onended = null;
      audio.onerror = null;
      cancelClip = () => {};
      resolve(ok);
    }
    cancelClip = cancel;
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.src = audioFolder + id + '.mp3';
    audio.play().catch(() => finish(false));
  });
}

async function play(...clips) {
  stopAudio();
  if (!soundOn) return;
  const version = cueVersion;
  for (const clip of clips) {
    const played = await playClip(clip);
    if (version !== cueVersion) return;
    if (!played) {
      soundError = true;
      if (screen === 'shop' || screen === 'guests') {
        render();
        announce('Audio could not play. Use Read the clue to keep playing.');
      }
      return;
    }
  }
}

function announce(text) {
  announcer.textContent = text;
}

function stars() {
  const count = round.done.size;
  const symbols = [0, 1, 2].map(index => index < count ? '★' : '☆').join(' ');
  return `<span class="star-tracker" role="img" aria-label="${count} of 3 stars"><span aria-hidden="true">${symbols}</span></span>`;
}

function button(label, action, options = {}) {
  const { kind = 'primary', icon = '', index, disabled = false, focus = false } = options;
  return `<button type="button" class="button ${kind}" data-action="${action}"
    ${index === undefined ? '' : `data-index="${index}"`} ${disabled ? 'disabled' : ''} ${focus ? 'data-focus' : ''}>${icon}${label}</button>`;
}

function picture(card, alt = '') {
  if (card.numeral !== undefined) {
    return `<span class="number-art" ${alt ? `role="img" aria-label="${alt}"` : 'aria-hidden="true"'}>
      <img src="${art}number-tag.webp" alt="" draggable="false"><span>${card.numeral}</span>
    </span>`;
  }
  return `<img class="card-image" src="assets/cards/${card.id}.webp" alt="${alt}" draggable="false">`;
}

function cardButton(card, options = {}) {
  const { glossary = false, wrong = false, correct = false, locked = false } = options;
  const action = glossary ? 'word' : 'answer';
  return `<button type="button" class="picture-card${wrong ? ' wrong' : ''}${correct ? ' correct' : ''}"
      data-action="${action}" data-card="${card.id}" ${locked ? 'disabled' : ''}
      ${glossary ? `aria-label="Listen to ${card.word}" aria-pressed="${game.selected === card.id}"` : `aria-label="${card.word}"`}>
      ${picture(card)}
      ${glossary ? `<span class="word-label">${card.word}${icons.sound}</span>` : ''}
      ${correct ? '<span class="correct-mark" aria-hidden="true">✓</span>' : ''}
    </button>`;
}

function home() {
  const finished = round.done.size === 3;
  return `<section class="hero${finished ? ' finished' : ''}" aria-labelledby="main-title">
    <div class="hero-copy">
      <p class="eyebrow"><span aria-hidden="true">✦</span> Spotlight ${grade} · First-term English</p>
      ${finished ? '<div class="celebration-stars" role="img" aria-label="All three stars earned">★ ★ ★</div>' : ''}
      <h1 id="main-title" tabindex="-1">${finished ? 'Happy<br>New Year!' : 'Christmas<br>Picture Quest'}</h1>
      <p class="hero-text">${finished ? 'You earned all three stars. Ready for a fresh set of pictures?' : 'Listen, look and play in the Christmas workshop.'}</p>
      ${finished ? button('New Round', 'new', { icon: '<span aria-hidden="true">↻</span>' }) : button('Start quest ' + icons.arrow, 'start')}
    </div>
  </section>
  <section class="activities" aria-labelledby="activities-title">
    <div class="section-heading">
      <div>
        <h2 id="activities-title">Choose an activity</h2>
        <p>Explore the picture cards and collect three stars.</p>
      </div>
      ${stars()}
    </div>
    <div class="activity-grid">
      ${activities.map(activity => `<button type="button" class="activity ${activity.colour}"
          data-action="open" data-screen="${activity.id}">
        <span class="activity-art"><img src="${art}${activity.art}.webp" alt="" draggable="false">
          ${round.done.has(activity.id) ? '<span class="earned" aria-label="Star earned">★</span>' : ''}
        </span>
        <span class="activity-info">
          <span><strong>${activity.title}</strong><small>${activity.hint}</small></span>
          <span class="activity-arrow" aria-hidden="true">↗</span>
        </span>
      </button>`).join('')}
    </div>
  </section>`;
}

function sceneFrame(content) {
  const activity = activities.find(item => item.id === screen);
  return `<article class="scene ${activity.colour}" aria-labelledby="scene-title">
    <header class="scene-header">
      <div class="scene-top">
        ${button('Activities', 'home', { kind: 'quiet', icon: '<span aria-hidden="true">←</span>' })}
        ${stars()}
      </div>
      <div class="scene-heading">
        <img src="${art}${activity.art}.webp" alt="" draggable="false">
        <h1 id="scene-title" tabindex="-1">${activity.title}</h1>
      </div>
    </header>
    <div class="scene-body">${content}</div>
  </article>`;
}

function glossary() {
  return `<div class="prompt-row">
      <p class="instruction">Tap a picture. Listen and say the word.</p>
      ${button('Listen to the instructions', 'help', { kind: 'quiet audio-button', icon: icons.sound })}
    </div>
    <div class="cards glossary">${round.cards.map(card => cardButton(card, { glossary: true })).join('')}</div>
    <div class="scene-actions">
      <button type="button" class="button primary" data-action="open" data-screen="missing">
        Next: What’s Missing? ${icons.arrow}
      </button>
    </div>`;
}

function quiz(index, limit = 4) {
  return `<span class="counter">${index + 1} / ${limit}</span>`;
}

function feedback(positive, negative = 'Try again.') {
  if (game.correct) return `<span class="feedback good"><span aria-hidden="true">✓</span> ${positive}</span>`;
  if (game.wrong) return `<span class="feedback retry">${negative}</span>`;
  return '';
}

function optionsMarkup(options) {
  return `<div class="cards quiz-options">${options.map(card => cardButton(card, {
    wrong: game.wrong === card.id,
    correct: game.correct && game.target === card,
    locked: game.correct,
  })).join('')}</div>`;
}

function missing() {
  const { target, shown, options } = round.missing[game.index];
  const hidden = game.phase === 'guess';
  const hiding = game.phase === 'hiding';
  let instruction = 'Look at the four pictures.';
  if (hiding) instruction = 'Look closely…';
  if (hidden) instruction = game.correct ? 'You found it!' : 'What’s missing? Say the word, then choose the picture.';
  return `<div class="prompt-row"><p class="instruction" ${hidden && !game.correct ? 'tabindex="-1" data-focus' : ''}>${instruction}</p>${quiz(game.index)}</div>
    <div class="cards display-cards${hiding ? ' hiding' : ''}">
      ${shown.map(card => `<div class="display-card${hidden && card === target ? ' covered' : ''}">
        ${hidden && card === target ? '<span role="img" aria-label="Missing picture">?</span>' : picture(card, card.word)}
      </div>`).join('')}
    </div>
    ${hidden ? optionsMarkup(options) : ''}
    <div class="scene-actions">
      ${hidden ? feedback(`It was ${target.phrase}.`) : ''}
      ${hidden && game.correct ? button(game.index < 3 ? 'Next picture' : 'Finish', 'next', { focus: true }) : ''}
      ${hidden ? '' : button('Hide a card', 'hide', { disabled: hiding, focus: !hiding })}
    </div>`;
}

function showTranscript() {
  return game.transcript ?? (!soundOn || soundError);
}

function replayCaption() {
  return button(showTranscript() ? 'Hide the clue' : 'Read the clue', 'transcript', { kind: 'quiet' });
}

function shop() {
  const { target, options } = round.shop[game.index];
  const caption = `Can you find ${target.phrase}?`;
  return `<div class="prompt-row"><p class="instruction">Listen and put the right picture in the basket.</p>${quiz(game.index)}</div>
    <div class="listen-panel">
      <div class="basket-visual">
        <img src="${art}basket.webp" alt="" draggable="false">
        ${game.correct ? `<span class="basket-card" aria-hidden="true">${picture(target)}</span>` : ''}
      </div>
      <div class="listen-content">
        <div class="listen-actions">
          ${button('Listen again', 'replay', { kind: 'secondary audio-button', icon: icons.sound, focus: !game.correct })}
          ${replayCaption()}
        </div>
        ${showTranscript() ? `<p class="transcript">${caption}</p>` : ''}
      </div>
    </div>
    ${optionsMarkup(options)}
    <div class="scene-actions">
      ${feedback(`In the basket! · ${target.word}`)}
      ${game.correct ? button(game.index < 3 ? 'Next order' : 'Finish', 'next', { focus: true }) : ''}
    </div>`;
}

function guestChip(guest, index, active) {
  const heard = game.heard.has(index);
  return `<button type="button" class="guest${active ? ' active' : ''}${heard ? ' heard' : ''}"
      data-action="hear-guest" data-index="${index}" aria-label="Listen to ${guest.name}" aria-pressed="${heard}">
      <img src="${art}${guest.art}.webp" alt="" draggable="false">
      <span>${guest.name}</span>${heard ? '<span class="guest-check" aria-hidden="true">✓</span>' : ''}
    </button>`;
}

function guestCaption(index) {
  return `<p class="transcript">My card shows ${round.guests[index].phrase}.</p>`;
}

function guestGame() {
  const listening = game.phase === 'listen';
  const index = game.index;
  const guest = guests[index];
  if (listening) {
    return `<div class="prompt-row"><p class="instruction">Tap each guest and remember their card.</p>
      <span class="counter">${game.heard.size} / 4</span></div>
      <div class="guest-row">${guests.map((person, position) => guestChip(person, position, position === game.speaker)).join('')}</div>
      <div class="scene-actions">
        ${game.speaker >= 0 ? replayCaption() : ''}
        ${button('Give out the cards', 'give', { disabled: game.heard.size < guests.length })}
      </div>
      ${game.speaker >= 0 && showTranscript() ? guestCaption(game.speaker) : ''}`;
  }
  const options = round.guestOptions.filter(card => !game.delivered.has(card.id));
  return `<div class="prompt-row"><p class="instruction">Choose a card for ${guest.name}.</p>${quiz(index)}</div>
    <div class="listen-panel">
      <img src="${art}${guest.art}.webp" alt="" draggable="false">
      <div class="listen-content">
        <div class="listen-actions">
          ${button('Listen again', 'replay', { kind: 'secondary audio-button', icon: icons.sound, focus: !game.correct })}
          ${replayCaption()}
        </div>
        ${showTranscript() ? guestCaption(index) : ''}
      </div>
    </div>
    ${optionsMarkup(options)}
    <div class="scene-actions">
      ${feedback(`Card delivered! · ${game.target.word}`)}
      ${game.correct ? button(index < 3 ? 'Next guest' : 'Finish', 'next', { focus: true }) : ''}
    </div>`;
}

function complete() {
  return `<div class="complete">
    <span class="big-star" aria-hidden="true">★</span>
    <h2 tabindex="-1" data-focus>Star earned!</h2>
    <p>${round.done.size} of 3 stars collected.</p>
    ${button(round.done.size === 3 ? 'See the celebration' : 'Choose another activity', 'home', { icon: icons.arrow })}
  </div>`;
}

function render(focus = '') {
  const views = { words: glossary, missing, shop, guests: guestGame };
  quest.innerHTML = screen === 'home' ? home() : sceneFrame(game.phase === 'complete' ? complete() : views[screen]());
  if (focus === 'heading') quest.querySelector('h1')?.focus({ preventScroll: true });
  if (focus === 'next') quest.querySelector('[data-focus]')?.focus({ preventScroll: true });
}

function renderSound() {
  soundControl.innerHTML = `${soundOn ? icons.sound : icons.mute}<span>Sound ${soundOn ? 'on' : 'off'}</span>`;
  soundControl.setAttribute('aria-pressed', String(soundOn));
}

function goHome() {
  clearTimeout(hideTimer);
  stopAudio();
  screen = 'home';
  render('heading');
  window.scrollTo(0, 0);
}

function showActivity(id, welcome = false) {
  clearTimeout(hideTimer);
  stopAudio();
  screen = id;
  game = {
    index: 0,
    phase: id === 'guests' ? 'listen' : 'look',
    speaker: -1,
    heard: new Set(),
    delivered: new Set(),
  };
  if (id === 'missing' || id === 'shop') game.target = round[id][0].target;
  render('heading');
  window.scrollTo(0, 0);
  if (id === 'words') {
    if (welcome) play('welcome', 'repeat');
    else play('repeat');
  }
  if (id === 'missing') play('look');
  if (id === 'shop') play('shop', game.target.id + '/find');
  if (id === 'guests') play('listen');
}

function hidePicture() {
  if (game.phase !== 'look') return;
  game.phase = 'hiding';
  render();
  const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 640;
  hideTimer = setTimeout(() => {
    game.phase = 'guess';
    render('next');
    play('missing');
  }, delay);
}

function replay() {
  if (screen === 'shop') play(game.target.id + '/find');
  if (screen === 'guests') {
    const index = game.phase === 'listen' ? game.speaker : game.index;
    if (index >= 0) play(round.guests[index].id + '/guest');
  }
}

function answer(id) {
  if (game.correct) return;
  const playedCard = round.cards.find(card => card.id === id);
  if (playedCard === game.target) {
    game.correct = true;
    game.wrong = null;
    render('next');
    announce('Great job! ' + game.target.word);
    play('great', game.target.id + '/word');
  } else {
    game.wrong = id;
    render();
    quest.querySelector(`[data-card="${id}"]`)?.focus({ preventScroll: true });
    announce('Try again.');
    play('retry');
  }
}

function next() {
  if (!game.correct) return;
  if (screen === 'guests') game.delivered.add(game.target.id);
  if (game.index === 3) {
    round.done.add(screen);
    game.phase = 'complete';
    if (round.done.size === 3) {
      goHome();
      play('finish');
    } else {
      render('next');
      play('great');
    }
    return;
  }

  game.index++;
  game.correct = false;
  game.wrong = null;
  game.transcript = undefined;
  game.target = screen === 'guests' ? round.guests[game.index] : round[screen][game.index].target;
  if (screen === 'missing') game.phase = 'look';
  render('next');
  if (screen === 'shop') replay();
  if (screen === 'missing') play('look');
  if (screen === 'guests') play('choose');
}

function hearGuest(index) {
  game.speaker = index;
  game.heard.add(index);
  game.transcript = undefined;
  render();
  quest.querySelector(`[data-action="hear-guest"][data-index="${index}"]`)?.focus({ preventScroll: true });
  replay();
}

function giveCards() {
  if (game.heard.size !== guests.length) return;
  game.phase = 'give';
  game.target = round.guests[0];
  game.transcript = undefined;
  render('next');
  play('choose');
}

function chooseWord(id) {
  game.selected = id;
  quest.querySelectorAll('[data-action="word"]').forEach(card => {
    card.setAttribute('aria-pressed', String(card.dataset.card === id));
  });
  play(id + '/word');
}

document.addEventListener('click', event => {
  const control = event.target.closest('button[data-action]');
  if (!control) return;
  const { action, card, screen: activity, index } = control.dataset;
  switch (action) {
    case 'sound':
      soundOn = !soundOn;
      soundError = false;
      stopAudio();
      renderSound();
      if (screen === 'shop' || screen === 'guests') {
        game.transcript = undefined;
        render();
      }
      break;
    case 'home': goHome(); break;
    case 'start': showActivity('words', true); break;
    case 'open': showActivity(activity); break;
    case 'new':
      round = makeRound();
      goHome();
      play('welcome');
      break;
    case 'help': play('repeat'); break;
    case 'word': chooseWord(card); break;
    case 'hide': hidePicture(); break;
    case 'replay': replay(); break;
    case 'transcript': {
      game.transcript = !showTranscript();
      render();
      quest.querySelector('[data-action="transcript"]')?.focus({ preventScroll: true });
      break;
    }
    case 'hear-guest': hearGuest(Number(index)); break;
    case 'give': giveCards(); break;
    case 'answer': answer(card); break;
    case 'next': next(); break;
  }
});

document.title = `Christmas Picture Quest · Spotlight ${grade}`;
document.querySelector('#edition').textContent = `Spotlight ${grade}`;
round = makeRound();
renderSound();
render();
