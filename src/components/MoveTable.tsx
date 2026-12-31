//==============================================================================================
//  1) DESCRIPTION
//    MoveTable — Game review's Moves tab: rs7-chess MoveTree_shared's move table. Columns # /
//    White / Eval / Black / Eval, one row per move number, and under a row each variation tried
//    there as an indented line of moves; tap a move to show the board at it. Scrolls inside its
//    own box and keeps the current move in view.
//
//    Parameters:
//      tree             — the game's moves and variations (analysisTree.ts)
//      plyReviews       — every move of the game with its analysis (buildPlyReviews)
//      poseEvals        — the FEN store's scores, for the variations' moves
//      firstAnalysedPly — moves before this ply are shown without analysis (the run starts at
//                         ANALYSIS_FROM_MOVE)
//      moveCounts       — node id → how often the player's games went on with that move from there
//      currentNode      — the move on the board, null for the start position
//      onSelectNode     — called with the move tapped
//
//  2) NOTES
//    As rs7-chess: the move text is coloured by its badge (CLASSIFICATION_TEXT_COLORS; not
//    analysed MOVE_UNANALYSED_COLOR) with ?? / ? / ?! after it; the Eval cell is formatCp of the
//    position after the move (red below 0) and the depth in brackets; the current move has a
//    MOVE_ACTIVE_COLOR background. A move with a score but no badge (scored in the FEN store, the
//    position before it not) shows its Eval only.
//
//    A move played more than once from its position has the number of times after it, in grey:
//    'Nf3 (12)', in variations too, as rs7-chess.
//
//    A variation shows its first line only: a variation tried inside a variation is not listed,
//    as rs7-chess. Unlike rs7-chess, a variation from the game's last position is listed (under
//    the last row).
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: Game review Moves tab (PLAN_analysis-start-move)
//    2026-12-26 — row height from MOVE_TABLE_ROW_HEIGHT (PLAN_phone-test-1-0-10)
//    2026-12-30 — variations; tree, poseEvals, currentNode and onSelectNode replace currentPly
//                 and onSelectPly (PLAN_move-pieces-analyse-variations A5, B6)
//    2026-12-31 — moveCounts (PLAN_games-analysis-app X6)
//==============================================================================================

import { useEffect, useRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native'

import { findMainLineAncestor, getMainLineIndex, getMoveNumberAndColor, type AnalysisTree, type MoveNode } from '@/analysisTree'
import {
  APP_FONTS,
  CLASSIFICATION_TEXT_COLORS,
  EVAL_DEPTH_COLOR,
  EVAL_NEGATIVE_COLOR,
  EVAL_POSITIVE_COLOR,
  MOVE_ACTIVE_COLOR,
  MOVE_ANNOTATION_COLOR,
  MOVE_TABLE_ROW_HEIGHT,
  MOVE_UNANALYSED_COLOR,
  VARIATION_COLORS
} from '@/constants'
import { truncateFen } from '@/fen'
import { formatCp } from '@/formatCp'
import type { PlyReview } from '@/moveReview'
import type { MoveClassification, PoseEvals } from '@/types'

//
//  Space kept above the current move's row when the list scrolls to it
//
const SCROLL_MARGIN = 40

type MoveCell = {
  node: MoveNode
  moveText: string
  annotation: string
  countText: string
  textColor: string
  isActive: boolean
  evalText: string
  depthText: string
  evalColor: string
}

type MoveRow = {
  moveNumber: number
  numberText: string
  white: MoveCell
  black: MoveCell | null
  variations: VariationLine[]
}

type VariationMove = {
  cell: MoveCell
  numberText: string
}

type VariationLine = {
  key: string
  moves: VariationMove[]
}

type Props = {
  tree: AnalysisTree
  plyReviews: PlyReview[]
  poseEvals: PoseEvals
  firstAnalysedPly: number
  moveCounts: Record<string, number>
  currentNode: MoveNode | null
  onSelectNode: (node: MoveNode) => void
}

export default function MoveTable(props: Props) {
  const { tree, plyReviews, poseEvals, firstAnalysedPly, moveCounts, currentNode, onSelectNode } = props
  const scrollRef = useRef<ScrollViewInstance>(null)
  const rowYsRef = useRef<Record<number, number>>({})

  //
  //  The row in view: the current move's, or for a variation the main-line move it starts from
  //
  const mainLinePly = currentNode === null ? -1 : getMainLineIndex(findMainLineAncestor(currentNode), tree)

  //
  //  Keep that row in view when the board moves
  //
  useEffect(() => {
    if (mainLinePly < 0) return
    const rowY = rowYsRef.current[Math.floor(mainLinePly / 2)]
    if (rowY === undefined) return
    scrollRef.current?.scrollTo({ y: Math.max(0, rowY - SCROLL_MARGIN), animated: true })
  }, [mainLinePly])

  //----------------------------------------------------------------------------------------------
  //  recordRowY — remembers where a row sits, so the list can scroll to it
  //  Params:  rowIndex — the row (move number − 1)
  //           y        — the row's top in the list
  //----------------------------------------------------------------------------------------------
  function recordRowY(rowIndex: number, y: number): void {
    rowYsRef.current[rowIndex] = y
  }

  const currentId = currentNode?.id ?? null
  const moveRows = buildMoveRows({ tree, plyReviews, poseEvals, firstAnalysedPly, moveCounts, currentId })

  return (
    <ScrollView ref={scrollRef} style={styles.box}>
      <View style={styles.headRow}>
        <Text style={[styles.head, styles.numberCol]}>#</Text>
        <Text style={[styles.head, styles.moveCol]}>White</Text>
        <Text style={[styles.head, styles.evalCol]}>Eval</Text>
        <Text style={[styles.head, styles.moveCol]}>Black</Text>
        <Text style={[styles.head, styles.evalCol]}>Eval</Text>
      </View>
      {moveRows.map(row => (
        <View key={row.moveNumber} onLayout={event => recordRowY(row.moveNumber - 1, event.nativeEvent.layout.y)}>
          <View style={styles.row}>
            <Text style={[styles.number, styles.numberCol]}>{row.numberText}</Text>
            <MoveCellView cell={row.white} onSelectNode={onSelectNode} />
            <EvalCellView cell={row.white} />
            <MoveCellView cell={row.black} onSelectNode={onSelectNode} />
            <EvalCellView cell={row.black} />
          </View>
          {row.variations.map(variation => (
            <VariationView key={variation.key} variation={variation} onSelectNode={onSelectNode} />
          ))}
        </View>
      ))}
    </ScrollView>
  )
}

//----------------------------------------------------------------------------------------------
//  buildMoveRows — the table's rows, one per move number (White's move, then Black's), each with
//  the variations tried from its positions
//  Params:  tree, plyReviews, poseEvals, firstAnalysedPly, moveCounts — as MoveTable
//           currentId — the id of the move on the board, or null
//  Returns: the rows, ready to show
//----------------------------------------------------------------------------------------------
function buildMoveRows({
  tree,
  plyReviews,
  poseEvals,
  firstAnalysedPly,
  moveCounts,
  currentId
}: {
  tree: AnalysisTree
  plyReviews: PlyReview[]
  poseEvals: PoseEvals
  firstAnalysedPly: number
  moveCounts: Record<string, number>
  currentId: string | null
}): MoveRow[] {
  const { root, mainLine } = tree
  const lastIndex = mainLine.length - 1
  const moveRows: MoveRow[] = []
  for (let index = 0; index < mainLine.length; index += 2) {
    const moveNumber = index / 2 + 1
    const whiteNode = mainLine[index]
    const blackNode = mainLine[index + 1]
    const black = blackNode === undefined ? null : moveCell(blackNode, plyReviews[index + 1], firstAnalysedPly, moveCounts, currentId)
    //
    //  The other moves tried in place of White's move, then in place of Black's; on the last row
    //  also those tried after the game's last move
    //
    const whiteBranches = branchesFrom(mainLine[index - 1] ?? root, index, poseEvals, moveCounts, currentId)
    const blackBranches = branchesFrom(whiteNode, index + 1, poseEvals, moveCounts, currentId)
    const isLastRow = index + 1 >= lastIndex
    const endBranches = isLastRow && blackNode !== undefined ? branchesFrom(blackNode, index + 2, poseEvals, moveCounts, currentId) : []
    moveRows.push({
      moveNumber,
      numberText: `${moveNumber}.`,
      white: moveCell(whiteNode, plyReviews[index], firstAnalysedPly, moveCounts, currentId),
      black,
      variations: [...whiteBranches, ...blackBranches, ...endBranches]
    })
  }
  return moveRows
}

//----------------------------------------------------------------------------------------------
//  branchesFrom — the variations tried from one main-line position
//  Params:  parent    — the main-line move into that position (or the root)
//           startPly  — the 0-indexed ply of the variations' first move
//           poseEvals — the FEN store's scores
//           moveCounts — as MoveTable
//           currentId — the id of the move on the board, or null
//  Returns: one line per variation
//----------------------------------------------------------------------------------------------
function branchesFrom(
  parent: MoveNode,
  startPly: number,
  poseEvals: PoseEvals,
  moveCounts: Record<string, number>,
  currentId: string | null
): VariationLine[] {
  const branches = parent.children.filter(child => !child.isMainLine)
  const variations = branches.map(branch => variationLine(branch, startPly, poseEvals, moveCounts, currentId))
  return variations
}

//----------------------------------------------------------------------------------------------
//  variationLine — one variation's moves, first children only (rs7-chess InlineVariation)
//  Params:  startNode — its first move
//           startPly  — that move's 0-indexed ply
//           poseEvals — the FEN store's scores
//           moveCounts — as MoveTable
//           currentId — the id of the move on the board, or null
//  Returns: the line: White's moves numbered '12.', a first move by Black '12...'
//----------------------------------------------------------------------------------------------
function variationLine(
  startNode: MoveNode,
  startPly: number,
  poseEvals: PoseEvals,
  moveCounts: Record<string, number>,
  currentId: string | null
): VariationLine {
  const moves: VariationMove[] = []
  let node: MoveNode | undefined = startNode
  let ply = startPly
  while (node !== undefined) {
    const { moveNumber, isWhite } = getMoveNumberAndColor(ply + 1)
    const blackNumberText = ply === startPly ? `${moveNumber}...` : ''
    const numberText = isWhite ? `${moveNumber}.` : blackNumberText
    const poseEval = poseEvals[truncateFen(node.fen)]
    const cell: MoveCell = {
      node,
      moveText: node.san,
      annotation: '',
      countText: moveCountText(moveCounts[node.id]),
      textColor: VARIATION_COLORS.text,
      isActive: node.id === currentId,
      ...evalTexts(poseEval?.pose_cp ?? null, poseEval?.pose_depth ?? null)
    }
    moves.push({ cell, numberText })
    node = node.children[0]
    ply++
  }
  const variation: VariationLine = { key: startNode.id, moves }
  return variation
}

//----------------------------------------------------------------------------------------------
//  moveCell — one main-line move's text, colours and Eval, as rs7-chess's MoveBadge and EvalCell
//  Params:  node             — the move
//           plyReview        — its analysis
//           firstAnalysedPly — a move before this is shown without analysis
//           moveCounts       — as MoveTable
//           currentId        — the id of the move on the board, or null
//  Returns: the cell
//----------------------------------------------------------------------------------------------
function moveCell(
  node: MoveNode,
  plyReview: PlyReview,
  firstAnalysedPly: number,
  moveCounts: Record<string, number>,
  currentId: string | null
): MoveCell {
  const isAnalysed = plyReview.ply.gev_ply >= firstAnalysedPly && plyReview.gev_cp !== null
  const classification = isAnalysed ? plyReview.classification : null
  const textColor = classification === null ? MOVE_UNANALYSED_COLOR : (CLASSIFICATION_TEXT_COLORS[classification] ?? MOVE_UNANALYSED_COLOR)
  const gev_cp = isAnalysed ? plyReview.gev_cp : null
  const cell: MoveCell = {
    node,
    moveText: node.san,
    annotation: annotationSymbol(classification),
    countText: moveCountText(moveCounts[node.id]),
    textColor,
    isActive: node.id === currentId,
    ...evalTexts(gev_cp, plyReview.gev_depth)
  }
  return cell
}

//----------------------------------------------------------------------------------------------
//  evalTexts — a score, its depth and its colour, ready to show
//  Params:  cp    — the score from White's side, or null when there is none
//           depth — its depth, or null
//  Returns: evalText and depthText ('' when there is no score) and evalColor (red below 0)
//----------------------------------------------------------------------------------------------
function evalTexts(cp: number | null, depth: number | null): { evalText: string; depthText: string; evalColor: string } {
  const evalText = cp === null ? '' : formatCp(cp)
  const depthText = cp === null || depth === null ? '' : ` (${depth})`
  const evalColor = cp !== null && cp < 0 ? EVAL_NEGATIVE_COLOR : EVAL_POSITIVE_COLOR
  const texts = { evalText, depthText, evalColor }
  return texts
}

//----------------------------------------------------------------------------------------------
//  moveCountText — how often a move was played, as shown after it
//  Params:  count — the number of times, undefined when none
//  Returns: ' (12)', or '' for a move played once or never
//----------------------------------------------------------------------------------------------
function moveCountText(count: number | undefined): string {
  const text = count !== undefined && count > 1 ? ` (${count})` : ''
  return text
}

//----------------------------------------------------------------------------------------------
//  annotationSymbol — ?? / ? / ?! for a blunder / mistake / inaccuracy (rs7-chess)
//  Params:  classification — the move's badge, or null
//  Returns: the symbol, or ''
//----------------------------------------------------------------------------------------------
function annotationSymbol(classification: MoveClassification | null): string {
  if (classification === 'blunder') return '??'
  if (classification === 'mistake') return '?'
  if (classification === 'inaccuracy') return '?!'
  return ''
}

//----------------------------------------------------------------------------------------------
//  MoveCellView — one move, tappable; blank when there is no move (White's last move)
//  Params:  cell         — the cell, or null
//           onSelectNode — called with the move
//----------------------------------------------------------------------------------------------
function MoveCellView({ cell, onSelectNode }: { cell: MoveCell | null; onSelectNode: (node: MoveNode) => void }) {
  if (cell === null) return <View style={styles.moveCol} />
  const cellStyle = cell.isActive ? [styles.moveCol, styles.moveCell, styles.activeCell] : [styles.moveCol, styles.moveCell]
  const moveTextStyle = [styles.move, { color: cell.textColor }]

  return (
    <Pressable onPress={() => onSelectNode(cell.node)} style={cellStyle} accessibilityRole='button'>
      <Text style={moveTextStyle}>
        {cell.moveText}
        <Text style={styles.annotation}>{cell.annotation}</Text>
        <Text style={styles.count}>{cell.countText}</Text>
      </Text>
    </Pressable>
  )
}

//----------------------------------------------------------------------------------------------
//  EvalCellView — one move's score and depth; blank when not analysed
//  Params:  cell — the cell, or null
//----------------------------------------------------------------------------------------------
function EvalCellView({ cell }: { cell: MoveCell | null }) {
  const evalText = cell?.evalText ?? ''
  const depthText = cell?.depthText ?? ''
  const evalStyle = [styles.eval, { color: cell?.evalColor ?? EVAL_POSITIVE_COLOR }]

  return (
    <Text style={[styles.evalCol, evalStyle]}>
      {evalText}
      <Text style={styles.depth}>{depthText}</Text>
    </Text>
  )
}

//----------------------------------------------------------------------------------------------
//  VariationView — one variation, an indented line of tappable moves that wraps
//  Params:  variation    — the line
//           onSelectNode — called with the move tapped
//----------------------------------------------------------------------------------------------
function VariationView({ variation, onSelectNode }: { variation: VariationLine; onSelectNode: (node: MoveNode) => void }) {
  const moves = variation.moves.map(({ cell, numberText }) => ({
    cell,
    numberText,
    showNumber: numberText !== '',
    showEval: cell.evalText !== '',
    cellStyle: cell.isActive ? [styles.variationCell, styles.activeCell] : styles.variationCell,
    moveTextStyle: [styles.variationMove, { color: cell.textColor }],
    evalStyle: [styles.variationEval, { color: cell.evalColor }]
  }))

  return (
    <View style={styles.variation}>
      {moves.map(move => (
        <View key={move.cell.node.id} style={styles.variationItem}>
          {move.showNumber && <Text style={styles.variationNumber}>{move.numberText}</Text>}
          <Pressable onPress={() => onSelectNode(move.cell.node)} style={move.cellStyle} accessibilityRole='button'>
            <Text style={move.moveTextStyle}>
              {move.cell.moveText}
              <Text style={styles.count}>{move.cell.countText}</Text>
            </Text>
          </Pressable>
          {move.showEval && (
            <Text style={move.evalStyle}>
              {move.cell.evalText}
              <Text style={styles.depth}>{move.cell.depthText}</Text>
            </Text>
          )}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flex: 1 },
  headRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#e5e7eb', paddingBottom: 4 },
  head: { fontFamily: APP_FONTS.bold, fontSize: 13, color: EVAL_DEPTH_COLOR },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#f9fafb', minHeight: MOVE_TABLE_ROW_HEIGHT },
  numberCol: { flex: 0.6 },
  moveCol: { flex: 1.2 },
  evalCol: { flex: 1.4 },
  number: { fontFamily: APP_FONTS.regular, fontSize: 14, color: EVAL_DEPTH_COLOR },
  moveCell: { paddingVertical: 4, paddingHorizontal: 4, borderRadius: 4 },
  activeCell: { backgroundColor: MOVE_ACTIVE_COLOR },
  move: { fontFamily: APP_FONTS.bold, fontSize: 15 },
  annotation: { color: MOVE_ANNOTATION_COLOR, fontSize: 12 },
  count: { fontFamily: APP_FONTS.regular, fontSize: 12, color: EVAL_DEPTH_COLOR },
  eval: { fontFamily: APP_FONTS.regular, fontSize: 13 },
  depth: { color: EVAL_DEPTH_COLOR },
  variation: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 2,
    marginLeft: 16,
    marginVertical: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderLeftWidth: 2,
    borderLeftColor: VARIATION_COLORS.border,
    backgroundColor: VARIATION_COLORS.background
  },
  variationItem: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  variationNumber: { fontFamily: APP_FONTS.regular, fontSize: 12, color: EVAL_DEPTH_COLOR },
  variationCell: { paddingVertical: 4, paddingHorizontal: 4, borderRadius: 4 },
  variationMove: { fontFamily: APP_FONTS.bold, fontSize: 14 },
  variationEval: { fontFamily: APP_FONTS.regular, fontSize: 12 }
})
