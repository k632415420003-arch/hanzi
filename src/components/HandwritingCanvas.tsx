import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';

interface Point {
  x: number;
  y: number;
}

type Stroke = Point[];

export interface HandwritingCanvasHandle {
  clear: () => void;
  undo: () => void;
  hasInk: () => boolean;
  exportCleanPng: () => string | null;
}

interface HandwritingCanvasProps {
  guideCharacter?: string;
  showTraceGuide?: boolean;
  onStrokeChange?: (hasInk: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export const HandwritingCanvas = forwardRef<HandwritingCanvasHandle, HandwritingCanvasProps>(
  function HandwritingCanvas(
    { guideCharacter, showTraceGuide = false, onStrokeChange, disabled = false, className = '' },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const strokesRef = useRef<Stroke[]>([]);
    const currentStrokeRef = useRef<Stroke | null>(null);
    const activePointerIdRef = useRef<number | null>(null);
    const [strokeCount, setStrokeCount] = useState(0);

    const drawAllStrokes = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
      ctx.clearRect(0, 0, width, height);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1F201E';
      // Scale stroke thickness gracefully to canvas size (~3.2% of width)
      const baseWidth = Math.max(7, Math.min(13, width * 0.028));
      ctx.lineWidth = baseWidth;

      const renderStroke = (pts: Stroke) => {
        if (pts.length === 0) return;
        ctx.beginPath();
        if (pts.length === 1) {
          ctx.fillStyle = '#1F201E';
          ctx.arc(pts[0].x, pts[0].y, baseWidth / 2, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) / 2;
          const midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      };

      for (const s of strokesRef.current) {
        renderStroke(s);
      }
      if (currentStrokeRef.current) {
        renderStroke(currentStrokeRef.current);
      }
    }, []);

    const syncCanvasResolution = useCallback(() => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      const rect = container.getBoundingClientRect();
      const size = Math.floor(Math.min(rect.width, rect.height));
      if (size <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const prevCssWidth = canvas.clientWidth || size;

      // Rescale existing stroke points if container resized (e.g. tablet orientation rotation)
      if (prevCssWidth > 0 && Math.abs(prevCssWidth - size) > 2 && strokesRef.current.length > 0) {
        const ratio = size / prevCssWidth;
        strokesRef.current = strokesRef.current.map((stroke) =>
          stroke.map((pt) => ({ x: pt.x * ratio, y: pt.y * ratio }))
        );
      }

      canvas.width = Math.floor(size * dpr);
      canvas.height = Math.floor(size * dpr);
      canvas.style.width = `${size}px`;
      canvas.style.height = `${size}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawAllStrokes(ctx, size, size);
    }, [drawAllStrokes]);

    useEffect(() => {
      syncCanvasResolution();
      const container = containerRef.current;
      if (!container) return;
      const observer = new ResizeObserver(() => {
        syncCanvasResolution();
      });
      observer.observe(container);
      return () => observer.disconnect();
    }, [syncCanvasResolution]);

    const redraw = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const cssSize = parseFloat(canvas.style.width) || canvas.clientWidth;
      drawAllStrokes(ctx, cssSize, cssSize);
    }, [drawAllStrokes]);

    const clear = useCallback(() => {
      strokesRef.current = [];
      currentStrokeRef.current = null;
      activePointerIdRef.current = null;
      setStrokeCount(0);
      onStrokeChange?.(false);
      redraw();
    }, [onStrokeChange, redraw]);

    const undo = useCallback(() => {
      if (strokesRef.current.length === 0) return;
      strokesRef.current = strokesRef.current.slice(0, -1);
      const nextCount = strokesRef.current.length;
      setStrokeCount(nextCount);
      onStrokeChange?.(nextCount > 0);
      redraw();
    }, [onStrokeChange, redraw]);

    const exportCleanPng = useCallback((): string | null => {
      if (strokesRef.current.length === 0) return null;
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const cssSize = parseFloat(canvas.style.width) || canvas.clientWidth || 420;

      // Export on crisp 512x512 pure white canvas without guide grid for optimal Gemini vision accuracy
      const exportSize = 512;
      const offscreen = document.createElement('canvas');
      offscreen.width = exportSize;
      offscreen.height = exportSize;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return null;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, exportSize, exportSize);

      const scale = exportSize / cssSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#111111';
      ctx.fillStyle = '#111111';
      ctx.lineWidth = 14;

      for (const stroke of strokesRef.current) {
        if (stroke.length === 0) continue;
        ctx.beginPath();
        if (stroke.length === 1) {
          ctx.arc(stroke[0].x * scale, stroke[0].y * scale, 7, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        ctx.moveTo(stroke[0].x * scale, stroke[0].y * scale);
        for (let i = 1; i < stroke.length - 1; i++) {
          const midX = ((stroke[i].x + stroke[i + 1].x) / 2) * scale;
          const midY = ((stroke[i].y + stroke[i + 1].y) / 2) * scale;
          ctx.quadraticCurveTo(stroke[i].x * scale, stroke[i].y * scale, midX, midY);
        }
        const last = stroke[stroke.length - 1];
        ctx.lineTo(last.x * scale, last.y * scale);
        ctx.stroke();
      }

      return offscreen.toDataURL('image/png');
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        clear,
        undo,
        hasInk: () => strokesRef.current.length > 0,
        exportCleanPng,
      }),
      [clear, undo, exportCleanPng]
    );

    const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
      const canvas = canvasRef.current!;
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
        y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.setPointerCapture(e.pointerId);
      activePointerIdRef.current = e.pointerId;
      currentStrokeRef.current = [getCanvasPoint(e)];
      redraw();
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled) return;
      if (activePointerIdRef.current !== e.pointerId || !currentStrokeRef.current) return;
      e.preventDefault();
      const pt = getCanvasPoint(e);
      const last = currentStrokeRef.current[currentStrokeRef.current.length - 1];
      const dx = pt.x - last.x;
      const dy = pt.y - last.y;
      if (dx * dx + dy * dy >= 1.5) {
        currentStrokeRef.current.push(pt);
        redraw();
      }
    };

    const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (activePointerIdRef.current !== e.pointerId || !currentStrokeRef.current) return;
      e.preventDefault();
      if (currentStrokeRef.current.length > 0) {
        strokesRef.current = [...strokesRef.current, currentStrokeRef.current];
        const nextCount = strokesRef.current.length;
        setStrokeCount(nextCount);
        onStrokeChange?.(nextCount > 0);
      }
      currentStrokeRef.current = null;
      activePointerIdRef.current = null;
      redraw();
    };

    return (
      <div className={`flex flex-col items-center gap-4 ${className}`}>
        <div
          ref={containerRef}
          className="relative w-full aspect-square bg-white border border-[#DCD7CD] rounded-2xl overflow-hidden select-none touch-none shadow-[0_1px_2px_rgba(31,32,30,0.04)]"
        >
          {/* Functional MiZiGe Calligraphy Grid */}
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <line x1="50" y1="0" x2="50" y2="100" stroke="#EAE6DD" strokeWidth="0.6" strokeDasharray="2 2" />
            <line x1="0" y1="50" x2="100" y2="50" stroke="#EAE6DD" strokeWidth="0.6" strokeDasharray="2 2" />
            <line x1="0" y1="0" x2="100" y2="100" stroke="#F1EDE4" strokeWidth="0.5" strokeDasharray="2 2" />
            <line x1="100" y1="0" x2="0" y2="100" stroke="#F1EDE4" strokeWidth="0.5" strokeDasharray="2 2" />
          </svg>

          {/* Optional faint tracing guide */}
          {showTraceGuide && guideCharacter && (
            <div
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center pointer-events-none select-none font-hanzi text-[#E8E4DA]"
              style={{ fontSize: 'clamp(10rem, 36vw, 18rem)', lineHeight: 1 }}
            >
              {guideCharacter}
            </div>
          )}

          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            className="relative z-10 block w-full h-full touch-none cursor-crosshair"
            aria-label="Khung viết chữ Hán"
          />
        </div>

        <div className="flex items-center justify-center gap-3 w-full">
          <button
            type="button"
            onClick={undo}
            disabled={disabled || strokeCount === 0}
            className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#E5E1D8] bg-white text-[#1F201E] hover:bg-[#F4F2EC] disabled:opacity-40 disabled:cursor-not-allowed font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Hoàn tác</span>
          </button>
          <button
            type="button"
            onClick={clear}
            disabled={disabled || strokeCount === 0}
            className="min-h-[48px] px-5 py-2.5 rounded-xl border border-[#E5E1D8] bg-white text-[#1F201E] hover:bg-[#F4F2EC] disabled:opacity-40 disabled:cursor-not-allowed font-medium text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Xóa hết</span>
          </button>
        </div>
      </div>
    );
  }
);
