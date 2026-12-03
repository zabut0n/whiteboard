import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFolder,
  createBoard,
  createSeedWorkspace,
  deleteBoard,
  deleteFolder,
  duplicateBoard,
  filterBoards,
  moveBoardToFolder,
  renameBoard,
  renameFolder,
} from './boardStore';

test('seed workspace includes folders, boards, and a valid activeBoardId', () => {
  const seed = createSeedWorkspace(1000);
  assert.ok(seed.folders.length >= 2);
  assert.ok(seed.boards.length >= 3);
  assert.ok(seed.boards.some((b) => b.id === seed.activeBoardId));
});

test('folder lifecycle: add, rename, and delete moves boards to uncategorized', () => {
  let state = createSeedWorkspace(1000);
  const added = addFolder(state, '  数学テスト  ', 2000);
  assert.ok(added.folder);
  assert.equal(added.folder.name, '数学テスト');
  state = added.state;

  // Empty folder name is rejected cleanly
  const rejected = addFolder(state, '   ', 2001);
  assert.equal(rejected.folder, null);
  assert.equal(rejected.state.folders.length, state.folders.length);

  state = renameFolder(state, added.folder.id, '数学・幾何');
  assert.equal(
    state.folders.find((f) => f.id === added.folder?.id)?.name,
    '数学・幾何'
  );

  const created = createBoard(
    state,
    { title: '三角形の合同', folderId: added.folder.id },
    2500
  );
  state = created.state;
  assert.equal(created.board.folderId, added.folder.id);

  // Deleting folder preserves board in uncategorized (folderId: null)
  state = deleteFolder(state, added.folder.id, 3000);
  assert.equal(
    state.folders.some((f) => f.id === added.folder?.id),
    false
  );
  const movedBoard = state.boards.find((b) => b.id === created.board.id);
  assert.ok(movedBoard);
  assert.equal(movedBoard.folderId, null);
});

test('board lifecycle: create, rename, move, duplicate, filter, and delete', () => {
  let state = createSeedWorkspace(1000);
  const targetFolderId = state.folders[1].id;

  const created = createBoard(state, { title: '新規ボード', folderId: null }, 2000);
  state = created.state;
  assert.equal(state.activeBoardId, created.board.id);

  state = renameBoard(state, created.board.id, '企画ブレスト', 2100);
  assert.equal(
    state.boards.find((b) => b.id === created.board.id)?.title,
    '企画ブレスト'
  );

  state = moveBoardToFolder(state, created.board.id, targetFolderId, 2200);
  assert.equal(
    state.boards.find((b) => b.id === created.board.id)?.folderId,
    targetFolderId
  );

  const dup = duplicateBoard(state, created.board.id, 2300);
  assert.ok(dup.board);
  state = dup.state;
  assert.equal(dup.board.title, '企画ブレスト (コピー)');
  assert.equal(state.activeBoardId, dup.board.id);

  const filteredByFolder = filterBoards(state.boards, {
    folderFilter: targetFolderId,
    query: 'ブレスト',
  });
  assert.equal(filteredByFolder.length, 2);

  // Deleting active board switches activeBoardId to another valid board
  state = deleteBoard(state, dup.board.id, 2400);
  assert.ok(state.boards.some((b) => b.id === state.activeBoardId));

  // Deleting all boards keeps a fallback empty board so workspace is never broken
  for (const b of [...state.boards]) {
    state = deleteBoard(state, b.id, 2500);
  }
  assert.equal(state.boards.length, 1);
  assert.equal(state.activeBoardId, state.boards[0].id);
});
