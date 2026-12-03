import { useCallback, useEffect, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { INK_COLORS, Toolbar } from './components/Toolbar';
import { TopBar } from './components/TopBar';
import { WhiteboardCanvas } from './components/WhiteboardCanvas';
import type {
  BoardElement,
  PaperStyle,
  ToolType,
  Viewport,
  WorkspaceData,
} from './types/whiteboard';
import {
  addFolder,
  createBoard,
  createSeedWorkspace,
  deleteBoard,
  deleteFolder,
  duplicateBoard,
  moveBoardToFolder,
  renameBoard,
  renameFolder,
  updateBoardElements,
  updateBoardPaperStyle,
} from './utils/boardStore';
import { clampZoom } from './utils/geometry';
import { loadWorkspace, saveWorkspace } from './utils/persistence';

interface BoardHistory {
  past: BoardElement[][];
  future: BoardElement[][];
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceData>(() =>
    createSeedWorkspace()
  );
  const [hydrated, setHydrated] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [selectedFolderFilter, setSelectedFolderFilter] = useState<string>('all');

  const [tool, setTool] = useState<ToolType>('pen');
  const [straightLineMode, setStraightLineMode] = useState<boolean>(false);
  const [color, setColor] = useState<string>(INK_COLORS[0].value);
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, zoom: 1 });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('soraboard_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [isNativeFullscreen, setIsNativeFullscreen] = useState<boolean>(false);
  const [isExpandedMode, setIsExpandedMode] = useState<boolean>(false);
  const isFullscreen = isNativeFullscreen || isExpandedMode;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('soraboard_theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        setIsNativeFullscreen(false);
      }
      setIsExpandedMode(false);
      return;
    }
    if (isExpandedMode) {
      setIsExpandedMode(false);
      return;
    }
    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        return;
      }
    } catch {
      // Blocked in restricted iframe/environment -> fall back to maximized canvas view
    }
    setIsExpandedMode(true);
  }, [isExpandedMode]);

  // Per-board undo/redo history stacks
  const historyMapRef = useRef<Map<string, BoardHistory>>(new Map());
  const [, setHistoryTick] = useState(0);

  // Hydrate persisted workspace from IndexedDB / localStorage
  useEffect(() => {
    let active = true;
    loadWorkspace().then((loaded) => {
      if (active) {
        setWorkspace(loaded);
        setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist workspace changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveWorkspace(workspace);
  }, [workspace, hydrated]);

  const activeBoard =
    workspace.boards.find((b) => b.id === workspace.activeBoardId) ??
    workspace.boards[0];

  const getBoardHistory = useCallback((boardId: string): BoardHistory => {
    let entry = historyMapRef.current.get(boardId);
    if (!entry) {
      entry = { past: [], future: [] };
      historyMapRef.current.set(boardId, entry);
    }
    return entry;
  }, []);

  const updateElementsQuiet = useCallback(
    (nextElements: BoardElement[]) => {
      const boardId = activeBoard.id;
      setWorkspace((prev) => updateBoardElements(prev, boardId, nextElements));
    },
    [activeBoard.id]
  );

  const commitElements = useCallback(
    (nextElements: BoardElement[]) => {
      const boardId = activeBoard.id;
      const hist = getBoardHistory(boardId);
      hist.past.push(activeBoard.elements);
      if (hist.past.length > 60) {
        hist.past.shift();
      }
      hist.future = [];
      setHistoryTick((t) => t + 1);
      setWorkspace((prev) => updateBoardElements(prev, boardId, nextElements));
    },
    [activeBoard.id, activeBoard.elements, getBoardHistory]
  );

  const handleUndo = useCallback(() => {
    const boardId = activeBoard.id;
    const hist = getBoardHistory(boardId);
    const previous = hist.past.pop();
    if (!previous) return;
    hist.future.push(activeBoard.elements);
    setHistoryTick((t) => t + 1);
    setWorkspace((prev) => updateBoardElements(prev, boardId, previous));
  }, [activeBoard.id, activeBoard.elements, getBoardHistory]);

  const handleRedo = useCallback(() => {
    const boardId = activeBoard.id;
    const hist = getBoardHistory(boardId);
    const next = hist.future.pop();
    if (!next) return;
    hist.past.push(activeBoard.elements);
    setHistoryTick((t) => t + 1);
    setWorkspace((prev) => updateBoardElements(prev, boardId, next));
  }, [activeBoard.id, activeBoard.elements, getBoardHistory]);

  const handleToggleStraightLineMode = useCallback(() => {
    setStraightLineMode((prev) => {
      const next = !prev;
      if (next && tool !== 'pen' && tool !== 'marker') {
        setTool('pen');
      }
      return next;
    });
  }, [tool]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (k === 'l') {
        e.preventDefault();
        handleToggleStraightLineMode();
      } else if (k === 'v') {
        setTool('select');
      } else if (k === 'h') {
        setTool('pan');
      } else if (k === 'p') {
        setTool('pen');
      } else if (k === 'm') {
        setTool('marker');
      } else if (k === 'e') {
        setTool('eraser');
      } else if (k === 'n') {
        setTool('card');
      } else if (k === 't') {
        setTool('text');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleToggleStraightLineMode]);

  const handleCreateFolder = (name: string): boolean => {
    const res = addFolder(workspace, name);
    if (!res.folder) return false;
    setWorkspace(res.state);
    setSelectedFolderFilter(res.folder.id);
    return true;
  };

  const handleDeleteFolder = (folderId: string) => {
    setWorkspace((prev) => deleteFolder(prev, folderId));
    if (selectedFolderFilter === folderId) {
      setSelectedFolderFilter('all');
    }
  };

  const handleCreateBoardInFolder = (folderId: string | null) => {
    const res = createBoard(workspace, { folderId });
    setWorkspace(res.state);
    setViewport({ x: 0, y: 0, zoom: 1 });
  };

  const handleSelectBoard = (boardId: string) => {
    setWorkspace((prev) => ({ ...prev, activeBoardId: boardId }));
    setViewport({ x: 0, y: 0, zoom: 1 });
  };

  const handleChangePaperStyle = (style: PaperStyle) => {
    setWorkspace((prev) => updateBoardPaperStyle(prev, activeBoard.id, style));
  };

  const activeHistory = getBoardHistory(activeBoard.id);

  return (
    <div
      data-fullscreen={String(isFullscreen)}
      className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      {!isFullscreen && (
        <TopBar
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          activeBoard={activeBoard}
          folders={workspace.folders}
          onRenameBoard={(boardId, title) =>
            setWorkspace((prev) => renameBoard(prev, boardId, title))
          }
        />
      )}

      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {!isFullscreen && (
          <Sidebar
            open={sidebarOpen}
            onCloseMobile={() => {
              if (window.innerWidth < 768) {
                setSidebarOpen(false);
              }
            }}
            folders={workspace.folders}
            boards={workspace.boards}
            activeBoardId={activeBoard.id}
            selectedFolderFilter={selectedFolderFilter}
            onSelectFolderFilter={setSelectedFolderFilter}
            onSelectBoard={handleSelectBoard}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={(id, name) =>
              setWorkspace((prev) => renameFolder(prev, id, name))
            }
            onDeleteFolder={handleDeleteFolder}
            onCreateBoardInFolder={handleCreateBoardInFolder}
            onRenameBoard={(id, title) =>
              setWorkspace((prev) => renameBoard(prev, id, title))
            }
            onDuplicateBoard={(id) =>
              setWorkspace((prev) => duplicateBoard(prev, id).state)
            }
            onMoveBoard={(id, folderId) =>
              setWorkspace((prev) => moveBoardToFolder(prev, id, folderId))
            }
            onDeleteBoard={(id) =>
              setWorkspace((prev) => deleteBoard(prev, id))
            }
          />
        )}

        <main className="flex-1 min-w-0 relative flex flex-col overflow-hidden">
          <WhiteboardCanvas
            boardId={activeBoard.id}
            elements={activeBoard.elements}
            paperStyle={activeBoard.paperStyle}
            isDark={isDark}
            tool={tool}
            straightLineMode={straightLineMode}
            color={color}
            strokeWidth={strokeWidth}
            viewport={viewport}
            onChangeViewport={setViewport}
            onCommitElements={commitElements}
            onUpdateElementsQuiet={updateElementsQuiet}
            onSelectTool={setTool}
          />

          <Toolbar
            tool={tool}
            onSelectTool={setTool}
            straightLineMode={straightLineMode}
            onToggleStraightLineMode={handleToggleStraightLineMode}
            color={color}
            onSelectColor={setColor}
            strokeWidth={strokeWidth}
            onSelectStrokeWidth={setStrokeWidth}
            canUndo={activeHistory.past.length > 0}
            canRedo={activeHistory.future.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            paperStyle={activeBoard.paperStyle}
            onChangePaperStyle={handleChangePaperStyle}
            isDark={isDark}
            onToggleDarkMode={() => setIsDark((d) => !d)}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            zoom={viewport.zoom}
            onZoomIn={() =>
              setViewport((vp) => ({ ...vp, zoom: clampZoom(vp.zoom + 0.15) }))
            }
            onZoomOut={() =>
              setViewport((vp) => ({ ...vp, zoom: clampZoom(vp.zoom - 0.15) }))
            }
            onResetZoom={() => setViewport({ x: 0, y: 0, zoom: 1 })}
          />
        </main>
      </div>
    </div>
  );
}
