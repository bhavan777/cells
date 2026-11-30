import { useEffect, useMemo, useState } from "react";
import { GameBoard } from "./components/GameBoard";
import { levels } from "./game/levels";
import type { Difficulty } from "./game/types";
import { useGameState } from "./hooks/useGameState";
import "./styles.css";

const NAME_KEY = "cells-player-name";

function App() {
  const [playerName, setPlayerName] = useState(() => localStorage.getItem(NAME_KEY) ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [levelIndex, setLevelIndex] = useState(0);
  const [started, setStarted] = useState(false);
  const level = useMemo(() => levels[difficulty][levelIndex], [difficulty, levelIndex]);
  const game = useGameState(level);

  useEffect(() => {
    localStorage.setItem(NAME_KEY, playerName);
  }, [playerName]);

  const begin = () => {
    if (playerName.trim()) {
      setLevelIndex(Math.floor(Math.random() * levels[difficulty].length));
      setStarted(true);
    }
  };

  if (!started) {
    return (
      <main className="page page--home">
        <section className="hero-card">
          <div className="brand-mark" aria-hidden="true"><span /><span /><span /></div>
          <p className="eyebrow">a quiet little puzzle</p>
          <h1>cells<span>.</span></h1>
          <p className="intro">Connect every cell in sequence. Find your way from green to indigo without lifting the line.</p>
          <label className="field-label" htmlFor="player-name">Your name</label>
          <input
            id="player-name"
            value={playerName}
            onChange={(event) => setPlayerName(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && begin()}
            placeholder="Enter your name"
            autoComplete="name"
            maxLength={24}
          />
          <p className="field-label">Choose a level</p>
          <div className="difficulty-list">
            {(["easy", "medium", "hard"] as Difficulty[]).map((option) => (
              <button className={`difficulty ${difficulty === option ? "difficulty--selected" : ""}`} key={option} onClick={() => setDifficulty(option)} type="button">
                <span>{option}</span><small>{levels[option][0].size} × {levels[option][0].size}</small>
              </button>
            ))}
          </div>
          <button className="primary-button" disabled={!playerName.trim()} onClick={begin} type="button">Begin puzzle <span>→</span></button>
        </section>
      </main>
    );
  }

  return (
    <main className="page page--game">
      <header className="game-header">
        <button className="wordmark" onClick={() => setStarted(false)} type="button">cells<span>.</span></button>
        <div className="player-pill"><span className="status-dot" /> {playerName}</div>
      </header>
      <section className="game-content">
        <div className="game-copy">
          <p className="eyebrow">{difficulty} / level 01</p>
          <h2>Find the<br /><em>whole path.</em></h2>
          <p>Start at <strong>1</strong> and reach <strong>{level.numberedCells[level.numberedCells.length - 1].number}</strong>. Cover every cell in between.</p>
          <div className="legend"><span className="legend-line" /> <span>one continuous line</span></div>
          <div className="game-picker">
            <span className="picker-label">games / validate</span>
            <div className="game-picker-list">
              {levels[difficulty].map((gameLevel, index) => (
                <button
                  className={`game-picker-button${gameLevel.id === level.id ? " game-picker-button--selected" : ""}`}
                  key={gameLevel.id}
                  onClick={() => setLevelIndex(index)}
                  type="button"
                >
                  {String(index + 1).padStart(2, "0")}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="board-area">
          <GameBoard level={level} path={game.path} linePoints={game.linePoints} visited={game.visited} isDrawing={game.isDrawing} solved={game.solved} onStart={game.start} onEnter={game.enter} onStop={game.stop} onBackHome={() => { game.reset(); setStarted(false); }} />
          <div className="board-actions">
            <button onClick={game.reset} type="button">Reset path</button>
          </div>
        </div>
      </section>
    </main>
  );
}

export default App;
