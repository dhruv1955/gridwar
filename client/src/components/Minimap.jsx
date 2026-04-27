import React, { useRef, useEffect } from 'react';

const GRID_SIZE = 40;
const MINIMAP_SIZE = 120;
const CELL_PIXEL_SIZE = 3; // Each cell is 3x3 pixels

export default function Minimap({ grid, scale, offsetX, offsetY, canvasWidth, canvasHeight, onNavigate }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Clear canvas
    ctx.fillStyle = '#1a1a28';
    ctx.fillRect(0, 0, MINIMAP_SIZE, MINIMAP_SIZE);
    
    // Draw grid cells
    for (let i = 0; i < grid.length; i++) {
      const cell = grid[i];
      const row = Math.floor(i / GRID_SIZE);
      const col = i % GRID_SIZE;
      const x = col * CELL_PIXEL_SIZE;
      const y = row * CELL_PIXEL_SIZE;
      
      if (cell) {
        ctx.fillStyle = cell.color;
        ctx.fillRect(x, y, CELL_PIXEL_SIZE, CELL_PIXEL_SIZE);
      }
    }
    
    // Draw viewport rectangle
    const viewportWidth = canvasWidth / scale;
    const viewportHeight = canvasHeight / scale;
    const viewportX = -offsetX / scale;
    const viewportY = -offsetY / scale;
    
    // Convert viewport coordinates to minimap coordinates
    const minimapViewportX = (viewportX / (GRID_SIZE * 18)) * MINIMAP_SIZE;
    const minimapViewportY = (viewportY / (GRID_SIZE * 18)) * MINIMAP_SIZE;
    const minimapViewportWidth = (viewportWidth / (GRID_SIZE * 18)) * MINIMAP_SIZE;
    const minimapViewportHeight = (viewportHeight / (GRID_SIZE * 18)) * MINIMAP_SIZE;
    
    ctx.strokeStyle = '#e8ff3c';
    ctx.lineWidth = 2;
    ctx.strokeRect(
      minimapViewportX,
      minimapViewportY,
      minimapViewportWidth,
      minimapViewportHeight
    );
    
  }, [grid, scale, offsetX, offsetY, canvasWidth, canvasHeight]);

  const handleClick = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Convert minimap coordinates to grid coordinates
    const gridX = (x / MINIMAP_SIZE) * (GRID_SIZE * 18);
    const gridY = (y / MINIMAP_SIZE) * (GRID_SIZE * 18);
    
    // Center viewport on clicked position
    const newOffsetX = -gridX * scale + canvasWidth / 2;
    const newOffsetY = -gridY * scale + canvasHeight / 2;
    
    onNavigate(newOffsetX, newOffsetY);
  };

  return (
    <div style={{
      position: 'absolute',
      bottom: 20,
      right: 20,
      width: MINIMAP_SIZE,
      height: MINIMAP_SIZE,
      border: '2px solid #1e1e2e',
      borderRadius: 8,
      overflow: 'hidden',
      cursor: 'pointer'
    }}>
      <canvas
        ref={canvasRef}
        width={MINIMAP_SIZE}
        height={MINIMAP_SIZE}
        onClick={handleClick}
        style={{ display: 'block' }}
      />
    </div>
  );
}
