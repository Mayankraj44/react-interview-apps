import KNIGHT from "../../assets/chessboard/knight.svg";

export default function Cell({ dark, active, canMoveTo, label, rank, file, onHover, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      onMouseEnter={onHover}
      onFocus={onHover}
      onClick={onClick}
      className={`chess-cell ${dark ? "chess-cell-dark" : "chess-cell-light"} ${active ? "chess-active-cell" : ""} ${canMoveTo ? "chess-can-active-cell" : ""}`}
    >
      {rank && <span className="coord coord-rank">{rank}</span>}
      {file && <span className="coord coord-file">{file}</span>}
      {active && <img src={KNIGHT} alt="" className="knight" />}
    </button>
  );
}
