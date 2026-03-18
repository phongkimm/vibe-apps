// ============================================================
// Fun Sum Game — game.js
// ============================================================

(() => {
  'use strict';

  // ---- DOM refs ----
  const menuScreen   = document.getElementById('menu-screen');
  const gameScreen   = document.getElementById('game-screen');
  const resultScreen = document.getElementById('result-screen');

  const startBtn    = document.getElementById('start-btn');
  const backBtn     = document.getElementById('back-btn');
  const playAgainBtn = document.getElementById('play-again-btn');
  const menuBtn     = document.getElementById('menu-btn');

  const scoreValue   = document.getElementById('score-value');
  const questionNum  = document.getElementById('question-num');
  const streakValue  = document.getElementById('streak-value');
  const progressBar  = document.getElementById('progress-bar');
  const visualArea   = document.getElementById('visual-area');
  const questionText = document.getElementById('question-text');
  const answerArea   = document.getElementById('answer-area');

  // Track the ? element so we can replace it with result blocks
  let questionMarkEl = null;
  let questionMarkColor = null;
  // Track the element that replaced ? so we can add mark to it
  let resultBlockEl = null;

  const resultEmoji   = document.getElementById('result-emoji');
  const resultTitle   = document.getElementById('result-title');
  const resultMessage = document.getElementById('result-message');
  const resultScore   = document.getElementById('result-score');
  const resultStars   = document.getElementById('result-stars');

  // ---- Animated background shapes ----
  (function initBgShapes() {
    const container = document.getElementById('bg-shapes');
    if (!container) return;
    const colors = ['#6c63ff','#e84393','#3498db','#2ecc71','#f1c40f','#ff9f43','#a29bfe'];
    for (let i = 0; i < 15; i++) {
      const shape = document.createElement('div');
      shape.className = 'bg-shape';
      const size = 30 + Math.random() * 80;
      shape.style.width = size + 'px';
      shape.style.height = size + 'px';
      shape.style.left = Math.random() * 100 + 'vw';
      shape.style.background = colors[Math.floor(Math.random() * colors.length)];
      shape.style.animationDuration = (12 + Math.random() * 20) + 's';
      shape.style.animationDelay = (Math.random() * 15) + 's';
      container.appendChild(shape);
    }
  })();

  // ---- Game state ----
  const TOTAL_QUESTIONS = 10;
  let selectedMode  = 1;
  let selectedLevel = 1;
  let currentQuestion = 0;
  let score = 0;
  let streak = 0;
  let maxStreak = 0;
  let answered = false;

  // ---- Audio (Web Audio API — no external files) ----
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  let audioCtx;

  function ensureAudio() {
    if (!audioCtx) audioCtx = new AudioCtx();
  }

  function playTone(freq, duration, type, vol) {
    ensureAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.value = vol || 0.18;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.stop(audioCtx.currentTime + duration);
  }

  function playCorrectSound() {
    playTone(523.25, 0.12, 'sine', 0.22);
    setTimeout(() => playTone(659.25, 0.12, 'sine', 0.22), 100);
    setTimeout(() => playTone(783.99, 0.25, 'sine', 0.22), 200);
  }

  function playWrongSound() {
    playTone(200, 0.3, 'sawtooth', 0.12);
    setTimeout(() => playTone(160, 0.4, 'sawtooth', 0.12), 150);
  }

  function playClickSound() {
    playTone(440, 0.06, 'sine', 0.1);
  }

  function playFinishSound() {
    [523, 587, 659, 698, 783].forEach((f, i) => {
      setTimeout(() => playTone(f, 0.2, 'sine', 0.18), i * 120);
    });
  }

  // ---- Helpers ----
  function rand(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = rand(0, i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function levelMax() {
    return [0, 5, 10, 15][selectedLevel];
  }

  // ---- Block colors for square blocks ----
  const BLOCK_COLORS = [
    '#e74c3c', '#e67e22', '#f1c40f', '#2ecc71',
    '#3498db', '#9b59b6', '#1abc9c', '#e84393'
  ];

  function getBlockColor() {
    return BLOCK_COLORS[rand(0, BLOCK_COLORS.length - 1)];
  }

  // ---- Screen management ----
  function showScreen(screen) {
    [menuScreen, gameScreen, resultScreen].forEach(s => s.classList.remove('active'));
    screen.classList.add('active');
  }

  // ---- Menu selection ----
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedMode = parseInt(btn.dataset.mode);
      playClickSound();
    });
  });

  document.querySelectorAll('.level-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.level-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      selectedLevel = parseInt(btn.dataset.level);
      playClickSound();
    });
  });

  // ---- Start game ----
  startBtn.addEventListener('click', () => {
    playClickSound();
    currentQuestion = 0;
    score = 0;
    streak = 0;
    maxStreak = 0;
    showScreen(gameScreen);
    nextQuestion();
  });

  backBtn.addEventListener('click', () => {
    playClickSound();
    showScreen(menuScreen);
  });

  playAgainBtn.addEventListener('click', () => {
    playClickSound();
    currentQuestion = 0;
    score = 0;
    streak = 0;
    maxStreak = 0;
    showScreen(gameScreen);
    nextQuestion();
  });

  menuBtn.addEventListener('click', () => {
    playClickSound();
    showScreen(menuScreen);
  });

  // ---- Render blocks for a number as stacked colored squares with face ----
  // Layout: up to 3 columns, blocks stack bottom-up
  // Face spans top 1-4 blocks proportional to total rows
  function renderBlocks(num, color) {
    const group = document.createElement('div');
    group.className = 'block-group';

    // Decide columns: 1 col for 1-5, 2 cols for 6-10, 3 cols for 11+
    let cols;
    if (num <= 5) cols = 1;
    else if (num <= 10) cols = 2;
    else cols = 3;

    // Build rows from bottom up
    let placed = 0;
    let blockIndex = 0;
    while (placed < num) {
      const rowCount = Math.min(cols, num - placed);
      const row = document.createElement('div');
      row.className = 'block-row';
      for (let c = 0; c < rowCount; c++) {
        const block = document.createElement('div');
        block.className = 'block';
        block.style.background = color;
        block.style.animationDelay = `${blockIndex * 0.06}s`;
        row.appendChild(block);
        blockIndex++;
      }
      group.appendChild(row);
      placed += rowCount;
    }

    // Number label below
    const label = document.createElement('div');
    label.className = 'block-count';
    label.textContent = num;
    group.appendChild(label);

    return group;
  }

  // ---- Generate unique answer choices ----
  function generateChoices(correctAnswer, count) {
    const max = levelMax();
    const choices = new Set([correctAnswer]);
    let attempts = 0;
    while (choices.size < count && attempts < 100) {
      let wrong;
      if (Math.random() < 0.6) {
        wrong = correctAnswer + rand(-3, 3);
      } else {
        wrong = rand(0, max + 5);
      }
      if (wrong >= 0 && wrong !== correctAnswer) {
        choices.add(wrong);
      }
      attempts++;
    }
    let fill = 0;
    while (choices.size < count) {
      if (!choices.has(fill) && fill !== correctAnswer) choices.add(fill);
      fill++;
    }
    return shuffle([...choices]);
  }

  // ---- Question generators per mode ----

  // Mode 1: A + B = ?
  function generateMode1() {
    const max = levelMax();
    const a = rand(1, max);
    const b = rand(1, max);
    const answer = a + b;
    const color1 = getBlockColor();
    let color2 = getBlockColor();
    while (color2 === color1) color2 = getBlockColor();

    visualArea.innerHTML = '';
    visualArea.appendChild(renderBlocks(a, color1));

    const op = document.createElement('div');
    op.className = 'visual-operator';
    op.textContent = '+';
    visualArea.appendChild(op);

    visualArea.appendChild(renderBlocks(b, color2));

    const eq = document.createElement('div');
    eq.className = 'visual-equals';
    eq.textContent = '=';
    visualArea.appendChild(eq);

    const qMark = document.createElement('div');
    qMark.className = 'visual-question-mark';
    qMark.textContent = '?';
    visualArea.appendChild(qMark);

    // Store ref so we can replace ? with result blocks
    questionMarkEl = qMark;
    questionMarkColor = color1;

    questionText.textContent = `What is ${a} + ${b}?`;
    renderAnswerButtons(answer);
  }

  // Mode 2: A + ? = Total
  function generateMode2() {
    const max = levelMax();
    const a = rand(1, max);
    const b = rand(1, max);
    const total = a + b;
    const answer = b;
    const color = getBlockColor();

    visualArea.innerHTML = '';
    visualArea.appendChild(renderBlocks(a, color));

    const op = document.createElement('div');
    op.className = 'visual-operator';
    op.textContent = '+';
    visualArea.appendChild(op);

    const qMark = document.createElement('div');
    qMark.className = 'visual-question-mark';
    qMark.textContent = '?';
    visualArea.appendChild(qMark);

    const eq = document.createElement('div');
    eq.className = 'visual-equals';
    eq.textContent = '=';
    visualArea.appendChild(eq);

    const res = document.createElement('div');
    res.className = 'visual-result';
    res.textContent = total;
    visualArea.appendChild(res);

    // Store ref so we can replace ? with result blocks
    questionMarkEl = qMark;
    questionMarkColor = color;

    questionText.textContent = `${a} + ? = ${total}`;
    renderAnswerButtons(answer);
  }

  // Mode 3: Count & Add — show two groups, kid must count and pick the total
  function generateMode3() {
    const max = levelMax();
    const a = rand(1, Math.min(max, 8));
    const b = rand(1, Math.min(max, 8));
    const answer = a + b;
    const color1 = getBlockColor();
    let color2 = getBlockColor();
    while (color2 === color1) color2 = getBlockColor();

    visualArea.innerHTML = '';

    const label = document.createElement('div');
    label.style.cssText = 'width:100%;text-align:center;font-size:1.5rem;font-weight:700;color:rgba(255,255,255,0.8);margin-bottom:8px;text-shadow:0 2px 6px rgba(0,0,0,0.3);';
    label.textContent = 'Count all the blocks!';
    visualArea.appendChild(label);

    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:flex-end;justify-content:center;gap:20px;flex-wrap:wrap;';
    row.appendChild(renderBlocks(a, color1));

    const op = document.createElement('div');
    op.className = 'visual-operator';
    op.textContent = '+';
    row.appendChild(op);

    row.appendChild(renderBlocks(b, color2));
    visualArea.appendChild(row);

    questionText.textContent = 'How many blocks are there in total?';
    renderAnswerButtons(answer);
  }

  // Mode 4: Which group has more? (comparison)
  function generateMode4() {
    const max = levelMax();
    let a, b;
    do {
      a = rand(1, max);
      b = rand(1, max);
    } while (a === b);

    const color1 = getBlockColor();
    let color2 = getBlockColor();
    while (color2 === color1) color2 = getBlockColor();
    const leftIsMore = a > b;

    visualArea.innerHTML = '';
    questionText.textContent = 'Which group has MORE blocks?';
    answerArea.innerHTML = '';

    const container = document.createElement('div');
    container.className = 'compare-groups';

    function makeGroup(num, color, side) {
      const g = document.createElement('div');
      g.className = 'compare-group';
      g.appendChild(renderBlocks(num, color));
      g.addEventListener('click', () => handleCompareAnswer(g, side, leftIsMore ? 'left' : 'right'));
      return g;
    }

    container.appendChild(makeGroup(a, color1, 'left'));

    const vs = document.createElement('div');
    vs.className = 'compare-vs';
    vs.textContent = 'VS';
    container.appendChild(vs);

    container.appendChild(makeGroup(b, color2, 'right'));

    answerArea.appendChild(container);
  }

  function handleCompareAnswer(groupEl, pickedSide, correctSide) {
    if (answered) return;

    const isCorrect = pickedSide === correctSide;
    groupEl.classList.add(isCorrect ? 'correct' : 'wrong');

    if (isCorrect) {
      answered = true;
      score++;
      streak++;
      if (streak > maxStreak) maxStreak = streak;
      playCorrectSound();
      // Show tick on the chosen group
      showMarkOnElement(groupEl, true);
      updateHeader();
      setTimeout(advanceQuestion, 1200);
    } else {
      playWrongSound();
      streak = 0;
      // Show X on the chosen group, then revert
      showMarkOnElement(groupEl, false);
      setTimeout(() => {
        groupEl.classList.remove('wrong');
        const mark = groupEl.querySelector('.result-mark');
        if (mark) mark.remove();
      }, 900);
    }
  }

  // ---- Render answer buttons (for modes 1-3) ----
  function renderAnswerButtons(correctAnswer) {
    answerArea.innerHTML = '';
    const numChoices = selectedLevel === 1 ? 3 : 4;
    const choices = generateChoices(correctAnswer, numChoices);

    choices.forEach(choice => {
      const btn = document.createElement('button');
      btn.className = 'answer-btn';
      btn.textContent = choice;
      btn.addEventListener('click', () => handleAnswer(btn, choice, correctAnswer));
      answerArea.appendChild(btn);
    });
  }

  // ---- Handle answer (modes 1-3) ----
  function handleAnswer(btn, picked, correct) {
    if (answered) return;

    const isCorrect = picked === correct;
    btn.classList.add(isCorrect ? 'correct' : 'wrong');

    // Replace ? with blocks showing the chosen answer
    if (questionMarkEl && questionMarkEl.parentNode) {
      const resultBlocks = renderBlocks(picked, questionMarkColor || '#6c63ff');
      resultBlocks.classList.add('result-block-wrapper');
      questionMarkEl.parentNode.replaceChild(resultBlocks, questionMarkEl);
      questionMarkEl = null;
      resultBlockEl = resultBlocks;
    }

    if (isCorrect) {
      answered = true;
      score++;
      streak++;
      if (streak > maxStreak) maxStreak = streak;
      playCorrectSound();
      // Show tick on result block
      showResultMark(true);
      updateHeader();
      setTimeout(advanceQuestion, 1200);
    } else {
      // Wrong: show X on result block, then let them retry
      playWrongSound();
      streak = 0;
      showResultMark(false);
      // After short delay, revert: restore ? and clear wrong btn state
      setTimeout(() => {
        btn.classList.remove('wrong');
        // Remove result blocks, put back ?
        if (resultBlockEl && resultBlockEl.parentNode) {
          const qMark = document.createElement('div');
          qMark.className = 'visual-question-mark';
          qMark.textContent = '?';
          resultBlockEl.parentNode.replaceChild(qMark, resultBlockEl);
          questionMarkEl = qMark;
          resultBlockEl = null;
        }
      }, 900);
    }
  }

  // ---- Show ✓ or ✗ mark on the result block area ----
  function showResultMark(isCorrect) {
    if (!resultBlockEl) return;
    showMarkOnElement(resultBlockEl, isCorrect);
  }

  function showMarkOnElement(el, isCorrect) {
    // Remove any existing mark
    const existing = el.querySelector('.result-mark');
    if (existing) existing.remove();

    const mark = document.createElement('div');
    mark.className = 'result-mark ' + (isCorrect ? 'correct' : 'wrong');
    mark.textContent = isCorrect ? '\u2713' : '\u2717';
    el.appendChild(mark);
  }

  // ---- Advance question ----
  function advanceQuestion() {
    resultBlockEl = null;
    currentQuestion++;
    if (currentQuestion >= TOTAL_QUESTIONS) {
      showResults();
    } else {
      nextQuestion();
    }
  }

  // ---- Next question ----
  function nextQuestion() {
    answered = false;
    questionMarkEl = null;
    questionMarkColor = null;
    resultBlockEl = null;
    updateHeader();

    switch (selectedMode) {
      case 1: generateMode1(); break;
      case 2: generateMode2(); break;
      case 3: generateMode3(); break;
      case 4: generateMode4(); break;
      default: generateMode1();
    }
  }

  // ---- Update header ----
  function updateHeader() {
    scoreValue.textContent = score;
    questionNum.textContent = `${Math.min(currentQuestion + 1, TOTAL_QUESTIONS)} / ${TOTAL_QUESTIONS}`;
    streakValue.textContent = streak;
    progressBar.style.width = `${((currentQuestion) / TOTAL_QUESTIONS) * 100}%`;
  }

  // ---- Show results ----
  function showResults() {
    playFinishSound();
    showScreen(resultScreen);

    const pct = score / TOTAL_QUESTIONS;
    let stars, emoji, title, message;

    if (pct >= 0.9) {
      stars = '\u2B50\u2B50\u2B50';
      emoji = '\uD83C\uDFC6';
      title = 'Superstar!';
      message = 'You are a math genius! Amazing work!';
    } else if (pct >= 0.7) {
      stars = '\u2B50\u2B50';
      emoji = '\uD83C\uDF89';
      title = 'Great Job!';
      message = 'You did really well! Keep practicing!';
    } else if (pct >= 0.5) {
      stars = '\u2B50';
      emoji = '\uD83D\uDE0A';
      title = 'Good Try!';
      message = 'You\'re getting better! Try again!';
    } else {
      stars = '';
      emoji = '\uD83D\uDCAA';
      title = 'Keep Trying!';
      message = 'Practice makes perfect! You can do it!';
    }

    resultEmoji.textContent = emoji;
    resultTitle.textContent = title;
    resultMessage.textContent = message;
    resultScore.textContent = `${score} / ${TOTAL_QUESTIONS}`;
    resultStars.textContent = stars;

    if (pct >= 0.7) spawnConfetti();
  }

  // ---- Confetti ----
  function spawnConfetti() {
    const colors = ['#ff6b6b','#ffa502','#ffe66d','#55efc4','#74b9ff','#a29bfe','#fd79a8','#6c5ce7'];
    for (let i = 0; i < 60; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = `${rand(0, 100)}vw`;
      piece.style.background = colors[rand(0, colors.length - 1)];
      piece.style.animationDuration = `${rand(15, 30) / 10}s`;
      piece.style.animationDelay = `${rand(0, 15) / 10}s`;
      piece.style.width = `${rand(10, 16)}px`;
      piece.style.height = `${rand(10, 16)}px`;
      piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '3px';
      document.body.appendChild(piece);
      setTimeout(() => piece.remove(), 4500);
    }
  }

})();
