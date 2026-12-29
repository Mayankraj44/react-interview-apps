import { useEffect, useState } from "react";
import "./index.css";

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const emptyBoard = () => Array(9).fill(0);
const mark = (v) => (v === 1 ? "X" : v === -1 ? "O" : "");

const getWinner = (cells) => {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (cells[a] !== 0 && cells[a] === cells[b] && cells[a] === cells[c]) {
      return { player: cells[a], line };
    }
  }
  return null;
};

// Full-depth minimax for the computer (O = -1). Quick enough for a 3x3 board and unbeatable.
const minimax = (cells, turn, depth) => {
  const winner = getWinner(cells);
  if (winner) return winner.player === -1 ? 10 - depth : depth - 10;
  if (cells.every(Boolean)) return 0;
  let best = turn === -1 ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (cells[i]) continue;
    cells[i] = turn;
    const score = minimax(cells, -turn, depth + 1);
    cells[i] = 0;
    best = turn === -1 ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
};

const bestMove = (cells) => {
  let move = -1;
  let best = -Infinity;
  for (let i = 0; i < 9; i++) {
    if (cells[i]) continue;
    cells[i] = -1;
    const score = minimax(cells, 1, 1);
    cells[i] = 0;
    if (score > best) {
      best = score;
      move = i;
    }
  }
  return move;
};

export default function TicTacToe() {
  const [board, setBoard] = useState(emptyBoard);
  const [player, setPlayer] = useState(1);
  const [result, setResult] = useState(null); // null | { type: "win", player, line } | { type: "draw" }
  const [vsCpu, setVsCpu] = useState(false);
  const [score, setScore] = useState({ x: 0, o: 0, draws: 0 });
  const [starter, setStarter] = useState(1);
  const [hover, setHover] = useState(null);

  const cpuTurn = vsCpu && player === -1 && !result;

  const play = (index) => {
    const next = [...board];
    next[index] = player;
    setBoard(next);

    const winner = getWinner(next);
    if (winner) {
      setResult({ type: "win", player: winner.player, line: winner.line });
      setScore((s) => (winner.player === 1 ? { ...s, x: s.x + 1 } : { ...s, o: s.o + 1 }));
    } else if (next.every(Boolean)) {
      setResult({ type: "draw" });
      setScore((s) => ({ ...s, draws: s.draws + 1 }));
    } else {
      setPlayer(-player);
    }
  };

  const handleClick = (index) => {
    if (result || board[index] !== 0 || cpuTurn) return;
    play(index);
  };

  // the computer replies after a short pause so the move is easy to follow
  useEffect(() => {
    if (!cpuTurn) return;
    const timer = setTimeout(() => play(bestMove([...board])), 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuTurn, board]);

  const newRound = () => {
    const nextStarter = -starter; // alternate who opens
    setStarter(nextStarter);
    setBoard(emptyBoard());
    setPlayer(nextStarter);
    setResult(null);
  };

  const resetAll = () => {
    setScore({ x: 0, o: 0, draws: 0 });
    setStarter(1);
    setBoard(emptyBoard());
    setPlayer(1);
    setResult(null);
  };

  const changeMode = (cpu) => {
    setVsCpu(cpu);
    resetAll();
  };

  const oName = vsCpu ? "CPU" : "O";
  const status = result
    ? result.type === "win"
      ? `${result.player === 1 ? "X" : oName} wins!`
      : "It's a draw"
    : cpuTurn
      ? "CPU is thinking…"
      : `${player === 1 ? "X" : oName} to move`;

  return (
    <div className="ttt-root">
      <h2 className="ttt-title">Tic Tac Toe</h2>

      <div className="ttt-modes" role="group" aria-label="Mode">
        <button type="button" className={`ttt-btn ${!vsCpu ? "ttt-btn-on" : ""}`} onClick={() => changeMode(false)}>2 Players</button>
        <button type="button" className={`ttt-btn ${vsCpu ? "ttt-btn-on" : ""}`} onClick={() => changeMode(true)}>vs CPU</button>
      </div>

      <div className="ttt-score">
        <div className={`ttt-score-box ${!result && player === 1 ? "ttt-turn" : ""}`}><span>X</span><b>{score.x}</b></div>
        <div className="ttt-score-box"><span>Draws</span><b>{score.draws}</b></div>
        <div className={`ttt-score-box ${!result && player === -1 ? "ttt-turn" : ""}`}><span>{oName}</span><b>{score.o}</b></div>
      </div>

      <p className={`ttt-status ${result ? "ttt-status-done" : ""}`} aria-live="polite">{status}</p>

      <div className="ttt-board" onMouseLeave={() => setHover(null)}>
        {board.map((val, index) => {
          const isWinning = result?.type === "win" && result.line.includes(index);
          const canPlay = !result && val === 0 && !cpuTurn;
          return (
            <button
              key={index}
              type="button"
              onClick={() => handleClick(index)}
              onMouseEnter={() => setHover(index)}
              disabled={!canPlay}
              aria-label={`Cell ${index + 1}${val ? `, ${mark(val)}` : ""}`}
              className={[
                "ttt-cell",
                val === 1 ? "ttt-x" : val === -1 ? "ttt-o" : "",
                isWinning ? "ttt-win" : "",
                canPlay ? "ttt-playable" : "",
              ].join(" ")}
            >
              {val ? mark(val) : canPlay && hover === index ? <span className="ttt-ghost">{mark(player)}</span> : ""}
            </button>
          );
        })}
      </div>

      <div className="ttt-actions">
        <button type="button" onClick={newRound} className="ttt-btn ttt-primary">{result ? "Next Round" : "Restart Round"}</button>
        <button type="button" onClick={resetAll} className="ttt-btn">Reset Score</button>
      </div>
    </div>
  );
}
