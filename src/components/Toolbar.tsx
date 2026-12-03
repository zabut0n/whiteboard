import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Circle,
  Eraser,
  Grid3x3,
  Grip,
  Hand,
  Highlighter,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  MousePointer2,
  Pen,
  Plus,
  Redo2,
  Slash,
  SlidersHorizontal,
  Square,
  StickyNote,
  Sun,
  Type,
  Undo2,
} from 'lucide-react';
import type { PaperStyle, ToolType } from '../types/whiteboard';

export const INK_COLORS = [
  { label: '黒インク', darkLabel: '白インク (黒インク自動反転)', value: '#0F172A' },
  { label: '青インク', darkLabel: '青インク', value: '#2563EB' },
  { label: '赤インク', darkLabel: '赤インク', value: '#DC2626' },
  { label: '緑インク', darkLabel: '緑インク', value: '#059669' },
  { label: 'オレンジインク', darkLabel: 'オレンジインク', value: '#D97706' },
  { label: '紫インク', darkLabel: '紫インク', value: '#7C3AED' },
];

export const STROKE_WIDTHS = [
  { label: '細い線', value: 2 },
  { label: '標準の線', value: 4 },
  { label: '太い線', value: 8 },
];

interface ToolbarProps {
  tool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  straightLineMode: boolean;
  onToggleStraightLineMode: () => void;
  color: string;
  onSelectColor: (color: string) => void;
  strokeWidth: number;
  onSelectStrokeWidth: (width: number) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  paperStyle: PaperStyle;
  onChangePaperStyle: (style: PaperStyle) => void;
  isDark: boolean;
  onToggleDarkMode: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
}

const PAPER_OPTIONS: { value: PaperStyle; label: string; icon: React.ReactNode }[] = [
  { value: 'grid', label: '方眼', icon: <Grid3x3 className="w-3.5 h-3.5" /> },
  { value: 'dots', label: 'ドット', icon: <Grip className="w-3.5 h-3.5" /> },
  { value: 'blank', label: '無地', icon: <Square className="w-3.5 h-3.5" /> },
];

export const Toolbar: React.FC<ToolbarProps> = ({
  tool,
  onSelectTool,
  straightLineMode,
  onToggleStraightLineMode,
  color,
  onSelectColor,
  strokeWidth,
  onSelectStrokeWidth,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  paperStyle,
  onChangePaperStyle,
  isDark,
  onToggleDarkMode,
  isFullscreen,
  onToggleFullscreen,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
}) => {
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);
  const displayMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!displayMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        displayMenuRef.current &&
        !displayMenuRef.current.contains(e.target as Node)
      ) {
        setDisplayMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDisplayMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [displayMenuOpen]);

  return (
    <>
      {/* Top-Right Canvas Controls: Viewport Zoom + Display Preferences Popover + Standalone Fullscreen */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <div
          ref={displayMenuRef}
          className="relative flex items-center gap-1 bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-xl p-1 shadow-sm"
        >
          {/* Zoom Controls */}
          <div className="flex items-center" role="group" aria-label="表示倍率">
            <button
              type="button"
              onClick={onZoomOut}
              aria-label="縮小"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetZoom}
              aria-label="表示倍率を100%にリセット"
              className="h-8 px-2 rounded-lg text-xs font-mono-tabular text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap transition-colors"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={onZoomIn}
              aria-label="拡大"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-px h-5 bg-slate-200 dark:bg-slate-700" aria-hidden="true" />

          {/* Display Settings Trigger (Theme + Paper Background) */}
          <button
            type="button"
            onClick={() => setDisplayMenuOpen((v) => !v)}
            aria-expanded={displayMenuOpen}
            aria-haspopup="dialog"
            aria-label="表示設定"
            title="背景用紙とテーマを設定"
            data-testid="display-settings-toggle"
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              displayMenuOpen
                ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">表示</span>
          </button>

          {/* Display Settings Popover */}
          {displayMenuOpen && (
            <div
              role="dialog"
              aria-label="表示設定"
              data-testid="display-settings-popover"
              className="absolute top-full right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-3 space-y-3 z-30"
            >
              <div>
                <div className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-0.5">
                  テーマ
                </div>
                <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => {
                      if (isDark) onToggleDarkMode();
                    }}
                    aria-pressed={!isDark}
                    data-testid="theme-light-btn"
                    className={`h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      !isDark
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>ライト</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isDark) onToggleDarkMode();
                    }}
                    aria-pressed={isDark}
                    data-testid="theme-dark-btn"
                    className={`h-8 rounded-lg inline-flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      isDark
                        ? 'bg-slate-900 text-amber-300 shadow-sm ring-1 ring-slate-700'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>ダーク</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400 mb-1.5 px-0.5">
                  背景パターン
                </div>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  {PAPER_OPTIONS.map((opt) => {
                    const active = paperStyle === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangePaperStyle(opt.value)}
                        aria-pressed={active}
                        data-testid={`paper-${opt.value}-btn`}
                        className={`h-8 rounded-lg inline-flex items-center justify-center gap-1 text-xs font-medium whitespace-nowrap transition-colors ${
                          active
                            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Standalone Fullscreen Button at the Far Edge */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-pressed={isFullscreen}
          aria-label={isFullscreen ? '全画面表示を終了' : '全画面表示にする'}
          title={isFullscreen ? '全画面表示を終了' : '全画面表示にする'}
          data-testid="fullscreen-toggle"
          className={`h-10 w-10 inline-flex items-center justify-center rounded-xl border backdrop-blur shadow-sm transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            isFullscreen
              ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
              : 'bg-white/95 dark:bg-slate-900/95 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Bottom Floating LoiLoNote-inspired Tool Dock */}
      <div
        role="toolbar"
        aria-label="ホワイトボード描画ツール"
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-1.5rem)] bg-white/95 dark:bg-slate-900/95 backdrop-blur border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto"
      >
        {/* Navigation & Selection */}
        <ToolButton
          active={tool === 'select'}
          onClick={() => onSelectTool('select')}
          label="選択・移動 (V)"
          icon={<MousePointer2 className="w-4 h-4" />}
        />
        <ToolButton
          active={tool === 'pan'}
          onClick={() => onSelectTool('pan')}
          label="画面移動 (H)"
          icon={<Hand className="w-4 h-4" />}
        />

        <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Drawing Tools */}
        <ToolButton
          active={tool === 'pen'}
          onClick={() => onSelectTool('pen')}
          label="ペン (P)"
          icon={<Pen className="w-4 h-4" />}
        />
        <ToolButton
          active={tool === 'marker'}
          onClick={() => onSelectTool('marker')}
          label="マーカー (M)"
          icon={<Highlighter className="w-4 h-4" />}
        />
        <ToolButton
          active={tool === 'eraser'}
          onClick={() => onSelectTool('eraser')}
          label="消しゴム (E)"
          icon={<Eraser className="w-4 h-4" />}
        />

        {/* Dedicated LoiLoNote-style Straight Line Mode ON/OFF Toggle */}
        <button
          type="button"
          onClick={onToggleStraightLineMode}
          aria-pressed={straightLineMode}
          aria-label={`直線入力モード: ${straightLineMode ? 'オン' : 'オフ'} (ショートカット L)`}
          title="直線入力モードのオン/オフ (L) — オンにするとドラッグで綺麗な直線を引けます"
          data-testid="straight-line-toggle"
          className={`h-9 px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
            straightLineMode
              ? 'bg-blue-600 text-white shadow-sm hover:bg-blue-700'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Slash className="w-3.5 h-3.5" />
          <span>{straightLineMode ? '直線 ON' : '直線 OFF'}</span>
        </button>

        <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Shapes & Cards */}
        <ToolButton
          active={tool === 'rect'}
          onClick={() => onSelectTool('rect')}
          label="四角形"
          icon={<Square className="w-4 h-4" />}
        />
        <ToolButton
          active={tool === 'ellipse'}
          onClick={() => onSelectTool('ellipse')}
          label="円・楕円"
          icon={<Circle className="w-4 h-4" />}
        />
        <ToolButton
          active={tool === 'arrow'}
          onClick={() => onSelectTool('arrow')}
          label="矢印"
          icon={<ArrowUpRight className="w-4 h-4" />}
        />
        <ToolButton
          active={tool === 'card'}
          onClick={() => onSelectTool('card')}
          label="付箋カード (N)"
          icon={<StickyNote className="w-4 h-4" />}
        />
        <ToolButton
          active={tool === 'text'}
          onClick={() => onSelectTool('text')}
          label="テキスト (T)"
          icon={<Type className="w-4 h-4" />}
        />

        <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Ink Color Swatches (Black automatically displays as White in Dark Mode) */}
        <div className="flex items-center gap-1 px-1 shrink-0" role="group" aria-label="インクの色">
          {INK_COLORS.map((swatch) => {
            const isSelected = color === swatch.value;
            const isBaseBlack = swatch.value === '#0F172A';
            const displaySwatchColor =
              isDark && isBaseBlack
                ? '#F8FAFC'
                : isDark && swatch.value === '#2563EB'
                ? '#60A5FA'
                : swatch.value;

            return (
              <button
                key={swatch.value}
                type="button"
                onClick={() => onSelectColor(swatch.value)}
                aria-label={isDark ? swatch.darkLabel : swatch.label}
                aria-pressed={isSelected}
                className={`w-6 h-6 rounded-full flex items-center justify-center transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isBaseBlack && isDark ? 'border border-slate-400' : ''
                } ${
                  isSelected
                    ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 dark:ring-offset-slate-900 scale-110'
                    : 'hover:scale-110'
                }`}
                style={{ backgroundColor: displaySwatchColor }}
              />
            );
          })}
        </div>

        <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Stroke Width Selector */}
        <div className="flex items-center gap-1 shrink-0" role="group" aria-label="線の太さ">
          {STROKE_WIDTHS.map((w) => {
            const isSelected = strokeWidth === w.value;
            return (
              <button
                key={w.value}
                type="button"
                onClick={() => onSelectStrokeWidth(w.value)}
                aria-label={w.label}
                aria-pressed={isSelected}
                className={`h-8 w-8 rounded-lg inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span
                  className="rounded-full bg-current block"
                  style={{
                    width: `${Math.min(14, w.value + 4)}px`,
                    height: `${Math.min(14, w.value + 4)}px`,
                  }}
                />
              </button>
            );
          })}
        </div>

        <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Undo / Redo */}
        <ToolButton
          active={false}
          disabled={!canUndo}
          onClick={onUndo}
          label="元に戻す (Ctrl+Z)"
          icon={<Undo2 className="w-4 h-4" />}
        />
        <ToolButton
          active={false}
          disabled={!canRedo}
          onClick={onRedo}
          label="やり直す (Ctrl+Shift+Z)"
          icon={<Redo2 className="w-4 h-4" />}
        />
      </div>
    </>
  );
};

interface ToolButtonProps {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: string;
  icon: React.ReactNode;
}

const ToolButton: React.FC<ToolButtonProps> = ({
  active,
  disabled,
  onClick,
  label,
  icon,
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    aria-label={label}
    aria-pressed={active}
    title={label}
    className={`h-9 w-9 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 disabled:opacity-35 disabled:pointer-events-none ${
      active
        ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 ring-1 ring-blue-200 dark:ring-blue-700'
        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
    }`}
  >
    {icon}
  </button>
);
