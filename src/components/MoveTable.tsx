//==============================================================================================
//  1) DESCRIPTION
//    MoveTable — Game review's Moves tab: rs7-chess MoveTree_shared's move table, main line only
//    (PLAN_analysis-start-move L1). Columns # / White / Eval / Black / Eval, one row per move
//    number; tap a move to show the board at it. Scrolls inside its own box and keeps the
//    current move in view.
//
//    Parameters:
//      plyReviews       — every move of the game with its analysis (buildPlyReviews)
//      firstAnalysedPly — moves before this ply are shown without analysis (the run starts at
//                         ANALYSIS_FROM_MOVE)
//      currentPly       — the move on the board (gev_ply), −1 for the start position
//      onSelectPly      — called with the gev_ply tapped
//
//  2) NOTES
//    As rs7-chess: the move text is coloured by its badge (CLASSIFICATION_TEXT_COLORS; not
//    analysed MOVE_UNANALYSED_COLOR) with ?? / ? / ?! after it; the Eval cell is formatCp of the
//    position after the move (red below 0) and the depth in brackets; the current move has a
//    MOVE_ACTIVE_COLOR background.
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: Game review Moves tab (PLAN_analysis-start-move)
//    2026-12-26 — row height from MOVE_TABLE_ROW_HEIGHT (PLAN_phone-test-1-0-10)
//==============================================================================================

import { useEffect, useRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native'

import {
  APP_FONTS,
  CLASSIFICATION_TEXT_COLORS,
  EVAL_DEPTH_COLOR,
  EVAL_NEGATIVE_COLOR,
  EVAL_POSITIVE_COLOR,
  MOVE_ACTIVE_COLOR,
  MOVE_ANNOTATION_COLOR,
  MOVE_TABLE_ROW_HEIGHT,
  MOVE_UNANALYSED_COLOR
} from '@/constants'
import { formatCp } from '@/formatCp'
import type { PlyReview } from '@/moveReview'
import type { MoveClassification } from '@/types'

//
//  Space kept above the current move's row when the list scrolls to it
//
const SCROLL_MARGIN = 40

type MoveCell = {
  gev_ply: number
  moveText: string
  annotation: string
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
}

type Props = {
  plyReviews: PlyReview[]
  firstAnalysedPly: number
  currentPly: number
  onSelectPly: (gev_ply: number) => void
}

export default function MoveTable(props: Props) {
  const { plyReviews, firstAnalysedPly, currentPly, onSelectPly } = props
  const scrollRef = useRef<ScrollViewInstance>(null)
  const rowYsRef = useRef<Record<number, number>>({})

  //
  //  Keep the current move's row in view when the board moves
  //
  useEffect(() => {
    if (currentPly < 0) return
    const rowY = rowYsRef.current[Math.floor(currentPly / 2)]
    if (rowY === undefined) return
    scrollRef.current?.scrollTo({ y: Math.max(0, rowY - SCROLL_MARGIN), animated: true })
  }, [currentPly])

  //----------------------------------------------------------------------------------------------
  //  recordRowY — remembers where a row sits, so the list can scroll to it
  //  Params:  rowIndex — the row (move number − 1)
  //           y        — the row's top in the list
  //----------------------------------------------------------------------------------------------
  function recordRowY(rowIndex: number, y: number): void {
    rowYsRef.current[rowIndex] = y
  }

  const moveRows = buildMoveRows(plyReviews, firstAnalysedPly, currentPly)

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
        <View key={row.moveNumber} style={styles.row} onLayout={event => recordRowY(row.moveNumber - 1, event.nativeEvent.layout.y)}>
          <Text style={[styles.number, styles.numberCol]}>{row.numberText}</Text>
          <MoveCellView cell={row.white} onSelectPly={onSelectPly} />
          <EvalCellView cell={row.white} />
          <MoveCellView cell={row.black} onSelectPly={onSelectPly} />
          <EvalCellView cell={row.black} />
        </View>
      ))}
    </ScrollView>
  )
}

//----------------------------------------------------------------------------------------------
//  buildMoveRows — the table's rows, one per move number (White's move, then Black's)
//  Params:  plyReviews       — every move with its analysis
//           firstAnalysedPly — moves before this are shown without analysis
//           currentPly       — the move on the board
//  Returns: the rows, ready to show
//----------------------------------------------------------------------------------------------
function buildMoveRows(plyReviews: PlyReview[], firstAnalysedPly: number, currentPly: number): MoveRow[] {
  const moveRows: MoveRow[] = []
  for (let index = 0; index < plyReviews.length; index += 2) {
    const moveNumber = index / 2 + 1
    const blackReview = plyReviews[index + 1]
    const black = blackReview === undefined ? null : moveCell(blackReview, firstAnalysedPly, currentPly)
    moveRows.push({
      moveNumber,
      numberText: `${moveNumber}.`,
      white: moveCell(plyReviews[index], firstAnalysedPly, currentPly),
      black
    })
  }
  return moveRows
}

//----------------------------------------------------------------------------------------------
//  moveCell — one move's text, colours and Eval, as rs7-chess's MoveBadge and EvalCell
//  Params:  plyReview        — the move and its analysis
//           firstAnalysedPly — a move before this is shown without analysis
//           currentPly       — the move on the board
//  Returns: the cell
//----------------------------------------------------------------------------------------------
function moveCell(plyReview: PlyReview, firstAnalysedPly: number, currentPly: number): MoveCell {
  const gev_ply = plyReview.ply.gev_ply
  const isAnalysed = gev_ply >= firstAnalysedPly && plyReview.classification !== null && plyReview.gev_cp !== null
  const classification = isAnalysed ? plyReview.classification : null
  const textColor = classification === null ? MOVE_UNANALYSED_COLOR : (CLASSIFICATION_TEXT_COLORS[classification] ?? MOVE_UNANALYSED_COLOR)
  const gev_cp = isAnalysed ? plyReview.gev_cp : null
  const evalText = gev_cp === null ? '' : formatCp(gev_cp)
  const depthText = gev_cp === null || plyReview.gev_depth === null ? '' : ` (${plyReview.gev_depth})`
  const evalColor = gev_cp !== null && gev_cp < 0 ? EVAL_NEGATIVE_COLOR : EVAL_POSITIVE_COLOR
  const cell: MoveCell = {
    gev_ply,
    moveText: plyReview.ply.gev_san,
    annotation: annotationSymbol(classification),
    textColor,
    isActive: gev_ply === currentPly,
    evalText,
    depthText,
    evalColor
  }
  return cell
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
//  Params:  cell        — the cell, or null
//           onSelectPly — called with the move's gev_ply
//----------------------------------------------------------------------------------------------
function MoveCellView({ cell, onSelectPly }: { cell: MoveCell | null; onSelectPly: (gev_ply: number) => void }) {
  if (cell === null) return <View style={styles.moveCol} />
  const cellStyle = cell.isActive ? [styles.moveCol, styles.moveCell, styles.activeCell] : [styles.moveCol, styles.moveCell]
  const moveTextStyle = [styles.move, { color: cell.textColor }]

  return (
    <Pressable onPress={() => onSelectPly(cell.gev_ply)} style={cellStyle} accessibilityRole='button'>
      <Text style={moveTextStyle}>
        {cell.moveText}
        <Text style={styles.annotation}>{cell.annotation}</Text>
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
  eval: { fontFamily: APP_FONTS.regular, fontSize: 13 },
  depth: { color: EVAL_DEPTH_COLOR }
})
