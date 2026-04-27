import React, { useRef, useEffect, useState, useCallback } from 'react';

const CELL_SIZE = 18;

export default function Grid({ grid, gridSize = 40, me, onCellClick, canClaim, stolenFlashIndex }) {
  const gridWidth = gridSize * CELL_SIZE;
  const gridHeight = gridSize * CELL_SIZE;
  const canvasRef = useRef(null);
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const pointerDownRef = useRef(false);
  const activeDragRef = useRef(false);
  const scaleRef = useRef(1);
  const offsetXRef = useRef(0);
  const offsetYRef = useRef(0);
  const [scale, setScale] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredCell, setHoveredCell] = useState(null);
  const [tooltip, setTooltip] = useState(null);

  const constrainOffsets = useCallback((nextScale, nextOffsetX, nextOffsetY, canvasWidth, canvasHeight) => {
    const scaledWidth = gridWidth * nextScale;
    const scaledHeight = gridHeight * nextScale;

    let constrainedX = nextOffsetX;
    let constrainedY = nextOffsetY;

    // Keep the whole board centered whenever it fully fits in viewport.
    if (scaledWidth <= canvasWidth) {
      constrainedX = (canvasWidth - scaledWidth) / 2;
    } else {
      const minX = canvasWidth - scaledWidth;
      constrainedX = Math.min(0, Math.max(minX, constrainedX));
    }

    if (scaledHeight <= canvasHeight) {
      constrainedY = (canvasHeight - scaledHeight) / 2;
    } else {
      const minY = canvasHeight - scaledHeight;
      constrainedY = Math.min(0, Math.max(minY, constrainedY));
    }

    return { x: constrainedX, y: constrainedY };
  }, [gridWidth, gridHeight]);

  const applyView = useCallback((nextScale, nextOffsetX, nextOffsetY) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width <= 0 || canvas.height <= 0) return;

    const safeScale = Number.isFinite(nextScale) ? Math.max(0.3, Math.min(6, nextScale)) : 1;

    const constrained = constrainOffsets(safeScale, nextOffsetX, nextOffsetY, canvas.width, canvas.height);

    scaleRef.current = safeScale;
    offsetXRef.current = constrained.x;
    offsetYRef.current = constrained.y;
    setScale(safeScale);
    setOffsetX(constrained.x);
    setOffsetY(constrained.y);
  }, [constrainOffsets]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.parentElement) return;

    const rect = canvas.parentElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const scaleX = rect.width / gridWidth;
    const scaleY = rect.height / gridHeight;
    const autoScale = Math.max(0.3, Math.min(6, Math.min(scaleX, scaleY) * 0.92));
    const centeredX = (rect.width - gridWidth * autoScale) / 2;
    const centeredY = (rect.height - gridHeight * autoScale) / 2;
    applyView(autoScale, centeredX, centeredY);
  }, [applyView, gridWidth, gridHeight]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#262632';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    for (let i = 0; i < grid.length; i++) {
      const cell = grid[i];
      const row = Math.floor(i / gridSize);
      const col = i % gridSize;
      const x = col * CELL_SIZE;
      const y = row * CELL_SIZE;

      if (cell) {
        ctx.fillStyle = cell.color;
        ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);

        if (me?.id === cell.owner) {
        ctx.strokeStyle = '#fff6e8';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);
        }
      } else {
        ctx.fillStyle = '#34364a';
        ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
      }

      if (cell && scale > 22 / CELL_SIZE) {
        ctx.fillStyle = '#fff4e8';
        ctx.font = '600 10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cell.name[0]?.toUpperCase() || '', x + CELL_SIZE / 2, y + CELL_SIZE / 2);
      }

      if (hoveredCell === i) {
        ctx.strokeStyle = canClaim ? '#8ed5ba' : '#f2a2ac';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, CELL_SIZE, CELL_SIZE);
      }

      if (stolenFlashIndex === i) {
        // Brief pulse when someone takes one of your tiles.
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1, y + 1, CELL_SIZE - 2, CELL_SIZE - 2);
      }
    }

    ctx.strokeStyle = '#4a4d66';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= gridSize; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL_SIZE, 0);
      ctx.lineTo(i * CELL_SIZE, gridHeight);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL_SIZE);
      ctx.lineTo(gridWidth, i * CELL_SIZE);
      ctx.stroke();
    }

    ctx.restore();
  }, [grid, me, scale, offsetX, offsetY, hoveredCell, canClaim, stolenFlashIndex, gridSize, gridWidth, gridHeight]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeCanvas = () => {
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      applyView(scaleRef.current, offsetXRef.current, offsetYRef.current);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [applyView]);

  const getCellIndex = useCallback((clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return -1;

    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - offsetX) / scale;
    const y = (clientY - rect.top - offsetY) / scale;

    const col = Math.floor(x / CELL_SIZE);
    const row = Math.floor(y / CELL_SIZE);

    if (col >= 0 && col < gridSize && row >= 0 && row < gridSize) {
      return row * gridSize + col;
    }

    return -1;
  }, [scale, offsetX, offsetY, gridSize]);

  const handleMouseDown = useCallback((e) => {
    pointerDownRef.current = true;
    activeDragRef.current = false;
    setIsDragging(true);
    const point = { x: e.clientX, y: e.clientY };
    pointerStartRef.current = point;
    lastPointerRef.current = point;
  }, []);

  const handleMouseMove = useCallback((e) => {
    const cellIndex = getCellIndex(e.clientX, e.clientY);
    setHoveredCell(cellIndex);

    if (cellIndex >= 0) {
      const cell = grid[cellIndex];
      const row = Math.floor(cellIndex / gridSize);
      const col = cellIndex % gridSize;
      let text = `[${col},${row}]`;
      if (cell) text += ` ${cell.name}`;
      setTooltip({ x: e.clientX + 12, y: e.clientY - 30, text });
    } else {
      setTooltip(null);
    }

    if (pointerDownRef.current) {
      const totalDx = e.clientX - pointerStartRef.current.x;
      const totalDy = e.clientY - pointerStartRef.current.y;
      const movement = Math.hypot(totalDx, totalDy);

      // Only switch to pan mode after a clear drag movement.
      if (!activeDragRef.current && movement >= 6) {
        activeDragRef.current = true;
      }

      if (activeDragRef.current) {
        const dx = e.clientX - lastPointerRef.current.x;
        const dy = e.clientY - lastPointerRef.current.y;
        applyView(
          scaleRef.current,
          offsetXRef.current + dx,
          offsetYRef.current + dy
        );
      }
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    }
  }, [applyView, getCellIndex, grid, gridSize]);

  const handleMouseUp = useCallback((e) => {
    if (pointerDownRef.current && !activeDragRef.current) {
      const cellIndex = getCellIndex(e.clientX, e.clientY);
      if (cellIndex >= 0) onCellClick(cellIndex);
    }
    pointerDownRef.current = false;
    activeDragRef.current = false;
    setIsDragging(false);
  }, [getCellIndex, onCellClick]);

  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const currentScale = scaleRef.current;
    if (currentScale <= 0) return;
    const currentOffsetX = offsetXRef.current;
    const currentOffsetY = offsetYRef.current;
    const scaleFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const nextScale = Math.max(0.3, Math.min(6, currentScale * scaleFactor));
    const scaleChange = nextScale - currentScale;

    if (scaleChange === 0) return;

    const offsetXChange = (mouseX - currentOffsetX) * (scaleChange / currentScale);
    const offsetYChange = (mouseY - currentOffsetY) * (scaleChange / currentScale);

    applyView(
      nextScale,
      currentOffsetX - offsetXChange,
      currentOffsetY - offsetYChange
    );
  }, [applyView]);

  const zoomFromViewportCenter = useCallback((factor) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const currentScale = scaleRef.current;
    if (currentScale <= 0) return;
    const currentOffsetX = offsetXRef.current;
    const currentOffsetY = offsetYRef.current;
    const nextScale = Math.max(0.3, Math.min(6, currentScale * factor));
    const scaleChange = nextScale - currentScale;

    if (scaleChange === 0) return;

    const offsetXChange = (centerX - currentOffsetX) * (scaleChange / currentScale);
    const offsetYChange = (centerY - currentOffsetY) * (scaleChange / currentScale);

    applyView(
      nextScale,
      currentOffsetX - offsetXChange,
      currentOffsetY - offsetYChange
    );
  }, [applyView]);

  return (
    <div className="grid-container">
      <canvas
        ref={canvasRef}
        style={{ 
          cursor: isDragging ? 'grabbing' : 'grab',
          width: '100%',
          height: '100%'
        }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => {
          pointerDownRef.current = false;
          activeDragRef.current = false;
          setIsDragging(false);
          setHoveredCell(null);
        }}
        onWheel={handleWheel}
      />

      {tooltip && (
        <div className="tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
          {tooltip.text}
        </div>
      )}

      <div className="zoom" aria-label="Zoom controls">
        <button type="button" onClick={() => zoomFromViewportCenter(1.2)} aria-label="Zoom in">+</button>
        <button type="button" onClick={() => zoomFromViewportCenter(1 / 1.2)} aria-label="Zoom out">-</button>
      </div>
    </div>
  );
}
