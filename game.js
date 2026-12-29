const SIZE = 5;
const LEVELS = {
  easy: {
    name: "EASY",
    description: "A short, gentle route. Rotate each commutator to carry the filament to its receiver.",
    route: [[2, 0], [1, 0], [1, 1], [1, 2], [2, 2], [2, 3], [3, 3], [3, 4], [2, 4]]
  },
  hard: {
    name: "HARD",
    description: "A longer, winding route with more commutators to align. Plan each turn carefully.",
    route: [[4, 0], [4, 1], [4, 2], [3, 2], [3, 1], [2, 1], [2, 2], [2, 3], [1, 3], [1, 2], [1, 1], [0, 1], [0, 2], [0, 3], [0, 4]]
  }
};
const DIRECTIONS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const routeCells = new Map();
let history = [];
let moves = 0;
let level2Unlocked = localStorage.getItem("filament.level2-unlocked") === "true";
let currentLevel = level2Unlocked && localStorage.getItem("filament.level") === "hard" ? "hard" : "easy";
let levelAdvanceTimeout = 0;
let timerStartedAt = 0;
let elapsedSeconds = 0;
let timerRunning = false;
let timerWasRunning = false;
let pauseStartedAt = 0;
let isPaused = false;
let circuitComplete = false;
let hintedCell = null;
let soundEnabled = localStorage.getItem("filament.sound") === "true";
let highContrast = localStorage.getItem("filament.contrast") === "true";
let audioContext = null;
const bestTimes = {
  easy: Number(localStorage.getItem("filament.best.easy")) || 0,
  hard: Number(localStorage.getItem("filament.best.hard")) || 0
};
const bestMoves = {
  easy: Number(localStorage.getItem("filament.moves.easy")) || 0,
  hard: Number(localStorage.getItem("filament.moves.hard")) || 0
};

function levelRoute() {
  return LEVELS[currentLevel].route;
}

function key(row, column) {
  return `${row},${column}`;
}

function directionBetween(from, to) {
  return DIRECTIONS.findIndex(([row, column]) => from[0] + row === to[0] && from[1] + column === to[1]);
}

function createRouteCells() {
  routeCells.clear();
  const route = levelRoute();
  route.forEach((point, index) => {
    const previous = route[index - 1];
    const next = route[index + 1];
    const ports = [];

    if (index === 0) ports.push(3);
    else ports.push(directionBetween(point, previous));
    if (index === route.length - 1) ports.push(1);
    else ports.push(directionBetween(point, next));

    routeCells.set(key(point[0], point[1]), {
      row: point[0],
      column: point[1],
      ports,
      rotation: (index * 2 + 1) % 4
    });
  });
}

function currentPorts(cell) {
  return cell.ports.map((port) => (port + cell.rotation) % 4);
}

function moveTileFocus(event, cell) {
  const offsets = { ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowDown: [1, 0], ArrowLeft: [0, -1] };
  const offset = offsets[event.key];
  if (!offset) return;

  const candidates = [...document.querySelectorAll(".tile:not(:disabled)")].map((button) => {
    const [row, column] = button.dataset.cell.split(",").map(Number);
    return { button, row, column };
  }).filter((candidate) => {
    const distance = (candidate.row - cell.row) * offset[0] + (candidate.column - cell.column) * offset[1];
    return distance > 0 && (offset[0] === 0 ? candidate.row === cell.row : candidate.column === cell.column);
  }).sort((first, second) => {
    const firstDistance = (first.row - cell.row) * offset[0] + (first.column - cell.column) * offset[1];
    const secondDistance = (second.row - cell.row) * offset[0] + (second.column - cell.column) * offset[1];
    return firstDistance - secondDistance;
  });

  if (candidates.length > 0) {
    event.preventDefault();
    candidates[0].button.focus();
  }
}

function renderBoard() {
  const board = document.querySelector("#board");
  board.replaceChildren();
  history = [];
  clearHint();
  const route = levelRoute();
  resetTimer();

  for (let row = 0; row < SIZE; row += 1) {
    for (let column = 0; column < SIZE; column += 1) {
      const cell = routeCells.get(key(row, column));
      const wrapper = document.createElement("div");
      wrapper.className = "cell";

      if (!cell) {
        const empty = document.createElement("div");
        empty.className = "empty-cell";
        empty.setAttribute("aria-hidden", "true");
        wrapper.append(empty);
      } else {
        const button = document.createElement("button");
        const isStart = row === route[0][0] && column === route[0][1];
        const isFinish = row === route[route.length - 1][0] && column === route[route.length - 1][1];
        button.className = `tile${isStart ? " start" : ""}${isFinish ? " finish" : ""}`;
        button.type = "button";
        button.dataset.cell = key(row, column);
        button.setAttribute("aria-label", `Commutator, row ${row + 1}, column ${column + 1}. Click to rotate clockwise or Shift-click to rotate counter-clockwise.`);
        button.innerHTML = '<span class="rotor"><i class="arm"></i><i class="core"></i></span>';
        button.querySelector(".rotor").style.transform = `rotate(${cell.rotation * 90}deg)`;
        button.addEventListener("click", (event) => rotate(cell, event.shiftKey ? -1 : 1));
        button.addEventListener("keydown", (event) => moveTileFocus(event, cell));
        wrapper.append(button);
      }

      board.append(wrapper);
    }
  }

  document.querySelector("#moves").textContent = "00";
  document.querySelector("#route-count").textContent = `00 / ${String(route.length).padStart(2, "0")}`;
  updateSignal();
}

function rotate(cell, direction = 1) {
  if (circuitComplete) return;
  if (soundEnabled && !audioContext) audioContext = new AudioContext();
  clearHint();
  if (moves === 0) {
    timerStartedAt = Date.now();
    timerRunning = true;
  }
  history.push({ cellKey: key(cell.row, cell.column), rotation: cell.rotation });
  cell.rotation = (cell.rotation + direction + 4) % 4;
  moves += 1;
  const button = document.querySelector(`[data-cell="${key(cell.row, cell.column)}"]`);
  button.querySelector(".rotor").style.transform = `rotate(${cell.rotation * 90}deg)`;
  document.querySelector("#moves").textContent = String(moves).padStart(2, "0");
  playTone(420, 0.07);
  updateSignal();
}

function updateSignal() {
  const route = levelRoute();
  const start = routeCells.get(key(route[0][0], route[0][1]));
  const powered = new Set();
  const queue = [];

  if (currentPorts(start).includes(3)) {
    powered.add(key(start.row, start.column));
    queue.push(start);
  }

  while (queue.length > 0) {
    const cell = queue.shift();
    const ports = currentPorts(cell);

    for (const direction of ports) {
      const [rowOffset, columnOffset] = DIRECTIONS[direction];
      const neighbor = routeCells.get(key(cell.row + rowOffset, cell.column + columnOffset));
      if (!neighbor || powered.has(key(neighbor.row, neighbor.column))) continue;
      if (currentPorts(neighbor).includes((direction + 2) % 4)) {
        powered.add(key(neighbor.row, neighbor.column));
        queue.push(neighbor);
      }
    }
  }

  for (const [cellKey] of routeCells) {
    const button = document.querySelector(`[data-cell="${cellKey}"]`);
    const cell = routeCells.get(cellKey);
    const isPowered = powered.has(cellKey);
    button?.classList.toggle("powered", isPowered);
    button?.setAttribute("aria-label", `Commutator, row ${cell.row + 1}, column ${cell.column + 1}. ${isPowered ? "Signal connected" : "Signal disconnected"}. Click to rotate clockwise or Shift-click to rotate counter-clockwise.`);
  }

  const finishPoint = route[route.length - 1];
  const finish = routeCells.get(key(finishPoint[0], finishPoint[1]));
  const complete = powered.has(key(finish.row, finish.column)) && currentPorts(finish).includes(1);
  if (complete && timerRunning) {
    elapsedSeconds = Math.floor((Date.now() - timerStartedAt) / 1000);
    timerRunning = false;
    updateTimer();
  }
  if (complete && !circuitComplete) {
    completeCurrentLevel(route.length);
  }
  circuitComplete = complete;
  for (const button of document.querySelectorAll(".tile")) button.disabled = complete || isPaused;
  document.querySelector("#hint").disabled = complete || isPaused;
  document.querySelector("#undo").disabled = history.length === 0 || complete || isPaused;
  document.querySelector("#route-count").textContent = `${String(powered.size).padStart(2, "0")} / ${String(route.length).padStart(2, "0")}`;
  const progress = document.querySelector("#route-progress");
  progress.setAttribute("aria-valuemax", String(route.length));
  progress.setAttribute("aria-valuenow", String(powered.size));
  progress.firstElementChild.style.width = `${(powered.size / route.length) * 100}%`;
  document.querySelector("#status-label").textContent = complete ? "CIRCUIT CLOSED" : "SIGNAL LOST";
  document.querySelector("#status-light").classList.toggle("is-powered", complete);
  document.querySelector("#win-banner").hidden = !complete;
  updatePauseUi();
  for (const [cellKey] of routeCells) {
    document.querySelector(`[data-cell="${cellKey}"]`)?.classList.toggle("hinted", cellKey === hintedCell);
  }
}

function selectLevel(level) {
  if (!Object.hasOwn(LEVELS, level) || level === currentLevel || (level === "hard" && !level2Unlocked)) return;
  window.clearTimeout(levelAdvanceTimeout);
  levelAdvanceTimeout = 0;
  document.querySelector("#advance-level").hidden = true;
  currentLevel = level;
  localStorage.setItem("filament.level", level);
  moves = 0;
  updateLevelControls();
  renderBestTime();
  renderBestMoves();
  createRouteCells();
  renderBoard();
}

function updateLevelControls() {
  document.querySelector("#level-label").textContent = `${currentLevel === "easy" ? "LEVEL 1" : "LEVEL 2"} / ${LEVELS[currentLevel].name}`;
  document.querySelector("#level-description").textContent = LEVELS[currentLevel].description;
  document.querySelectorAll(".difficulty-option").forEach((button) => {
    const selected = button.dataset.level === currentLevel;
    const locked = button.dataset.level === "hard" && !level2Unlocked;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
    button.disabled = locked;
    button.title = locked ? "Complete Level 1 to unlock Level 2." : "";
  });
}

function restartCircuit() {
  window.clearTimeout(levelAdvanceTimeout);
  levelAdvanceTimeout = 0;
  document.querySelector("#advance-level").hidden = true;
  localStorage.setItem("filament.level", currentLevel);
  moves = 0;
  circuitComplete = false;
  createRouteCells();
  renderBoard();
}

function completeCurrentLevel(routeLength) {
  recordBestTime();
  recordBestMoves();
  playTone(740, 0.2);
  const stars = ratingFor(routeLength, moves);
  const nextLevel = document.querySelector("#advance-level");

  if (currentLevel === "easy") {
    level2Unlocked = true;
    localStorage.setItem("filament.level2-unlocked", "true");
    localStorage.setItem("filament.level", "hard");
    document.querySelector("#win-title").textContent = "LEVEL 1 COMPLETE";
    document.querySelector("#win-details").textContent = `${stars} OF 3 STARS · ${moves} MOVES · LEVEL 2 STARTING`;
    nextLevel.hidden = false;
    window.clearTimeout(levelAdvanceTimeout);
    levelAdvanceTimeout = window.setTimeout(advanceToLevelTwo, 2200);
  } else {
    document.querySelector("#win-title").textContent = "CAMPAIGN COMPLETE";
    document.querySelector("#win-details").textContent = `${stars} OF 3 STARS · ${moves} MOVES`;
    nextLevel.hidden = true;
  }

  updateLevelControls();
}

function advanceToLevelTwo() {
  selectLevel("hard");
}

function undoLastMove() {
  if (history.length === 0 || circuitComplete) return;
  clearHint();
  const previous = history.pop();
  const cell = routeCells.get(previous.cellKey);
  cell.rotation = previous.rotation;
  moves -= 1;
  document.querySelector(`[data-cell="${previous.cellKey}"] .rotor`).style.transform = `rotate(${cell.rotation * 90}deg)`;
  document.querySelector("#moves").textContent = String(moves).padStart(2, "0");
  updateSignal();
}

function showHint() {
  const next = levelRoute().find(([row, column]) => routeCells.get(key(row, column)).rotation !== 0);
  if (!next) {
    document.querySelector("#hint-message").textContent = "Every commutator is aligned.";
    return;
  }
  hintedCell = key(next[0], next[1]);
  document.querySelector("#hint-message").textContent = `Try the commutator in row ${next[0] + 1}, column ${next[1] + 1}.`;
  updateSignal();
}

function clearHint() {
  hintedCell = null;
  document.querySelector("#hint-message").textContent = "Need a nudge? A hint highlights one commutator to align.";
}

function toggleSound() {
  if (!window.AudioContext) return;
  if (!audioContext) audioContext = new AudioContext();
  soundEnabled = !soundEnabled;
  const button = document.querySelector("#sound-toggle");
  button.setAttribute("aria-pressed", String(soundEnabled));
  button.textContent = soundEnabled ? "SOUND ON" : "SOUND OFF";
  localStorage.setItem("filament.sound", String(soundEnabled));
}

function toggleContrast() {
  highContrast = !highContrast;
  document.body.classList.toggle("high-contrast", highContrast);
  document.querySelector("#contrast-toggle").setAttribute("aria-pressed", String(highContrast));
  localStorage.setItem("filament.contrast", String(highContrast));
}

function playTone(frequency, duration) {
  if (!soundEnabled || !audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.035, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function resetTimer() {
  timerStartedAt = 0;
  elapsedSeconds = 0;
  timerRunning = false;
  timerWasRunning = false;
  pauseStartedAt = 0;
  isPaused = false;
  updateTimer();
  updatePauseUi();
}

function togglePause() {
  if (circuitComplete) return;
  if (isPaused) {
    if (timerWasRunning) {
      timerStartedAt += Date.now() - pauseStartedAt;
      timerRunning = true;
    }
    isPaused = false;
    timerWasRunning = false;
  } else {
    pauseStartedAt = Date.now();
    timerWasRunning = timerRunning;
    if (timerRunning) elapsedSeconds = Math.floor((pauseStartedAt - timerStartedAt) / 1000);
    timerRunning = false;
    isPaused = true;
  }
  updateTimer();
  updateSignal();
}

function updatePauseUi() {
  const button = document.querySelector("#pause-toggle");
  button.textContent = isPaused ? "RESUME" : "PAUSE";
  button.setAttribute("aria-pressed", String(isPaused));
  button.disabled = circuitComplete;
  document.querySelector("#pause-overlay").hidden = !isPaused;
}

function updateTimer() {
  const seconds = timerRunning ? Math.floor((Date.now() - timerStartedAt) / 1000) : elapsedSeconds;
  document.querySelector("#timer").textContent = formatDuration(seconds);
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function ratingFor(routeLength, moveCount) {
  const par = routeLength * 2 + 1;
  if (moveCount <= par) return 3;
  return moveCount <= par + 8 ? 2 : 1;
}

function recordBestTime() {
  if (bestTimes[currentLevel] === 0 || elapsedSeconds < bestTimes[currentLevel]) {
    bestTimes[currentLevel] = elapsedSeconds;
    localStorage.setItem(`filament.best.${currentLevel}`, String(elapsedSeconds));
    renderBestTime();
  }
}

function recordBestMoves() {
  if (bestMoves[currentLevel] === 0 || moves < bestMoves[currentLevel]) {
    bestMoves[currentLevel] = moves;
    localStorage.setItem(`filament.moves.${currentLevel}`, String(moves));
    renderBestMoves();
  }
}

function renderBestTime() {
  const best = bestTimes[currentLevel];
  document.querySelector("#best-time").textContent = best ? formatDuration(best) : "--:--";
}

function renderBestMoves() {
  const best = bestMoves[currentLevel];
  document.querySelector("#best-moves").textContent = best ? String(best).padStart(2, "0") : "--";
}

function clearCurrentRecords() {
  if (!window.confirm(`Clear saved records for ${LEVELS[currentLevel].name}?`)) return;
  bestTimes[currentLevel] = 0;
  bestMoves[currentLevel] = 0;
  localStorage.removeItem(`filament.best.${currentLevel}`);
  localStorage.removeItem(`filament.moves.${currentLevel}`);
  renderBestTime();
  renderBestMoves();
}

function handleGameShortcut(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || helpDialog.open) return;
  const actions = { h: showHint, p: togglePause, r: restartCircuit };
  const action = actions[event.key.toLowerCase()];
  if (!action) return;
  event.preventDefault();
  action();
}

document.querySelectorAll(".difficulty-option").forEach((button) => {
  button.addEventListener("click", () => selectLevel(button.dataset.level));
});
document.querySelector("#restart").addEventListener("click", restartCircuit);
document.querySelector("#undo").addEventListener("click", undoLastMove);
document.querySelector("#hint").addEventListener("click", showHint);
document.querySelector("#pause-toggle").addEventListener("click", togglePause);
document.addEventListener("keydown", handleGameShortcut);
const helpDialog = document.querySelector("#help-dialog");
document.querySelector("#help-button").addEventListener("click", () => helpDialog.showModal());
document.querySelector("#help-close").addEventListener("click", () => helpDialog.close());
document.querySelector("#clear-records").addEventListener("click", clearCurrentRecords);
helpDialog.addEventListener("click", (event) => {
  if (event.target === helpDialog) helpDialog.close();
});
const soundToggle = document.querySelector("#sound-toggle");
soundToggle.disabled = !window.AudioContext;
soundToggle.setAttribute("aria-pressed", String(soundEnabled));
soundToggle.textContent = soundEnabled ? "SOUND ON" : "SOUND OFF";
soundToggle.addEventListener("click", toggleSound);
const contrastToggle = document.querySelector("#contrast-toggle");
document.body.classList.toggle("high-contrast", highContrast);
contrastToggle.setAttribute("aria-pressed", String(highContrast));
contrastToggle.addEventListener("click", toggleContrast);
window.setInterval(updateTimer, 1000);

createRouteCells();
renderBoard();
updateLevelControls();
renderBestTime();
renderBestMoves();