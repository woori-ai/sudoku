(() => {
  const boardEl = document.querySelector('.board');
  const statusEl = document.getElementById('status');
  const newButton = document.getElementById('new-puzzle');
  const checkButton = document.getElementById('check-puzzle');
  const solveButton = document.getElementById('solve-puzzle');
  const noteButton = document.getElementById('toggle-note');
  const resetButton = document.getElementById('reset-puzzle');
  const celebrationEl = document.getElementById('celebration');
  const controlsBar = document.querySelector('.controls');
  const difficultyButtons = Array.from(document.querySelectorAll('.difficulty-btn'));
  const noteButtonLabel = noteButton ? noteButton.textContent.trim() : '';

  const difficultyLabels = {
    easy: '쉬움',
    medium: '보통',
    hard: '어려움',
  };

  const puzzles = [
    {
      id: 'easy-1',
      difficulty: 'easy',
      puzzle: '100456789006709123709020456210005890300800214097204065030642008000978501978530642',
      solution: '123456789456789123789123456214365897365897214897214365531642978642978531978531642',
    },
    {
      id: 'easy-2',
      difficulty: 'easy',
      puzzle: '504000012672090300108040560000061423426000701710920856061007204287000605300280070',
      solution: '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
    },
    {
      id: 'medium-1',
      difficulty: 'medium',
      puzzle: '534078002602195000098002060800761003406853701700020006060000280000419005000080079',
      solution: '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
    },
    {
      id: 'medium-2',
      difficulty: 'medium',
      puzzle: '978543200400900006026801509030600801000319002500070010200005690803006075010700400',
      solution: '978543261451982376326861549732654891168319742594278613247135698839426175615798424',
    },
    {
      id: 'hard-1',
      difficulty: 'hard',
      puzzle: '000260701680070090190004500820100040004602900050003028009300074040050036703018000',
      solution: '435269781682571493197834562826195347374682915951743628519326874248957136763418259',
    },
    {
      id: 'hard-2',
      difficulty: 'hard',
      puzzle: '300000000005009001006500004080020600700003005009080070800004700100900500000000003',
      solution: '394816257825749631716532984483125679762493815519687342857364721134978562268251493',
    },
  ];

  let current = null;
  let currentId = null;
  let currentDifficulty = 'easy';
  let cells = [];
  let noteMode = false;
  let celebrationTimer = null;
  let autoResetTimer = null;

  function init() {
    difficultyButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const level = button.dataset.difficulty || 'medium';
        if (currentDifficulty === level) {
          loadRandomPuzzle(true);
        } else {
          setDifficulty(level, { animate: true });
        }
      });
    });

    newButton.addEventListener('click', () => {
      loadRandomPuzzle(true);
    });

    checkButton.addEventListener('click', () => {
      const result = validateBoard(true);
      if (result.errors.size > 0) {
        setStatus('겹치는 숫자가 있어요. 중복된 칸을 확인해 보세요.', 'warn');
        return;
      }

      if (result.matchesSolution) {
        setStatus('정답입니다! 멋져요!', 'success');
        triggerCelebration();
        scheduleAutoReset();
      } else if (result.isComplete) {
        setStatus('모든 칸을 채웠지만 정답과 달라요. 다시 살펴볼까요?', 'warn');
      } else {
        setStatus('잘하고 있어요! 아직 빈 칸이 남아 있어요.', 'info');
      }
    });

    solveButton.addEventListener('click', () => {
      if (!current) return;
      const digits = [...current.solution];
      cells.forEach((cell, idx) => {
        if (cell.classList.contains('fixed')) return;
        const input = cell.querySelector('input');
        if (!input) return;
        input.value = digits[idx];
        clearNotes(cell);
        updateCellState(cell);
      });
      validateBoard(true);
      setStatus('해답을 채워 넣었어요.', 'info');
    });

    if (noteButton) {
      noteButton.addEventListener('click', () => {
        toggleNoteMode(!noteMode, { announce: true });
      });
    }

    if (resetButton) {
      resetButton.addEventListener('click', () => {
        resetCurrentPuzzle();
      });
    }

    window.addEventListener('keydown', handleGlobalShortcut, { passive: false });

    setDifficulty('easy', { animate: false, silent: true });
    toggleNoteMode(false);
  }

  function setDifficulty(level, options = {}) {
    const { animate = true, silent = false } = options;
    currentDifficulty = level;
    updateDifficultyButtons();
    if (silent) {
      loadRandomPuzzle(false);
    } else {
      loadRandomPuzzle(animate);
    }
  }

  function updateDifficultyButtons() {
    difficultyButtons.forEach((button) => {
      const level = button.dataset.difficulty || '';
      const isActive = level === currentDifficulty;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function toggleNoteMode(enabled, options = {}) {
    const { announce = false, focusButton = false } = options;
    noteMode = enabled;
    if (controlsBar) {
      controlsBar.classList.toggle('compact', noteMode);
    }
    if (noteButton) {
      noteButton.classList.toggle('active', noteMode);
      noteButton.setAttribute('aria-pressed', noteMode ? 'true' : 'false');
      const baseLabel = noteButtonLabel || '메모 모드';
      const hint = ' (Alt+M)';
      const labelText = noteMode ? `${baseLabel} ON` : baseLabel;
      noteButton.textContent = `${labelText}${hint}`;
      noteButton.title = `${baseLabel} 전환 (Alt+M)`;
      if (focusButton) {
        noteButton.focus();
      }
    }
    if (announce) {
      const message = noteMode
        ? '메모 모드를 켰어요. Alt+M으로 다시 끌 수 있어요.'
        : '메모 모드를 껐어요. Alt+M으로 다시 켤 수 있어요.';
      setStatus(message, 'info');
    }
  }

  function loadRandomPuzzle(animate) {
    if (autoResetTimer) {
      window.clearTimeout(autoResetTimer);
      autoResetTimer = null;
    }
    const pool = puzzles.filter((item) => item.difficulty === currentDifficulty);
    if (pool.length === 0) return;

    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) {
      let attempts = 0;
      while (next.id === currentId && attempts < 10) {
        next = pool[Math.floor(Math.random() * pool.length)];
        attempts += 1;
      }
    }

    current = next;
    currentId = next.id;
    buildBoard(current.puzzle);
    clearStatus();
    if (animate) {
      boardEl.classList.add('flash');
      window.setTimeout(() => boardEl.classList.remove('flash'), 320);
    }
    const label = difficultyLabels[currentDifficulty] || '새';
    setStatus(`${label} 난이도 새 문제예요. 빈 칸에 숫자를 입력하세요. 같은 숫자가 가로, 세로, 3×3 박스에 반복되면 안 돼요.`, 'info');
  }

  function resetCurrentPuzzle(options = {}) {
    const { announce = true } = options;
    if (!current) return;
    buildBoard(current.puzzle);
    if (celebrationEl) {
      celebrationEl.classList.remove('active');
    }
    if (celebrationTimer) {
      window.clearTimeout(celebrationTimer);
      celebrationTimer = null;
    }
    if (autoResetTimer) {
      window.clearTimeout(autoResetTimer);
      autoResetTimer = null;
    }
    if (announce) {
      clearStatus();
      setStatus('문제를 초기화했어요. 다시 도전해 보세요!', 'info');
    }
    validateBoard(true);
  }

  function triggerCelebration() {
    if (!celebrationEl) return;
    celebrationEl.classList.remove('active');
    void celebrationEl.offsetWidth;
    celebrationEl.classList.add('active');
    if (celebrationTimer) {
      window.clearTimeout(celebrationTimer);
    }
    celebrationTimer = window.setTimeout(() => {
      celebrationEl.classList.remove('active');
    }, 2100);
  }

  function scheduleAutoReset() {
    if (autoResetTimer) {
      window.clearTimeout(autoResetTimer);
    }
    autoResetTimer = window.setTimeout(() => {
      resetCurrentPuzzle({ announce: false });
      setStatus('정답입니다! 멋져요! 다시 한 번 도전해 보세요!', 'success');
      autoResetTimer = null;
    }, 2200);
  }

  function handleGlobalShortcut(event) {
    if (!event.altKey || event.repeat) return;
    const key = (event.key || '').toLowerCase();
    if (key === 'm') {
      event.preventDefault();
      toggleNoteMode(!noteMode, { announce: true, focusButton: true });
    }
  }

  function buildBoard(puzzleString) {
    boardEl.innerHTML = '';
    cells = [];
    [...puzzleString].forEach((char, idx) => {
      const row = Math.floor(idx / 9);
      const col = idx % 9;
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.index = String(idx);
      cell.dataset.notes = '';

      if (col === 2 || col === 5) {
        cell.classList.add('subgrid-right');
      }
      if (row === 2 || row === 5) {
        cell.classList.add('subgrid-bottom');
      }

      if (char !== '0') {
        cell.classList.add('fixed');
        cell.textContent = char;
        cell.dataset.value = char;
        cell.classList.add('has-value');
      } else {
        const input = document.createElement('input');
        input.type = 'text';
        input.setAttribute('inputmode', 'numeric');
        input.setAttribute('maxlength', '1');
        input.setAttribute('aria-label', `${row + 1}행 ${col + 1}열 입력`);
        input.addEventListener('input', handleInput);
        input.addEventListener('focus', handleFocus);
        input.addEventListener('blur', handleBlur);
        input.addEventListener('keydown', handleKeyNavigation);
        input.addEventListener('keydown', (event) => handleKeyInput(event, cell));
        cell.appendChild(input);
      }

      const notes = createNotesElement();
      cell.appendChild(notes);
      renderNotes(cell);
      updateCellState(cell);

      boardEl.appendChild(cell);
      cells.push(cell);
    });
  }

  function handleInput(event) {
    const input = event.target;
    const cell = input.closest('.cell');
    if (!cell) return;

    if (noteMode) {
      input.value = '';
      return;
    }

    const cleaned = input.value.replace(/[^1-9]/g, '').slice(0, 1);
    input.value = cleaned;
    if (cleaned.length === 1) {
      clearNotes(cell);
    }
    updateCellState(cell);
    validateBoard(true);
  }

  function handleFocus(event) {
    const cell = event.target.closest('.cell');
    if (!cell) return;
    cell.classList.add('focused');
    highlightRelated(Number(cell.dataset.index));
  }

  function handleBlur(event) {
    const cell = event.target.closest('.cell');
    if (!cell) return;
    cell.classList.remove('focused');
    window.requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || !boardEl.contains(active)) {
        clearHighlights();
        return;
      }
      const nextCell = active.closest('.cell');
      if (nextCell && nextCell.dataset.index) {
        highlightRelated(Number(nextCell.dataset.index));
      }
    });
  }

  function handleKeyNavigation(event) {
    const key = event.key;
    const idx = Number(event.target.closest('.cell').dataset.index);
    let nextIndex = null;

    if (key === 'ArrowUp') {
      nextIndex = idx - 9;
    } else if (key === 'ArrowDown') {
      nextIndex = idx + 9;
    } else if (key === 'ArrowLeft') {
      nextIndex = idx - 1;
    } else if (key === 'ArrowRight') {
      nextIndex = idx + 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      focusEditableCell(nextIndex, key);
    }
  }

  function handleKeyInput(event, cell) {
    if (!noteMode) return;
    const key = event.key;
    const input = cell.querySelector('input');

    if (/^[1-9]$/.test(key)) {
      event.preventDefault();
      toggleNote(cell, key);
      updateCellState(cell);
      validateBoard(true);
      return;
    }

    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      if (input) {
        input.value = '';
      }
      clearNotes(cell);
      updateCellState(cell);
      validateBoard(true);
    }
  }

  function focusEditableCell(startIndex, directionKey) {
    let idx = startIndex;
    while (idx >= 0 && idx < cells.length) {
      const cell = cells[idx];
      const input = cell.querySelector('input');
      if (input) {
        input.focus();
        input.select();
        return;
      }
      if (directionKey === 'ArrowUp') {
        idx -= 9;
      } else if (directionKey === 'ArrowDown') {
        idx += 9;
      } else if (directionKey === 'ArrowLeft') {
        idx -= 1;
      } else if (directionKey === 'ArrowRight') {
        idx += 1;
      } else {
        return;
      }
    }
  }

  function toggleNote(cell, digit) {
    if (cell.classList.contains('fixed')) return;
    const input = cell.querySelector('input');
    if (input && input.value) {
      input.value = '';
    }
    const existing = new Set((cell.dataset.notes || '').split('').filter(Boolean));
    if (existing.has(digit)) {
      existing.delete(digit);
    } else {
      existing.add(digit);
    }
    const sorted = Array.from(existing).sort().join('');
    cell.dataset.notes = sorted;
    renderNotes(cell);
  }

  function clearNotes(cell) {
    cell.dataset.notes = '';
    renderNotes(cell);
  }

  function renderNotes(cell) {
    const container = cell.querySelector('.notes');
    if (!container) return;
    const notes = cell.dataset.notes || '';
    const spans = Array.from(container.children);
    for (let i = 1; i <= 9; i += 1) {
      const span = spans[i - 1];
      if (!span) continue;
      span.textContent = notes.includes(String(i)) ? String(i) : '';
    }
  }

  function createNotesElement() {
    const notes = document.createElement('div');
    notes.className = 'notes';
    for (let i = 0; i < 9; i += 1) {
      const span = document.createElement('span');
      notes.appendChild(span);
    }
    return notes;
  }

  function updateCellState(cell) {
    if (cell.classList.contains('fixed')) {
      cell.classList.add('has-value');
      return;
    }
    const input = cell.querySelector('input');
    const hasValue = Boolean(input && input.value && input.value.trim().length === 1);
    cell.classList.toggle('has-value', hasValue);
  }

  function highlightRelated(index) {
    clearHighlights();
    const row = Math.floor(index / 9);
    const col = index % 9;
    cells.forEach((cell, idx) => {
      const r = Math.floor(idx / 9);
      const c = idx % 9;
      if (r === row || c === col || sameSubgrid(r, c, row, col)) {
        cell.classList.add('related');
      }
    });
  }

  function clearHighlights() {
    cells.forEach((cell) => cell.classList.remove('related'));
  }

  function sameSubgrid(r1, c1, r2, c2) {
    return Math.floor(r1 / 3) === Math.floor(r2 / 3) && Math.floor(c1 / 3) === Math.floor(c2 / 3);
  }

  function validateBoard(markErrors) {
    const values = cells.map((cell) => {
      if (cell.classList.contains('fixed')) {
        return cell.dataset.value;
      }
      const input = cell.querySelector('input');
      return input ? input.value.trim() || '' : '';
    });

    const errors = new Set();

    for (let row = 0; row < 9; row += 1) {
      collectConflicts(values, errors, Array.from({ length: 9 }, (_, i) => row * 9 + i));
    }

    for (let col = 0; col < 9; col += 1) {
      collectConflicts(values, errors, Array.from({ length: 9 }, (_, i) => i * 9 + col));
    }

    for (let boxRow = 0; boxRow < 3; boxRow += 1) {
      for (let boxCol = 0; boxCol < 3; boxCol += 1) {
        const indexes = [];
        for (let r = 0; r < 3; r += 1) {
          for (let c = 0; c < 3; c += 1) {
            const idx = (boxRow * 3 + r) * 9 + (boxCol * 3 + c);
            indexes.push(idx);
          }
        }
        collectConflicts(values, errors, indexes);
      }
    }

    if (markErrors) {
      applyErrorStyles(errors);
    }

    const isComplete = values.every((value) => value && value.length === 1);
    const matchesSolution = Boolean(current) && isComplete && values.join('') === current.solution;

    if (!markErrors && errors.size === 0) {
      applyErrorStyles(new Set());
    }

    return { errors, isComplete, matchesSolution };
  }

  function collectConflicts(values, errors, indexes) {
    const seen = new Map();
    indexes.forEach((idx) => {
      const value = values[idx];
      if (!value) return;
      if (seen.has(value)) {
        errors.add(idx);
        errors.add(seen.get(value));
      } else {
        seen.set(value, idx);
      }
    });
  }

  function applyErrorStyles(errors) {
    cells.forEach((cell, idx) => {
      if (cell.classList.contains('fixed')) {
        cell.classList.remove('error');
        return;
      }
      cell.classList.toggle('error', errors.has(idx));
    });
  }

  function setStatus(message, tone) {
    statusEl.textContent = message;
    statusEl.dataset.tone = tone || 'info';
  }

  function clearStatus() {
    statusEl.textContent = '';
    statusEl.dataset.tone = '';
  }

  init();
})();
