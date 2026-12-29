import { useEffect, useState } from "react";
import { Cell } from "./Cell";
import { MINESWEEPER_GAME_STATE as STATE } from "../../utils/const";

const makeBoard = (size) =>
  Array.from({ length: size }, (_, x) =>
    Array.from({ length: size }, (_, y) => ({
      x, y, isMine: false, isOpened: false, isFlagged: false, neighborMines: 0, exploded: false,
    })),
  );

const cloneBoard = (board) => board.map((row) => row.map((c) => ({ ...c })));

const neighboursOf = (board, x, y) => {
  const out = [];
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      if ((i || j) && board[x + i]?.[y + j]) out.push(board[x + i][y + j]);
    }
  return out;
};

// Mines go anywhere except the first clicked cell and its neighbours, so the first click opens an area.
const placeMines = (board, size, count, safeX, safeY) => {
  const candidates = [];
  for (let x = 0; x < size; x++)
    for (let y = 0; y < size; y++) {
      if (Math.abs(x - safeX) > 1 || Math.abs(y - safeY) > 1) candidates.push(board[x][y]);
    }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  candidates.slice(0, count).forEach((c) => (c.isMine = true));
  board.flat().forEach((c) => {
    c.neighborMines = neighboursOf(board, c.x, c.y).filter((n) => n.isMine).length;
  });
};

// Opens a cell; zero-count cells spread to their neighbours. Returns how many cells were opened.
const openFrom = (board, startX, startY) => {
  let opened = 0;
  const stack = [board[startX][startY]];
  while (stack.length) {
    const cell = stack.pop();
    if (cell.isOpened || cell.isFlagged || cell.isMine) continue;
    cell.isOpened = true;
    opened++;
    if (cell.neighborMines === 0) stack.push(...neighboursOf(board, cell.x, cell.y));
  }
  return opened;
};

const pad = (n) => String(Math.max(-99, Math.min(999, n))).padStart(3, "0");

const Board = ({ size, minesCount, onReset }) => {
  const [board, setBoard] = useState(() => makeBoard(size));
  const [status, setStatus] = useState(STATE.NOT_STARTED);
  const [openCount, setOpenCount] = useState(0);
  const [seconds, setSeconds] = useState(0);

  const finished = status === STATE.OVER || status === STATE.WON;
  const flagCount = board.flat().filter((c) => c.isFlagged).length;
  const target = size * size - minesCount;

  useEffect(() => {
    if (status !== STATE.IN_PROGRESS) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [status]);

  // Opens cells in a cloned board, then resolves win / loss.
  const applyOpen = (next, cell, alreadyOpen) => {
    if (cell.isMine) {
      next[cell.x][cell.y].exploded = true;
      next.flat().forEach((c) => c.isMine && !c.isFlagged && (c.isOpened = true));
      setBoard(next);
      setStatus(STATE.OVER);
      return;
    }
    const total = alreadyOpen + openFrom(next, cell.x, cell.y);
    setOpenCount(total);
    if (total === target) {
      next.flat().forEach((c) => c.isMine && (c.isFlagged = true));
      setStatus(STATE.WON);
    }
    setBoard(next);
  };

  const handleOpen = (cell) => {
    if (finished || cell.isFlagged || cell.isOpened) return;
    const next = cloneBoard(board);
    if (status === STATE.NOT_STARTED) {
      placeMines(next, size, minesCount, cell.x, cell.y);
      setStatus(STATE.IN_PROGRESS);
    }
    applyOpen(next, next[cell.x][cell.y], openCount);
  };

  const handleFlag = (cell) => {
    if (finished || cell.isOpened) return;
    const next = cloneBoard(board);
    next[cell.x][cell.y].isFlagged = !cell.isFlagged;
    setBoard(next);
  };

  // Clicking an opened number whose flags match its count opens all remaining neighbours.
  const handleChord = (cell) => {
    if (finished || !cell.neighborMines) return;
    const around = neighboursOf(board, cell.x, cell.y);
    if (around.filter((n) => n.isFlagged).length !== cell.neighborMines) return;
    const next = cloneBoard(board);
    let opened = openCount;
    for (const n of around) {
      if (n.isFlagged || n.isOpened) continue;
      const t = next[n.x][n.y];
      if (t.isMine) return applyOpen(next, t, opened);
      opened += openFrom(next, n.x, n.y);
    }
    applyOpen(next, next[cell.x][cell.y], opened);
  };

  const face = status === STATE.OVER ? "😵" : status === STATE.WON ? "😎" : "🙂";
  const banner =
    status === STATE.OVER ? "Boom. Game over" : status === STATE.WON ? `Cleared in ${seconds}s` : "\u00a0";

  return (
    <div className="ms-board-wrap">
      <div className="ms-bar">
        <span className="ms-lcd" title="Mines left">{pad(minesCount - flagCount)}</span>
        <button type="button" className="ms-face" onClick={onReset} aria-label="Restart">{face}</button>
        <span className="ms-lcd" title="Seconds">{pad(seconds)}</span>
      </div>
      <div className="ms-grid" style={{ "--n": size, "--cs": size > 20 ? "26px" : size > 12 ? "32px" : "42px" }}>
        {board.map((row) =>
          row.map((cell) => (
            <Cell
              key={`${cell.x}-${cell.y}`}
              cell={cell}
              gameOver={status === STATE.OVER}
              onOpen={() => handleOpen(cell)}
              onFlag={() => handleFlag(cell)}
              onChord={() => handleChord(cell)}
            />
          )),
        )}
      </div>
      <p className={`ms-banner ${status === STATE.WON ? "ms-banner-win" : ""} ${status === STATE.OVER ? "ms-banner-lose" : ""}`}>{banner}</p>
    </div>
  );
};

export default Board;
