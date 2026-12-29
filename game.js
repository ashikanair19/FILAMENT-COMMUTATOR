const SIZE = 5;
const ROUTE = [
  [2, 0], [1, 0], [1, 1], [1, 2], [2, 2],
  [2, 3], [3, 3], [3, 4], [2, 4]
];
const DIRECTIONS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const routeCells = new Map();
let moves = 0;

function key(row, column) {
  return `${row},${column}`;
}

function directionBetween(from, to) {
  return DIRECTIONS.findIndex(([row, column]) => from[0] + row === to[0] && from[1] + column === to[1]);
}

function createRouteCells() {
  ROUTE.forEach((point, index) => {
    const previous = ROUTE[index - 1];
    const next = ROUTE[index + 1];
    const ports = [];

    if (index === 0) ports.push(3);
    else ports.push(directionBetween(point, previous));
    if (index === ROUTE.length - 1) ports.push(1);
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

function renderBoard() {
  const board = document.querySelector("#board");
  board.replaceChildren();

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
        const isStart = row === ROUTE[0][0] && column === ROUTE[0][1];
        const isFinish = row === ROUTE[ROUTE.length - 1][0] && column === ROUTE[ROUTE.length - 1][1];
        button.className = `tile${isStart ? " start" : ""}${isFinish ? " finish" : ""}`;
        button.type = "button";
        button.dataset.cell = key(row, column);
        button.setAttribute("aria-label", `Commutator, row ${row + 1}, column ${column + 1}. Rotate clockwise.`);
        button.innerHTML = '<span class="rotor"><i class="arm"></i><i class="core"></i></span>';
        button.querySelector(".rotor").style.transform = `rotate(${cell.rotation * 90}deg)`;
        button.addEventListener("click", () => rotate(cell));
        wrapper.append(button);
      }

      board.append(wrapper);
    }
  }

  updateSignal();
}

function rotate(cell) {
  cell.rotation = (cell.rotation + 1) % 4;
  moves += 1;
  const button = document.querySelector(`[data-cell="${key(cell.row, cell.column)}"]`);
  button.querySelector(".rotor").style.transform = `rotate(${cell.rotation * 90}deg)`;
  document.querySelector("#moves").textContent = String(moves).padStart(2, "0");
  updateSignal();
}

function updateSignal() {
  const start = routeCells.get(key(ROUTE[0][0], ROUTE[0][1]));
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
    document.querySelector(`[data-cell="${cellKey}"]`)?.classList.toggle("powered", powered.has(cellKey));
  }

  const finish = routeCells.get(key(ROUTE[ROUTE.length - 1][0], ROUTE[ROUTE.length - 1][1]));
  const complete = powered.has(key(finish.row, finish.column)) && currentPorts(finish).includes(1);
  document.querySelector("#route-count").textContent = `${String(powered.size).padStart(2, "0")} / ${String(ROUTE.length).padStart(2, "0")}`;
  document.querySelector("#status-label").textContent = complete ? "CIRCUIT CLOSED" : "SIGNAL LOST";
  document.querySelector("#status-light").classList.toggle("is-powered", complete);
}

createRouteCells();
renderBoard();