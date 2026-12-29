import { useState } from "react";
import "./index.css";
import DifficultyChooser from "./components/DifiicultyChooser";
import Board from "./components/Board";
import { MINESWEEPER_DIFFICULTY_LEVELS } from "../utils/const";

const Minesweeper = () => {
  const [level, setLevel] = useState(MINESWEEPER_DIFFICULTY_LEVELS[0]);
  const [round, setRound] = useState(0);

  return (
    <div className="ms-root">
      <h2 className="ms-title">Minesweeper</h2>
      <DifficultyChooser current={level.level} onDifficultySelect={setLevel} />
      <Board
        key={`${level.level}-${round}`}
        size={level.size}
        minesCount={level.mines}
        onReset={() => setRound((r) => r + 1)}
      />
      <p className="ms-hint">Left click opens · right click or F flags · click a number to open around it</p>
    </div>
  );
};

export default Minesweeper;
