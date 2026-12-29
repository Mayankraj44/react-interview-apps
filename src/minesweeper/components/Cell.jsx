const BOMB_ICON = "💣";
const FLAG_ICON = "🚩";

export const Cell = ({ cell, gameOver, onOpen, onFlag, onChord }) => {
  const { isOpened, isFlagged, isMine, neighborMines, exploded } = cell;
  const showBomb = isMine && (isOpened || (gameOver && !isFlagged));
  const wrongFlag = gameOver && isFlagged && !isMine;

  const handleClick = () => (isOpened ? onChord() : onOpen());
  const handleContext = (e) => {
    e.preventDefault();
    onFlag();
  };
  const handleKey = (e) => {
    if (e.key === "f" || e.key === "F") onFlag();
  };

  const classes = [
    "ms-cell",
    isOpened ? "ms-open" : "ms-closed",
    isOpened && !isMine && neighborMines ? `ms-n${neighborMines}` : "",
    exploded ? "ms-exploded" : "",
    wrongFlag ? "ms-wrong" : "",
  ].join(" ");

  return (
    <button
      type="button"
      className={classes}
      onClick={handleClick}
      onContextMenu={handleContext}
      onKeyDown={handleKey}
      aria-label={isOpened ? `${neighborMines} nearby mines` : isFlagged ? "flagged" : "hidden"}
    >
      {showBomb && BOMB_ICON}
      {!showBomb && isFlagged && !isOpened && FLAG_ICON}
      {wrongFlag && "✖"}
      {isOpened && !isMine && neighborMines > 0 && neighborMines}
    </button>
  );
};
