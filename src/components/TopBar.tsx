import React, { useEffect, useState } from 'react';
import { PanelLeft, Pencil } from 'lucide-react';
import type { Board, Folder } from '../types/whiteboard';

interface TopBarProps {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  activeBoard: Board;
  folders: Folder[];
  onRenameBoard: (boardId: string, newTitle: string) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  sidebarOpen,
  onToggleSidebar,
  activeBoard,
  folders,
  onRenameBoard,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(activeBoard.title);

  useEffect(() => {
    setDraftTitle(activeBoard.title);
    setEditingTitle(false);
  }, [activeBoard.id, activeBoard.title]);

  const folderName =
    folders.find((f) => f.id === activeBoard.folderId)?.name ?? '未分類';

  const commitTitle = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== activeBoard.title) {
      onRenameBoard(activeBoard.id, trimmed);
    } else {
      setDraftTitle(activeBoard.title);
    }
    setEditingTitle(false);
  };

  return (
    <header className="h-14 shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between gap-4 z-50 relative">
      {/* Zone 1: Brand + Sidebar Toggle */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'フォルダ一覧を閉じる' : 'フォルダ一覧を開く'}
          aria-expanded={sidebarOpen}
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <PanelLeft className="w-5 h-5" />
        </button>
        <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          SoraBoard
        </span>
      </div>

      {/* Zone 2: Folder / Active Board Breadcrumb */}
      <div className="min-w-0 flex-1 flex items-center justify-end sm:justify-start gap-2 text-sm">
        <span className="hidden sm:inline text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
          {folderName}
        </span>
        <span className="hidden sm:inline text-slate-300 dark:text-slate-600" aria-hidden="true">
          /
        </span>
        {editingTitle ? (
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') {
                setDraftTitle(activeBoard.title);
                setEditingTitle(false);
              }
            }}
            autoFocus
            aria-label="ボード名を編集"
            className="h-8 px-2.5 rounded-md border border-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 w-48 sm:w-64"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditingTitle(true)}
            aria-label={`ボード名「${activeBoard.title}」を編集`}
            className="group inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold truncate max-w-[200px] sm:max-w-[360px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span className="truncate">{activeBoard.title}</span>
            <Pencil className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100 shrink-0 transition-opacity" />
          </button>
        )}
      </div>
    </header>
  );
};
