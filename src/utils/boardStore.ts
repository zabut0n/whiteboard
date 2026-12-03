import type {
  Board,
  BoardElement,
  Folder,
  PaperStyle,
  WorkspaceData,
} from '../types/whiteboard';

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createSeedWorkspace(now = Date.now()): WorkspaceData {
  const folderClassId = 'fld_class_notes';
  const folderIdeasId = 'fld_project_ideas';

  const board1Id = 'brd_welcome_guide';
  const board2Id = 'brd_geometry_lesson';
  const board3Id = 'brd_mindmap_draft';

  const folders: Folder[] = [
    { id: folderClassId, name: '授業・学習ノート', createdAt: now - 3600_000 * 48 },
    { id: folderIdeasId, name: 'アイデア設計', createdAt: now - 3600_000 * 24 },
  ];

  const boards: Board[] = [
    {
      id: board1Id,
      title: 'はじめてのホワイトボード',
      folderId: folderClassId,
      paperStyle: 'grid',
      createdAt: now - 3600_000 * 12,
      updatedAt: now - 600_000,
      elements: [
        {
          id: 'el_intro_card_1',
          type: 'card',
          variant: 'sticky',
          x: 120,
          y: 110,
          width: 280,
          height: 168,
          text: 'SoraBoard へようこそ！\n\n下のツールバーからペン・図形・付箋を選んで自由に書けます。',
          bgColor: '#FEF08A',
          textColor: '#1E293B',
          fontSize: 15,
        },
        {
          id: 'el_intro_card_2',
          type: 'card',
          variant: 'sticky',
          x: 470,
          y: 110,
          width: 300,
          height: 168,
          text: '直線入力モード (ショートカット: L)\n\nONにすると、ドラッグするだけで綺麗な直線を引けます。Shiftキーで45度単位にスナップします。',
          bgColor: '#BAE6FD',
          textColor: '#0F172A',
          fontSize: 15,
        },
        {
          id: 'el_intro_arrow',
          type: 'shape',
          shapeKind: 'arrow',
          x1: 406,
          y1: 194,
          x2: 462,
          y2: 194,
          color: '#2563EB',
          width: 3,
        },
        {
          id: 'el_intro_line_1',
          type: 'stroke',
          points: [
            { x: 120, y: 340 },
            { x: 770, y: 340 },
          ],
          color: '#0F172A',
          width: 3,
          opacity: 1,
          isLine: true,
        },
        {
          id: 'el_intro_caption',
          type: 'card',
          variant: 'text',
          x: 120,
          y: 360,
          width: 480,
          height: 54,
          text: '↑ 直線入力モードで描いた水平ライン（ダブルクリックで編集できます）',
          bgColor: 'transparent',
          textColor: '#475569',
          fontSize: 14,
        },
      ],
    },
    {
      id: board2Id,
      title: '図形とグラフの整理',
      folderId: folderClassId,
      paperStyle: 'dots',
      createdAt: now - 3600_000 * 6,
      updatedAt: now - 3600_000 * 2,
      elements: [
        {
          id: 'el_geo_axis_y',
          type: 'shape',
          shapeKind: 'arrow',
          x1: 200,
          y1: 420,
          x2: 200,
          y2: 120,
          color: '#0F172A',
          width: 3,
        },
        {
          id: 'el_geo_axis_x',
          type: 'shape',
          shapeKind: 'arrow',
          x1: 160,
          y1: 380,
          x2: 640,
          y2: 380,
          color: '#0F172A',
          width: 3,
        },
        {
          id: 'el_geo_line_plot',
          type: 'stroke',
          points: [
            { x: 200, y: 380 },
            { x: 560, y: 180 },
          ],
          color: '#DC2626',
          width: 4,
          opacity: 1,
          isLine: true,
        },
        {
          id: 'el_geo_note',
          type: 'card',
          variant: 'sticky',
          x: 590,
          y: 130,
          width: 220,
          height: 110,
          text: '傾き a = Δy / Δx\n直線モードでグラフもすっきり書けます',
          bgColor: '#BBF7D0',
          textColor: '#0F172A',
          fontSize: 14,
        },
      ],
    },
    {
      id: board3Id,
      title: 'UIアイデア出し',
      folderId: folderIdeasId,
      paperStyle: 'blank',
      createdAt: now - 3600_000 * 3,
      updatedAt: now - 3600_000,
      elements: [
        {
          id: 'el_idea_rect',
          type: 'shape',
          shapeKind: 'rect',
          x1: 140,
          y1: 120,
          x2: 460,
          y2: 320,
          color: '#2563EB',
          width: 3,
        },
        {
          id: 'el_idea_note',
          type: 'card',
          variant: 'sticky',
          x: 180,
          y: 160,
          width: 240,
          height: 120,
          text: 'ワイヤーフレーム下書き\n・左サイドバーでフォルダ整理\n・ワンクリックで直線切替',
          bgColor: '#FECDD3',
          textColor: '#1E293B',
          fontSize: 14,
        },
      ],
    },
  ];

  return {
    folders,
    boards,
    activeBoardId: board1Id,
  };
}

export function addFolder(
  state: WorkspaceData,
  name: string,
  now = Date.now()
): { state: WorkspaceData; folder: Folder | null } {
  const trimmed = name.trim();
  if (!trimmed) {
    return { state, folder: null };
  }
  const folder: Folder = {
    id: createId('fld'),
    name: trimmed,
    createdAt: now,
  };
  return {
    state: {
      ...state,
      folders: [...state.folders, folder],
    },
    folder,
  };
}

export function renameFolder(
  state: WorkspaceData,
  folderId: string,
  name: string
): WorkspaceData {
  const trimmed = name.trim();
  if (!trimmed) return state;
  return {
    ...state,
    folders: state.folders.map((f) =>
      f.id === folderId ? { ...f, name: trimmed } : f
    ),
  };
}

/**
 * Deletes a folder and moves its boards to uncategorized (folderId = null)
 * so user drawings are never accidentally lost when removing a folder.
 */
export function deleteFolder(
  state: WorkspaceData,
  folderId: string,
  now = Date.now()
): WorkspaceData {
  return {
    ...state,
    folders: state.folders.filter((f) => f.id !== folderId),
    boards: state.boards.map((b) =>
      b.folderId === folderId ? { ...b, folderId: null, updatedAt: now } : b
    ),
  };
}

export function createBoard(
  state: WorkspaceData,
  options: {
    title?: string;
    folderId?: string | null;
    paperStyle?: PaperStyle;
  } = {},
  now = Date.now()
): { state: WorkspaceData; board: Board } {
  const trimmedTitle = options.title?.trim() || `無題のボード ${state.boards.length + 1}`;
  const board: Board = {
    id: createId('brd'),
    title: trimmedTitle,
    folderId: options.folderId ?? null,
    paperStyle: options.paperStyle ?? 'grid',
    elements: [],
    createdAt: now,
    updatedAt: now,
  };
  return {
    state: {
      ...state,
      boards: [board, ...state.boards],
      activeBoardId: board.id,
    },
    board,
  };
}

export function renameBoard(
  state: WorkspaceData,
  boardId: string,
  title: string,
  now = Date.now()
): WorkspaceData {
  const trimmed = title.trim();
  if (!trimmed) return state;
  return {
    ...state,
    boards: state.boards.map((b) =>
      b.id === boardId ? { ...b, title: trimmed, updatedAt: now } : b
    ),
  };
}

export function moveBoardToFolder(
  state: WorkspaceData,
  boardId: string,
  folderId: string | null,
  now = Date.now()
): WorkspaceData {
  return {
    ...state,
    boards: state.boards.map((b) =>
      b.id === boardId ? { ...b, folderId, updatedAt: now } : b
    ),
  };
}

export function duplicateBoard(
  state: WorkspaceData,
  boardId: string,
  now = Date.now()
): { state: WorkspaceData; board: Board | null } {
  const source = state.boards.find((b) => b.id === boardId);
  if (!source) return { state, board: null };
  const copy: Board = {
    ...source,
    id: createId('brd'),
    title: `${source.title} (コピー)`,
    elements: source.elements.map((el) => ({ ...el, id: createId('el') })),
    createdAt: now,
    updatedAt: now,
  };
  return {
    state: {
      ...state,
      boards: [copy, ...state.boards],
      activeBoardId: copy.id,
    },
    board: copy,
  };
}

export function deleteBoard(
  state: WorkspaceData,
  boardId: string,
  now = Date.now()
): WorkspaceData {
  const remaining = state.boards.filter((b) => b.id !== boardId);
  if (remaining.length === 0) {
    const fallback: Board = {
      id: createId('brd'),
      title: '新しいボード',
      folderId: null,
      paperStyle: 'grid',
      elements: [],
      createdAt: now,
      updatedAt: now,
    };
    return {
      ...state,
      boards: [fallback],
      activeBoardId: fallback.id,
    };
  }
  const nextActive =
    state.activeBoardId === boardId ? remaining[0].id : state.activeBoardId;
  return {
    ...state,
    boards: remaining,
    activeBoardId: nextActive,
  };
}

export function updateBoardElements(
  state: WorkspaceData,
  boardId: string,
  elements: BoardElement[],
  now = Date.now()
): WorkspaceData {
  return {
    ...state,
    boards: state.boards.map((b) =>
      b.id === boardId ? { ...b, elements, updatedAt: now } : b
    ),
  };
}

export function updateBoardPaperStyle(
  state: WorkspaceData,
  boardId: string,
  paperStyle: PaperStyle,
  now = Date.now()
): WorkspaceData {
  return {
    ...state,
    boards: state.boards.map((b) =>
      b.id === boardId ? { ...b, paperStyle, updatedAt: now } : b
    ),
  };
}

export function filterBoards(
  boards: Board[],
  options: { folderFilter: 'all' | 'uncategorized' | string; query: string }
): Board[] {
  const q = options.query.trim().toLowerCase();
  return boards.filter((b) => {
    if (options.folderFilter === 'uncategorized') {
      if (b.folderId !== null) return false;
    } else if (options.folderFilter !== 'all') {
      if (b.folderId !== options.folderFilter) return false;
    }
    if (!q) return true;
    return b.title.toLowerCase().includes(q);
  });
}
