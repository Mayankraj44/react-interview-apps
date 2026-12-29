import { useState } from "react";
import { CHESS_BOARD_LAYOUT, KNIGHT_POSSIBLE_MOVES } from "../utils/const";
import Cell from "./components/Cell";
import "./index.css";

const SIZE = CHESS_BOARD_LAYOUT.length;
const FILES = "abcdefgh";
const square = (row, col) => `${FILES[col]}${SIZE - row}`;

const getMoves = ([row, col]) =>
  KNIGHT_POSSIBLE_MOVES.map(([dr, dc]) => [row + dr, col + dc]).filter(
    ([r, c]) => r > -1 && r < SIZE && c > -1 && c < SIZE,
  );

export default function ChessBoard() {
  const [hovered, setHovered] = useState(null);
  const [pinned, setPinned] = useState(null);

  const current = pinned || hovered;
  const moves = current ? getMoves(current) : [];
  const isMove = (r, c) => moves.some(([mr, mc]) => mr === r && mc === c);

  const handleClick = (row, col) => {
    const same = pinned && pinned[0] === row && pinned[1] === col;
    setPinned(same ? null : [row, col]);
  };

  return (
    <div className="chess-page">
      <h2 className="chess-title">Knight Moves</h2>
      <p className="chess-status">
        {current
          ? `${moves.length} moves from ${square(...current)}${pinned ? " · pinned" : ""}`
          : "Hover a square. Click to pin the knight."}
      </p>

      <div className="chess-board-frame">
        <div className="chess-board" onMouseLeave={() => setHovered(null)}>
          {CHESS_BOARD_LAYOUT.map((line, row) =>
            line.map((_, col) => (
              <Cell
                key={`${row}${col}`}
                dark={(row + col) % 2 === 1}
                label={square(row, col)}
                rank={col === 0 ? SIZE - row : null}
                file={row === SIZE - 1 ? FILES[col] : null}
                active={!!current && current[0] === row && current[1] === col}
                canMoveTo={isMove(row, col)}
                onHover={() => setHovered([row, col])}
                onClick={() => handleClick(row, col)}
              />
            )),
          )}
        </div>
      </div>

      <button type="button" className="chess-btn" disabled={!pinned} onClick={() => setPinned(null)}>
        Unpin
      </button>
    </div>
  );
}
