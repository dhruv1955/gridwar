import React, { useState } from 'react';

const COLOR_PALETTE = [
  '#e8ff3c', // Yellow
  '#ff3c6e', // Pink
  '#3c6eff', // Blue
  '#3cff6e', // Green
  '#ff6e3c', // Orange
  '#6e3cff', // Purple
  '#3cffff', // Cyan
  '#ff3cff', // Magenta
  '#ffff3c', // Light Yellow
  '#3cffff', // Light Cyan
  '#ff6e6e', // Light Red
  '#6eff6e', // Light Green
];

export default function JoinModal({ onJoin }) {
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState(COLOR_PALETTE[0]);
  const [gridSizeInput, setGridSizeInput] = useState('40');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (name.trim()) {
      const parsedGridSize = Number.parseInt(gridSizeInput, 10);
      const gridSize = Number.isInteger(parsedGridSize)
        ? Math.min(100, Math.max(20, parsedGridSize))
        : 40;
      onJoin({
        name: name.trim().slice(0, 16),
        color: selectedColor,
        gridSize
      });
    }
  };

  const handleNameChange = (e) => {
    setName(e.target.value.slice(0, 16));
  };

  return (
    <div className="join-overlay">
      <div className="join-card">
        <h2>Enter the board</h2>
        <p>Pick a color and claim your territory in real time.</p>

        <form onSubmit={handleSubmit}>
          <div className="palette">
            <span>Color</span>
            <div className="palette-grid">
              {COLOR_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={selectedColor === color ? 'active' : ''}
                  style={{ background: color }}
                />
              ))}
            </div>
          </div>

          <div className="name-input">
            <span>Name</span>
            <input
              type="text"
              value={name}
              onChange={handleNameChange}
              placeholder="Max 16 characters"
              maxLength={16}
              autoFocus
            />
          </div>

          <div className="name-input">
            <span>Grid Size (20-100)</span>
            <input
              type="number"
              value={gridSizeInput}
              onChange={(e) => setGridSizeInput(e.target.value)}
              min={20}
              max={100}
              step={1}
              placeholder="40"
            />
          </div>

          <button type="submit" disabled={!name.trim()} className="enter-btn">Join Game</button>
        </form>
      </div>
      <style>{`
        .join-overlay {
          position: fixed;
          inset: 0;
          z-index: 40;
          background: rgba(8, 13, 24, 0.66);
          backdrop-filter: blur(8px);
          display: grid;
          place-items: center;
        }
        .join-card {
          width: min(460px, 92vw);
          background: var(--panel-strong);
          border: 1px solid var(--line);
          border-radius: 20px;
          padding: 26px;
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
        }
        .join-card h2 {
          margin: 0 0 6px;
          font-size: 28px;
        }
        .join-card p {
          margin: 0 0 18px;
          color: var(--text-dim);
          font-size: 14px;
        }
        .palette span, .name-input span {
          display: block;
          margin-bottom: 8px;
          font-size: 12px;
          text-transform: uppercase;
          color: var(--text-dim);
        }
        .palette-grid {
          display: grid;
          grid-template-columns: repeat(6, 1fr);
          gap: 8px;
          margin-bottom: 18px;
        }
        .palette-grid button {
          width: 100%;
          aspect-ratio: 1;
          border-radius: 10px;
          border: 2px solid transparent;
          cursor: pointer;
        }
        .palette-grid button.active {
          border-color: white;
          transform: scale(1.06);
        }
        .name-input input {
          width: 100%;
          border-radius: 12px;
          border: 1px solid var(--line);
          background: var(--chip);
          color: var(--text);
          padding: 12px;
          margin-bottom: 16px;
          outline: none;
        }
        .name-input input:focus {
          border-color: var(--accent);
        }
        .enter-btn {
          width: 100%;
          border: 0;
          border-radius: 12px;
          padding: 12px;
          background: linear-gradient(135deg, #50d2ff, #a166ff);
          color: white;
          font-weight: 700;
          cursor: pointer;
        }
        .enter-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
}
