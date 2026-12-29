import { MINESWEEPER_DIFFICULTY_LEVELS } from "../../utils/const";

const DifficultyChooser = ({ current, onDifficultySelect }) => (
  <div className="ms-levels">
    {MINESWEEPER_DIFFICULTY_LEVELS.map((level) => (
      <button
        key={level.level}
        type="button"
        onClick={() => onDifficultySelect(level)}
        className={`ms-btn ${current === level.level ? "ms-btn-active" : ""}`}
      >
        {level.level}
        <span className="ms-btn-sub">{level.size}×{level.size} · {level.mines}</span>
      </button>
    ))}
  </div>
);

export default DifficultyChooser;
