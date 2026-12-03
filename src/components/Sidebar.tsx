import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Folder as FolderIcon,
  FolderOpen,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Board, Folder } from '../types/whiteboard';
import { filterBoards } from '../utils/boardStore';

interface SidebarProps {
  open: boolean;
  onCloseMobile: () => void;
  folders: Folder[];
  boards: Board[];
  activeBoardId: string;
  selectedFolderFilter: string;
  onSelectFolderFilter: (filter: string) => void;
  onSelectBoard: (boardId: string) => void;
  onCreateFolder: (name: string) => boolean;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onCreateBoardInFolder: (folderId: string | null) => void;
  onRenameBoard: (boardId: string, title: string) => void;
  onDuplicateBoard: (boardId: string) => void;
  onMoveBoard: (boardId: string, folderId: string | null) => void;
  onDeleteBoard: (boardId: string) => void;
}

function formatUpdatedAt(ts: number): string {
  const date = new Date(ts);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${month}/${day} ${hours}:${mins}`;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onCloseMobile,
  folders,
  boards,
  activeBoardId,
  selectedFolderFilter,
  onSelectFolderFilter,
  onSelectBoard,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateBoardInFolder,
  onRenameBoard,
  onDuplicateBoard,
  onMoveBoard,
  onDeleteBoard,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddingFolder, setIsAddingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [folderError, setFolderError] = useState('');

  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState('');

  const [editingBoardId, setEditingBoardId] = useState<string | null>(null);
  const [editingBoardTitle, setEditingBoardTitle] = useState('');

  const [confirmDeleteFolderId, setConfirmDeleteFolderId] = useState<string | null>(null);
  const [confirmDeleteBoardId, setConfirmDeleteBoardId] = useState<string | null>(null);

  const folderCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let uncategorized = 0;
    for (const b of boards) {
      if (b.folderId === null) {
        uncategorized += 1;
      } else {
        counts.set(b.folderId, (counts.get(b.folderId) ?? 0) + 1);
      }
    }
    return { counts, uncategorized, total: boards.length };
  }, [boards]);

  const visibleBoards = useMemo(
    () =>
      filterBoards(boards, {
        folderFilter: selectedFolderFilter,
        query: searchQuery,
      }).sort((a, b) => b.updatedAt - a.updatedAt),
    [boards, selectedFolderFilter, searchQuery]
  );

  const folderNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of folders) m.set(f.id, f.name);
    return m;
  }, [folders]);

  const handleAddFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) {
      setFolderError('フォルダ名を入力してください');
      return;
    }
    const ok = onCreateFolder(newFolderName);
    if (ok) {
      setNewFolderName('');
      setFolderError('');
      setIsAddingFolder(false);
    }
  };

  const commitFolderRename = (folderId: string) => {
    if (editingFolderName.trim()) {
      onRenameFolder(folderId, editingFolderName);
    }
    setEditingFolderId(null);
  };

  const commitBoardRename = (boardId: string) => {
    if (editingBoardTitle.trim()) {
      onRenameBoard(boardId, editingBoardTitle);
    }
    setEditingBoardId(null);
  };

  const targetCreateFolderId =
    selectedFolderFilter !== 'all' && selectedFolderFilter !== 'uncategorized'
      ? selectedFolderFilter
      : null;

  if (!open) {
    return null;
  }

  return (
    <>
      {/* Mobile backdrop */}
      <div
        className="fixed inset-0 top-14 bg-slate-900/40 dark:bg-slate-950/60 z-30 md:hidden"
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        aria-label="フォルダとボード管理"
        data-testid="workspace-sidebar"
        className="fixed md:static inset-y-0 left-0 top-14 md:top-0 w-72 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col z-40 h-[calc(100%-3.5rem)] md:h-full"
      >
        {/* Search Input */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ボードを検索..."
              aria-label="ボードを検索"
              className="w-full h-9 pl-8 pr-7 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="検索をクリア"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Folders Section */}
        <div className="px-3 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-1.5 px-1">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
              フォルダ
            </h2>
            <button
              type="button"
              onClick={() => {
                setIsAddingFolder((v) => !v);
                setFolderError('');
              }}
              aria-label="新しいフォルダを作成"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 px-1.5 py-1 rounded hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>新規</span>
            </button>
          </div>

          {isAddingFolder && (
            <form onSubmit={handleAddFolderSubmit} className="mb-2 p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
              <label htmlFor="new-folder-input" className="sr-only">
                新しいフォルダ名
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="new-folder-input"
                  type="text"
                  value={newFolderName}
                  onChange={(e) => {
                    setNewFolderName(e.target.value);
                    if (folderError) setFolderError('');
                  }}
                  placeholder="フォルダ名を入力"
                  autoFocus
                  className="flex-1 min-w-0 h-8 px-2 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  aria-label="フォルダ作成を確定"
                  className="h-8 px-2.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shrink-0"
                >
                  追加
                </button>
              </div>
              {folderError && (
                <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
                  {folderError}
                </p>
              )}
            </form>
          )}

          <nav aria-label="フォルダ一覧" className="space-y-0.5 max-h-52 overflow-y-auto">
            <button
              type="button"
              onClick={() => onSelectFolderFilter('all')}
              className={`w-full h-8 px-2 rounded-lg flex items-center justify-between text-xs font-medium transition-colors ${
                selectedFolderFilter === 'all'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <FolderOpen className="w-4 h-4 shrink-0" />
                <span className="truncate">すべてのボード</span>
              </span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {folderCounts.total}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectFolderFilter('uncategorized')}
              className={`w-full h-8 px-2 rounded-lg flex items-center justify-between text-xs font-medium transition-colors ${
                selectedFolderFilter === 'uncategorized'
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <FolderIcon className="w-4 h-4 shrink-0 text-slate-400 dark:text-slate-500" />
                <span className="truncate">未分類</span>
              </span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                {folderCounts.uncategorized}
              </span>
            </button>

            {folders.map((folder) => {
              const count = folderCounts.counts.get(folder.id) ?? 0;
              const isSelected = selectedFolderFilter === folder.id;
              const isEditing = editingFolderId === folder.id;
              const isConfirmingDelete = confirmDeleteFolderId === folder.id;

              return (
                <div key={folder.id} className="group">
                  {isEditing ? (
                    <div className="flex items-center gap-1 px-1 py-0.5">
                      <input
                        type="text"
                        value={editingFolderName}
                        onChange={(e) => setEditingFolderName(e.target.value)}
                        onBlur={() => commitFolderRename(folder.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitFolderRename(folder.id);
                          if (e.key === 'Escape') setEditingFolderId(null);
                        }}
                        autoFocus
                        aria-label={`フォルダ「${folder.name}」の新しい名前`}
                        className="flex-1 min-w-0 h-7 px-2 rounded border border-blue-500 text-xs text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitFolderRename(folder.id)}
                        aria-label="フォルダ名変更を保存"
                        className="h-7 w-7 inline-flex items-center justify-center rounded bg-blue-600 text-white"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : isConfirmingDelete ? (
                    <div className="flex items-center justify-between gap-1 px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-xs">
                      <span className="text-red-700 dark:text-red-300 truncate">削除しますか？</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteFolder(folder.id);
                            setConfirmDeleteFolderId(null);
                          }}
                          className="px-2 py-0.5 rounded bg-red-600 text-white font-medium hover:bg-red-700"
                        >
                          削除
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFolderId(null)}
                          className="px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                        >
                          戻る
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`h-8 px-2 rounded-lg flex items-center justify-between gap-1 text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectFolderFilter(folder.id)}
                        className="flex-1 min-w-0 flex items-center gap-2 text-left h-full"
                      >
                        <FolderIcon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{folder.name}</span>
                      </button>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFolderId(folder.id);
                            setEditingFolderName(folder.name);
                          }}
                          aria-label={`フォルダ「${folder.name}」の名前を変更`}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-opacity"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFolderId(folder.id)}
                          aria-label={`フォルダ「${folder.name}」を削除`}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-white dark:hover:bg-slate-700 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                        <span className="tabular-nums text-slate-500 dark:text-slate-400 pl-1 w-5 text-right">
                          {count}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Boards List Section */}
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="px-4 pt-3 pb-2 flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              ボード ({visibleBoards.length})
            </h2>
            <button
              type="button"
              onClick={() => onCreateBoardInFolder(targetCreateFolderId)}
              aria-label="表示中のフォルダにボードを作成"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 px-1.5 py-1 rounded hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>追加</span>
            </button>
          </div>

          <div
            className="flex-1 overflow-y-auto px-3 pb-4 space-y-1.5"
            data-testid="board-list"
          >
            {visibleBoards.length === 0 ? (
              <div className="py-8 px-3 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  {searchQuery
                    ? '一致するボードがありません'
                    : 'このフォルダにはまだボードがありません'}
                </p>
                {!searchQuery && (
                  <button
                    type="button"
                    onClick={() => onCreateBoardInFolder(targetCreateFolderId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>このフォルダにボードを作成</span>
                  </button>
                )}
              </div>
            ) : (
              visibleBoards.map((board) => {
                const isActive = board.id === activeBoardId;
                const folderLabel = board.folderId
                  ? folderNameMap.get(board.folderId) ?? '未分類'
                  : '未分類';
                const isEditing = editingBoardId === board.id;
                const isConfirmDelete = confirmDeleteBoardId === board.id;

                return (
                  <div
                    key={board.id}
                    className={`rounded-lg border transition-colors ${
                      isActive
                        ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {isEditing ? (
                      <div className="p-2 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingBoardTitle}
                          onChange={(e) => setEditingBoardTitle(e.target.value)}
                          onBlur={() => commitBoardRename(board.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitBoardRename(board.id);
                            if (e.key === 'Escape') setEditingBoardId(null);
                          }}
                          autoFocus
                          aria-label={`ボード「${board.title}」の新しい名前`}
                          className="flex-1 min-w-0 h-7 px-2 rounded border border-blue-500 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => commitBoardRename(board.id)}
                          aria-label="ボード名を保存"
                          className="h-7 w-7 inline-flex items-center justify-center rounded bg-blue-600 text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : isConfirmDelete ? (
                      <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                        <span className="text-red-700 dark:text-red-300 font-medium truncate">
                          「{board.title}」を削除？
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteBoard(board.id);
                              setConfirmDeleteBoardId(null);
                            }}
                            className="px-2 py-1 rounded bg-red-600 text-white font-medium hover:bg-red-700"
                          >
                            削除
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBoardId(null)}
                            className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            戻る
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectBoard(board.id);
                            onCloseMobile();
                          }}
                          className="w-full text-left group focus-visible:outline-none"
                        >
                          <div className="flex items-start gap-2">
                            <FileText
                              className={`w-4 h-4 mt-0.5 shrink-0 ${
                                isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-sm font-medium truncate ${
                                  isActive ? 'text-blue-900 dark:text-blue-100' : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {board.title}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                <span className="truncate max-w-[100px]">
                                  {folderLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{formatUpdatedAt(board.updatedAt)}</span>
                                <span aria-hidden="true">·</span>
                                <span>{board.elements.length}件</span>
                              </div>
                            </div>
                          </div>
                        </button>

                        {/* Board Quick Actions Row */}
                        <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1">
                          <label className="sr-only" htmlFor={`move-folder-${board.id}`}>
                            ボード「{board.title}」の移動先フォルダ
                          </label>
                          <select
                            id={`move-folder-${board.id}`}
                            value={board.folderId ?? ''}
                            onChange={(e) =>
                              onMoveBoard(
                                board.id,
                                e.target.value === '' ? null : e.target.value
                              )
                            }
                            aria-label={`ボード「${board.title}」のフォルダ移動`}
                            className="h-6 max-w-[120px] px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300 focus:outline-none focus:border-blue-500"
                          >
                            <option value="">未分類</option>
                            {folders.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBoardId(board.id);
                                setEditingBoardTitle(board.title);
                              }}
                              aria-label={`ボード「${board.title}」の名前を変更`}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateBoard(board.id)}
                              aria-label={`ボード「${board.title}」を複製`}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteBoardId(board.id)}
                              aria-label={`ボード「${board.title}」を削除`}
                              className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
