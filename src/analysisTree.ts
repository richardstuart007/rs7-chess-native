//==============================================================================================
//  1) DESCRIPTION
//    analysisTree — a game's moves as a tree: the main line (the moves played) and the variations
//    tried from it. Copied from rs7-chess src/lib/analysisTree.ts
//    (PLAN_move-pieces-analyse-variations A1).
//
//    Exports:
//      MoveNode / AnalysisTree — one move, and the whole tree
//      buildTree             — the tree of a game's main line
//      addBranch             — a move under a node (the existing one when already there)
//      addPvBranch           — a whole engine line under a node
//      getPath               — the moves from the start to a node
//      findMainLineAncestor  — the main-line move a variation starts from
//      collectNodesFromMove  — every node, variations included, from a move number on
//      isOnMainLine          — whether a node is a move of the game
//      getMainLineIndex      — a main-line node's index (its gev_ply), −1 for a variation
//      getMoveNumberAndColor — a ply's move number and side
//      getCurrentMoveLabel   — '16.Ng6' / '16...Ng6', 'Starting position' at the start
//
//  2) NOTES
//    The tree lives in the screen's state only, never stored: variations go when the game is
//    left (D3, as rs7-chess). addBranch / addPvBranch change the tree in place; the caller sets
//    its state to a copy ({ ...tree }) so the screen redraws.
//
//    Differences from rs7-chess: a node holds no evaluation (the app reads them from the game's
//    tgev rows and the FEN store when it draws). Not copied: replayToNode (each node has its full FEN, so nothing needs replaying).
//
//  3) CHANGE HISTORY
//    2026-12-30 — new: copied from rs7-chess (PLAN_move-pieces-analyse-variations A1)
//    2026-12-31 — collectNodesFromMove, from rs7-chess (PLAN_games-analysis-app X6)
//==============================================================================================

import { Chess } from 'chess.js'
import { write_logging } from 'rs7-shared-native/write_logging'

export type MoveNode = {
  id: string
  san: string
  from: string
  to: string
  fen: string
  fenBefore: string
  parent: MoveNode | null
  children: MoveNode[]
  isMainLine: boolean
}

export type AnalysisTree = {
  root: MoveNode
  mainLine: MoveNode[]
}

//
//  Makes each variation move's id unique
//
let branchCounter = 0

//----------------------------------------------------------------------------------
//  buildTree — the tree of a parsed game
//  Params:  history — the game's moves: san, from, to
//           fens    — index 0 = the start position, n = after the n-th move
//  Returns: the tree: root (the start position, san '') and the main-line nodes
//----------------------------------------------------------------------------------
export function buildTree(history: { san: string; from: string; to: string }[], fens: string[]): AnalysisTree {
  const root: MoveNode = {
    id: 'root',
    san: '',
    from: '',
    to: '',
    fen: fens[0],
    fenBefore: fens[0],
    parent: null,
    children: [],
    isMainLine: true
  }
  const mainLine: MoveNode[] = []
  let prev = root
  for (let i = 0; i < history.length; i++) {
    const node: MoveNode = {
      id: `main-${i}`,
      san: history[i].san,
      from: history[i].from,
      to: history[i].to,
      fen: fens[i + 1],
      fenBefore: fens[i],
      parent: prev,
      children: [],
      isMainLine: true
    }
    prev.children.push(node)
    mainLine.push(node)
    prev = node
  }
  const tree: AnalysisTree = { root, mainLine }
  return tree
}

//----------------------------------------------------------------------------------
//  addBranch — adds a move under a node, or returns the child already there for that move
//  Params:  parent — the node the move is played from
//           san    — the move, in SAN
//           from   — its origin square
//           to     — its destination square
//           fen    — the resulting FEN
//  Returns: the new or existing child
//----------------------------------------------------------------------------------
export function addBranch(parent: MoveNode, san: string, from: string, to: string, fen: string): MoveNode {
  const existing = parent.children.find(child => child.san === san)
  if (existing !== undefined) return existing
  const node: MoveNode = {
    id: `var-${branchCounter++}`,
    san,
    from,
    to,
    fen,
    fenBefore: parent.fen,
    parent,
    children: [],
    isMainLine: false
  }
  parent.children.push(node)
  return node
}

//----------------------------------------------------------------------------------
//  addPvBranch — adds a whole engine line as a chain of nodes
//  Params:  parent   — the node the line starts from
//           lineSans — the line's moves, in SAN
//  Returns: the nodes of the line, in play order; [] when there is no line or its first move
//           can't be played (rs7-chess returns the first node only)
//----------------------------------------------------------------------------------
export function addPvBranch(parent: MoveNode, lineSans: string[]): MoveNode[] {
  const nodes: MoveNode[] = []
  try {
    const chess = new Chess(parent.fen)
    let current = parent
    for (const san of lineSans) {
      const move = chess.move(san)
      current = addBranch(current, move.san, move.from, move.to, chess.fen())
      nodes.push(current)
    }
  } catch (error) {
    write_logging({
      lg_caller: 'analysisTree',
      lg_functionname: 'addPvBranch',
      lg_msg: 'Engine line not played out in full: ' + (error as Error).message,
      lg_severity: 'W'
    })
  }
  return nodes
}

//----------------------------------------------------------------------------------
//  getPath — the moves from the start to a node
//  Params:  node — the node to walk back from
//  Returns: the nodes in play order, the root left out (so its length is the node's 1-indexed ply)
//----------------------------------------------------------------------------------
export function getPath(node: MoveNode): MoveNode[] {
  const path: MoveNode[] = []
  let current: MoveNode | null = node
  while (current !== null && current.san !== '') {
    path.unshift(current)
    current = current.parent
  }
  return path
}

//----------------------------------------------------------------------------------
//  findMainLineAncestor — the closest main-line node at or above a node
//  Params:  node — the node to start from
//  Returns: that node (the root when the variation starts at the first move)
//----------------------------------------------------------------------------------
export function findMainLineAncestor(node: MoveNode): MoveNode {
  let current: MoveNode | null = node
  while (current !== null && !current.isMainLine) current = current.parent
  const ancestor = current ?? node
  return ancestor
}

//----------------------------------------------------------------------------------
//  isOnMainLine — whether a node is a move of the game
//  Params:  node — the node; null (the start position) counts as on the main line
//  Returns: true on the main line
//----------------------------------------------------------------------------------
export function isOnMainLine(node: MoveNode | null): boolean {
  let current: MoveNode | null = node
  while (current !== null) {
    if (!current.isMainLine) return false
    current = current.parent
  }
  return true
}

//----------------------------------------------------------------------------------
//  getMainLineIndex — a node's index in the main line
//  Params:  node — the node
//           tree — the tree
//  Returns: the index (its gev_ply), or −1 when it is not on the main line
//----------------------------------------------------------------------------------
export function getMainLineIndex(node: MoveNode, tree: AnalysisTree): number {
  const index = tree.mainLine.indexOf(node)
  return index
}

//----------------------------------------------------------------------------------
//  collectNodesFromMove — walks the whole tree (main line and every variation)
//  Params:  root    — the tree's root node
//           minMove — the lowest full-move number to include
//  Returns: every node from that move number on
//----------------------------------------------------------------------------------
export function collectNodesFromMove(root: MoveNode, minMove: number): MoveNode[] {
  const result: MoveNode[] = []
  //----------------------------------------------------------------------------------------------
  //  walk — visits a node and its children, adding those from minMove on to result
  //  Params:  node — the node
  //           ply  — its 1-indexed ply (0 for the root)
  //----------------------------------------------------------------------------------------------
  function walk(node: MoveNode, ply: number): void {
    if (ply > 0 && getMoveNumberAndColor(ply).moveNumber >= minMove) result.push(node)
    for (const child of node.children) walk(child, ply + 1)
  }
  walk(root, 0)
  return result
}

//----------------------------------------------------------------------------------
//  getMoveNumberAndColor — a ply's full move number and side
//  Params:  ply — 1-indexed (1 = White's first move, 2 = Black's first move)
//  Returns: moveNumber, and isWhite (true for White's move)
//----------------------------------------------------------------------------------
export function getMoveNumberAndColor(ply: number): { moveNumber: number; isWhite: boolean } {
  const moveNumber = Math.floor((ply - 1) / 2) + 1
  const isWhite = (ply - 1) % 2 === 0
  const numberAndColor = { moveNumber, isWhite }
  return numberAndColor
}

//----------------------------------------------------------------------------------
//  getCurrentMoveLabel — the position on the board, named by the move into it
//  Params:  currentNode — the node on the board, or null at the start
//           currentPly  — its 1-indexed ply
//  Returns: '16.Ng6' / '16...Ng6', or 'Starting position'
//----------------------------------------------------------------------------------
export function getCurrentMoveLabel(currentNode: MoveNode | null, currentPly: number): string {
  if (currentNode === null) return 'Starting position'
  const { moveNumber, isWhite } = getMoveNumberAndColor(currentPly)
  const dots = isWhite ? '.' : '...'
  const label = `${moveNumber}${dots}${currentNode.san}`
  return label
}
