import { useState } from "react";
import "./index.css";

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const emptyBoard = () => Array(9).fill(0);

const getWinner = (cells) => {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (cells[a] !== 0 && cells[a] === cells[b] && cells[a] === cells[c]) {
      return { player: cells[a], line };
    }
  }
  return null;
};

export default function TicTacToe() {
  const [board, setBoard] = useState(emptyBoard);
  const [player, setPlayer] = useState(1);
  const [result, setResult] = useState(null); // null | { type: "win", player, line } | { type: "draw" }

  const handleClick = (index) => {
    if (result || board[index] !== 0) return;

    const next = [...board];
    next[index] = player;
    setBoard(next);

    const winner = getWinner(next);
    if (winner) {
      setResult({ type: "win", player: winner.player, line: winner.line });
      return;
    }
    if (next.every((cell) => cell !== 0)) {
      setResult({ type: "draw" });
      return;
    }
    setPlayer(-player);
  };

  const reset = () => {
    setBoard(emptyBoard());
    setPlayer(1);
    setResult(null);
  };

  const status = result
    ? result.type === "win"
      ? `${result.player === 1 ? "Player X" : "Player O"} wins!`
      : "It's a draw!"
    : `${player === 1 ? "Player X" : "Player O"}'s turn`;

  return (
    <div className="ttt-root">
      <div className="ttt-header">
        <h1 className="ttt-title">Tic Tac Toe</h1>
        <p className={`ttt-status ${result ? "ttt-status-done" : ""}`}>{status}</p>
      </div>

      <div className="ttt-board">
        {board.map((val, index) => {
          const isWinning = result?.type === "win" && result.line.includes(index);
          const canPlay = !result && val === 0;
          return (
            <button
              key={index}
              type="button"
              onClick={() => handleClick(index)}
              disabled={!canPlay}
              aria-label={`Cell ${index + 1}${val === 1 ? ", X" : val === -1 ? ", O" : ""}`}
              className={[
                "ttt-cell",
                val === 1 ? "ttt-x" : val === -1 ? "ttt-o" : "",
                isWinning ? "ttt-win" : "",
                canPlay ? "ttt-playable" : "",
              ].join(" ")}
            >
              {val === 1 ? "X" : val === -1 ? "O" : ""}
            </button>
          );
        })}
      </div>

      <button type="button" onClick={reset} className="ttt-reset">
        New Game
      </button>
    </div>
  );
}
