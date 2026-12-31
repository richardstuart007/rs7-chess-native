//==============================================================================================
//  1) DESCRIPTION
//    GameReviewScreen — "Game review": one game from the Games list on the react-native-chessboardjs
//    board, in one of three layouts by device (useIsTablet, PLAN_phone-test-1-0-11), each made of
//    GameBoardColumn (bars, board), MoveTable and GameTabs:
//      phone          — full-width board; no controls or move line (moves are tapped in the Moves
//                       table) and no Flip; tabs Moves / Analysis / Position; the opening and
//                       game info lines top the Analysis tab
//      tablet upright — rs7-chess's analysis board column (PLAN_analysis-board): opening line,
//                       bars, board (at most GAME_BOARD_SIZE, as rs7-chess), eval line, info
//                       line, ⏮ ◀ ▶ ⏭ Flip, move line; the Moves table always on its right
//                       (as rs7-chess); the Analysis / Position tabs below
//      tablet sideways — that column, the Moves table, then the tabs, side by side
//
//    Parameters (route params, from the Games list):
//      gdid — the game (gd_gdid)
//
//  2) NOTES
//    Pieces can be dragged, as rs7-chess: a move other than the game's own starts a variation
//    (analysisTree.ts), as does tapping an engine line. "Variation" and Return to main line show
//    while the board is off the game's moves. Variations go when the screen is left (D3). A pawn
//    dragged to the last rank becomes a queen. No hand-drawn arrows. The board starts on the start
//    position, turned so the player's own side is at the bottom; on a tablet Flip turns it round
//    (and swaps the player bars). The move just played has its from / to squares coloured
//    LAST_MOVE_SQUARE_COLOR, its to-square in its badge colour when it is a blunder / mistake /
//    inaccuracy (as rs7-chess). The board column stays fixed; the tab's content scrolls in the
//    space left; sideways the board is sized to the height. Moves (MoveTable, tap a move to show
//    it), Analysis (GameAnalysisPanel: Depth and Threads, both remembered on the phone) and
//    Position (PositionAnalysisPanel: the position on the board with several engine lines).
//    Analysis is kept in tgev_game_evals, as rs7-chess; a run starts at ANALYSIS_FROM_MOVE and skips
//    rows saved at the chosen depth or deeper. A Position Analysis replaces the score of the
//    position it analysed, whatever its depth, and the next move's when deeper. Every position analysed is also kept in the FEN store
//    (chessdb.ts), for any game or variation that reaches it; the scores shown are the deeper of
//    the two. The game analysis and a Position Analysis never run
//    together. Leaving the screen stops a game run after the current position and a Position
//    Analysis at once; moving to another position stops a Position Analysis.
//    On a tablet the board follows a game run (each position as it is searched, so the Moves
//    table shows the move into it), and the eval line always shows the board position's eval
//    ('analysing…' while the run searches it); when the run ends the board stays put.
//    A green arrow shows the engine's best move in the position on the board, when it has been
//    analysed. The tablet's eval line also names the better move when the move just played wasn't
//    the engine's choice.
//
//    The Position tab also lists the player's games that reached the position on the board
//    (PositionGames); a game tapped there opens in place of this one, so Back still returns to the
//    screen this one was opened from (as rs7-chess).
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: game review proof of concept (PLAN_game-review)
//    2026-12-25 — Game Analysis panel: depth, Analyse / Stop, progress, saved depth, counts
//                 (PLAN_analysis-panel)
//    2026-12-26 — analysis starts at ANALYSIS_FROM_MOVE (move 5): counts, saved depth and
//                 progress cover only moves / positions from there; a too-short game says so;
//                 fixed top with Moves / Analysis tabs; analysis kept as tgev_game_evals rows
//                 (PLAN_analysis-start-move)
//    2026-12-26 — rs7-chess's board column (opening line, player bars, game info, badge colour
//                 on the to-square); remembered Depth (default 20) and Threads; saved depth as a
//                 range and rs7-chess's result wording; the Position tab (PLAN_analysis-board)
//    2026-12-26 — the board gets smaller on a short screen so the tab area always shows the
//                 heading and MOVE_TABLE_MIN_ROWS rows; player bars and info line keep the
//                 board's width (PLAN_phone-test-1-0-10)
//    2026-12-28 — three layouts by device (phone reduced, tablet upright / sideways full), split
//                 into GameBoardColumn and GameTabs; Flip only on a tablet
//                 (PLAN_phone-test-1-0-11)
//    2026-12-28 — the tablet board is never bigger than GAME_BOARD_SIZE (480, as rs7-chess); the
//                 upright tablet no longer shrinks it to keep MOVE_TABLE_MIN_ROWS rows
//                 (PLAN_phone-test-1-0-12)
//    2026-12-29 — tablet: the Moves table always beside the board, tabs Analysis / Position
//                 only; the board follows a game run; eval line under the board
//                 (PLAN_phone-test-1-0-12 R9, R10)
//    2026-12-30 — pieces can be moved and variations analysed: the position on the board is a node
//                 of the move tree (was a position index); engine lines tappable; the FEN store
//                 read and filled; move labels as rs7-chess ('12.Nf3')
//                 (PLAN_move-pieces-analyse-variations)
//    2026-12-30 — best-move arrow; the better move in the eval line (PLAN_games-analysis-app G10)
//    2026-12-30 — route param end_time in place of month (PLAN_games-analysis-app T5)
//    2026-12-31 — the games that reached the position, and move counts in the Moves table
//                 (PLAN_games-analysis-app X5, X6)
//    2026-12-31 — the game is read from tgd_gamesdecon and its analysis from tgev_game_evals;
//                 route param gdid in place of username, end_time and url
//                 (PLAN_games-analysis-app Z2)
//==============================================================================================

import { Chess, type Square } from 'chess.js'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { type ChessboardOptions, type PieceDropHandlerArgs } from 'react-native-chessboardjs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { write_logging } from 'rs7-shared-native/write_logging'

import { runGameAnalysis, runPositionAnalysis } from '@/analysisRun'
import {
  addBranch,
  addPvBranch,
  buildTree,
  collectNodesFromMove,
  findMainLineAncestor,
  getCurrentMoveLabel,
  getMainLineIndex,
  getPath,
  isOnMainLine,
  type AnalysisTree,
  type MoveNode
} from '@/analysisTree'
import { getPositionEvaluationsBulk, persistAnalysisLines } from '@/chessdb'
import { getMovePlayCounts_player, type PositionGameHit } from '@/chessdb_player'
import { type ClassificationCounts } from '@/components/GameAnalysisPanel'
import GameBoardColumn, { type BarSide } from '@/components/GameBoardColumn'
import GameTabs, { GAME_TABS, TABLET_GAME_TABS, type GameTab } from '@/components/GameTabs'
import MoveTable from '@/components/MoveTable'
import {
  ANALYSIS_FROM_MOVE,
  ANALYSIS_THREADS,
  APP_FONTS,
  BEST_MOVE_ARROW_COLOR,
  CLASSIFICATION_SQUARE_COLORS,
  EVAL_NEGATIVE_COLOR,
  EVAL_POSITIVE_COLOR,
  GAME_BOARD_SIZE,
  LAST_MOVE_SQUARE_COLOR,
  MOVE_COUNT_MIN_MOVE,
  STOCKFISH_DEEP_ANALYSIS_DEPTH,
  STOCKFISH_DEEP_ANALYSIS_MULTIPV,
  STOCKFISH_REANALYZE_DEFAULT_DEPTH
} from '@/constants'
import { useIsTablet } from '@/deviceLayout'
import { truncateFen } from '@/fen'
import { formatCp } from '@/formatCp'
import { loadGameEvals, mergeGameEvalRows } from '@/gameEvals'
import { gamePositionFens, readGamePlies, type GamePlies } from '@/gamePositions'
import { getGameById } from '@/games'
import { readAnalysisChoices, writeAnalysisChoice } from '@/gameStore'
import { buildPlyReviews, type PlyReview } from '@/moveReview'
import type { InfiniteAnalysisUpdate, MultiPvResult, PoseEvals, table_GameEvals, table_GamesDeconRow } from '@/types'

type RouteParams = {
  gdid: string
}

const SCREEN_PADDING = 16

//
//  A player bar before the game is read (not shown: showBars is false then)
//
const NO_BAR_SIDE: BarSide = { username: '', rating: 0, score: '' }

//
//  The Moves table's tree before the game is read (not shown: showBoard is false then)
//
const EMPTY_TREE: AnalysisTree = buildTree([], [''])

export default function GameReviewScreen() {
  const [game, setGame] = useState<table_GamesDeconRow | null>(null)
  const [gamePlies, setGamePlies] = useState<GamePlies | null>(null)
  const [tree, setTree] = useState<AnalysisTree | null>(null)
  const [currentNode, setCurrentNode] = useState<MoveNode | null>(null)
  const [isFlipped, setIsFlipped] = useState(false)
  const [message, setMessage] = useState('')
  const [gameTab, setGameTab] = useState<GameTab>('moves')

  const [gameEvalRows, setGameEvalRows] = useState<table_GameEvals[]>([])
  const [poseEvals, setPoseEvals] = useState<PoseEvals>({})
  const [moveCounts, setMoveCounts] = useState<Record<string, number>>({})
  const [depth, setDepth] = useState<number>(STOCKFISH_REANALYZE_DEFAULT_DEPTH)
  const [threads, setThreads] = useState<number>(ANALYSIS_THREADS)
  const [isRunning, setIsRunning] = useState(false)
  const [runPositionIndex, setRunPositionIndex] = useState<number | null>(null)
  const [statusText, setStatusText] = useState('')
  const [resultMessage, setResultMessage] = useState('')
  const [errorText, setErrorText] = useState('')

  const [positionDepth, setPositionDepth] = useState<number>(STOCKFISH_DEEP_ANALYSIS_DEPTH)
  const [positionLines, setPositionLines] = useState<number>(STOCKFISH_DEEP_ANALYSIS_MULTIPV)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [positionUpdate, setPositionUpdate] = useState<InfiniteAnalysisUpdate | null>(null)
  const [analyzedFen, setAnalyzedFen] = useState<string | null>(null)
  const [saveAnalysisMessage, setSaveAnalysisMessage] = useState('')
  const [positionErrorText, setPositionErrorText] = useState('')

  const stopRef = useRef(false)
  const stopPositionRef = useRef<(() => void) | null>(null)
  const isPositionStopRequestedRef = useRef(false)
  const insets = useSafeAreaInsets()
  const windowSize = useWindowDimensions()
  const isTablet = useIsTablet()

  const { gdid: gdidParam } = useLocalSearchParams<RouteParams>()
  const gdid = Number(gdidParam)
  const player = game?.gd_player ?? ''

  useEffect(() => {
    async function load() {
      const found = await getGameById(gdid)
      if (found === null) {
        setMessage('This game is no longer on the phone.')
        return
      }
      const plies = readGamePlies(found.gd_pgn ?? '')
      if (plies === null) setMessage("This game's moves could not be read.")
      setGame(found)
      setGamePlies(plies)
      setCurrentNode(null)
      setPoseEvals({})
      if (plies === null) {
        setTree(null)
        return
      }
      const fens = gamePositionFens(plies)
      const history = plies.plies.map(({ gev_san, from, to }) => ({ san: gev_san, from, to }))
      setTree(buildTree(history, fens))
      const heldRows = await loadGameEvals(gdid)
      setGameEvalRows(heldRows)
      await loadPoseEvals(fens)
    }
    load()
  }, [gdid])

  //
  //  How often the player's games went on with each move, one lookup per tree change
  //
  useEffect(() => {
    let cancelled = false

    async function loadMoveCounts() {
      if (tree === null) return
      const nodes = collectNodesFromMove(tree.root, MOVE_COUNT_MIN_MOVE)
      const countsByFen = await getMovePlayCounts_player(
        nodes.map(node => node.fenBefore),
        player
      )
      if (cancelled) return
      const countsByNodeId: Record<string, number> = {}
      for (const node of nodes) {
        const count = countsByFen[truncateFen(node.fenBefore)]?.[node.san]
        if (count !== undefined) countsByNodeId[node.id] = count
      }
      setMoveCounts(countsByNodeId)
    }
    loadMoveCounts()
    return () => {
      cancelled = true
    }
  }, [tree, player])

  //
  //  The Depth and Threads last chosen (T1)
  //
  useEffect(() => {
    async function loadChoices() {
      const choices = await readAnalysisChoices()
      setDepth(choices.analysis_depth)
      setThreads(choices.analysis_threads)
    }
    loadChoices()
  }, [])

  //
  //  Leaving the screen stops a run after the position being searched (A8), and a Position
  //  Analysis at once; a later run carries on from the saved rows
  //
  useEffect(() => {
    return () => {
      stopRef.current = true
      stopPositionAnalysis()
    }
  }, [])

  //----------------------------------------------------------------------------------------------
  //  loadPoseEvals — reads positions' scores from the FEN store and adds them to those held
  //  Params:  fens — the positions
  //----------------------------------------------------------------------------------------------
  async function loadPoseEvals(fens: string[]): Promise<void> {
    const found = await getPositionEvaluationsBulk(fens)
    setPoseEvals(held => ({ ...held, ...found }))
  }

  //----------------------------------------------------------------------------------------------
  //  handleRun — analyses the game at the chosen depth (Analyse game / Re-analyse / Retry);
  //  rows already saved at that depth or deeper are kept
  //----------------------------------------------------------------------------------------------
  async function handleRun(): Promise<void> {
    if (gamePlies === null || isAnalyzing) return
    const runDepth = depth
    setResultMessage('')
    setErrorText('')
    if (isTooShort) {
      setResultMessage('This game is too short to analyse')
      return
    }
    if (progress.done >= progress.total) {
      setResultMessage(analysisResultLine('done', 0, progress.done))
      return
    }
    stopRef.current = false
    setIsRunning(true)
    setStatusText('')
    try {
      const runResult = await runGameAnalysis({
        gdid,
        plies: gamePlies.plies,
        positionFens,
        firstPositionIndex,
        depth: runDepth,
        onRows: setGameEvalRows,
        onStatus: setStatusText,
        onPosition: handleRunPosition,
        shouldStop: () => stopRef.current
      })
      setResultMessage(analysisResultLine(runResult.ending, runResult.updatedPlies, runResult.skippedPlies))
    } catch (error) {
      const text = (error as Error).message
      write_logging({
        lg_caller: 'game',
        lg_functionname: 'handleRun',
        lg_msg: 'Game analysis failed: ' + text,
        lg_severity: 'E'
      })
      setErrorText(text)
    } finally {
      setRunPositionIndex(null)
      setIsRunning(false)
    }
    const savedRows = await loadGameEvals(gdid)
    setGameEvalRows(savedRows)
    await loadPoseEvals(positionFens)
  }

  //----------------------------------------------------------------------------------------------
  //  handleRunPosition — the run is about to search a position: kept for the eval line, and on a
  //  tablet the board moves to it (R10; a game run and a Position Analysis never run together,
  //  so none needs stopping)
  //  Params:  index — the position index being searched
  //----------------------------------------------------------------------------------------------
  function handleRunPosition(index: number): void {
    setRunPositionIndex(index)
    if (isTablet) setCurrentNode(tree?.mainLine[index - 1] ?? null)
  }

  //----------------------------------------------------------------------------------------------
  //  handleStop — ends the run after the position being searched
  //----------------------------------------------------------------------------------------------
  function handleStop(): void {
    stopRef.current = true
    setStatusText('Stopping after this position…')
  }

  //----------------------------------------------------------------------------------------------
  //  handleDepthChange — a Depth tapped: used and remembered (T1)
  //  Params:  analysis_depth — the depth
  //----------------------------------------------------------------------------------------------
  function handleDepthChange(analysis_depth: number): void {
    setDepth(analysis_depth)
    writeAnalysisChoice({ analysis_depth })
  }

  //----------------------------------------------------------------------------------------------
  //  handleThreadsChange — a Threads tapped: used by the next search and remembered (T1)
  //  Params:  analysis_threads — the Threads
  //----------------------------------------------------------------------------------------------
  function handleThreadsChange(analysis_threads: number): void {
    setThreads(analysis_threads)
    writeAnalysisChoice({ analysis_threads })
  }

  //----------------------------------------------------------------------------------------------
  //  handleAnalyzePosition — Analyze Position: the position on the board, several lines; when it
  //  ends (depth reached or Stop) the position and each line's are saved in the FEN store, and
  //  on the game's own moves also into the game's rows (persistAnalysisLines)
  //----------------------------------------------------------------------------------------------
  async function handleAnalyzePosition(): Promise<void> {
    if (gamePlies === null || fen === null || isRunning || isAnalyzing) return
    const runIndex = positionIndex
    const nextFens = (currentNode ?? tree?.root)?.children.map(child => child.fen) ?? []
    const playedSan = runIndex === null ? '' : (gamePlies.plies[runIndex]?.gev_san ?? '')
    isPositionStopRequestedRef.current = false
    setIsAnalyzing(true)
    setAnalyzedFen(fen)
    setPositionUpdate(null)
    setSaveAnalysisMessage('')
    setPositionErrorText('')
    try {
      const latest = await runPositionAnalysis({
        fen,
        depth: positionDepth,
        numLines: positionLines,
        playedSan,
        onUpdate: setPositionUpdate,
        registerStop: handleRegisterStop
      })
      if (latest !== null && latest.lines.length > 0) {
        const gameOfPosition = runIndex === null ? null : { gdid, ply: runIndex - 1, plies: gamePlies.plies }
        const saved = await persistAnalysisLines(fen, latest.lines, latest.depth, gameOfPosition)
        setSaveAnalysisMessage(`Updated ${saved.updated} of ${saved.total} positions`)
        await loadPoseEvals([fen, ...nextFens])
        const savedRows = await loadGameEvals(gdid)
        setGameEvalRows(savedRows)
      }
    } catch (error) {
      const text = (error as Error).message
      write_logging({
        lg_caller: 'game',
        lg_functionname: 'handleAnalyzePosition',
        lg_msg: 'Position analysis failed: ' + text,
        lg_severity: 'E'
      })
      setPositionErrorText(text)
    } finally {
      stopPositionRef.current = null
      setIsAnalyzing(false)
    }
  }

  //----------------------------------------------------------------------------------------------
  //  handleRegisterStop — keeps the running Position Analysis's stop function; a Stop asked for
  //  before the engine was ready is passed on at once
  //  Params:  stop — stops the search
  //----------------------------------------------------------------------------------------------
  function handleRegisterStop(stop: () => void): void {
    stopPositionRef.current = stop
    if (isPositionStopRequestedRef.current) stop()
  }

  //----------------------------------------------------------------------------------------------
  //  stopPositionAnalysis — Stop (also on leaving the screen or moving to another position): the
  //  engine ends the search at once; its lines so far are kept and saved
  //----------------------------------------------------------------------------------------------
  function stopPositionAnalysis(): void {
    isPositionStopRequestedRef.current = true
    stopPositionRef.current?.()
  }

  //----------------------------------------------------------------------------------------------
  //  goToNode — shows one position; a Position Analysis running on another position is stopped
  //  Params:  node — the move to show the board after; null (or the root) for the start position
  //----------------------------------------------------------------------------------------------
  function goToNode(node: MoveNode | null): void {
    const target = node === null || node.san === '' ? null : node
    if (target !== currentNode && isAnalyzing) stopPositionAnalysis()
    setCurrentNode(target)
  }

  //----------------------------------------------------------------------------------------------
  //  handleForward — ▶: the next move, a variation's own next move when on one
  //----------------------------------------------------------------------------------------------
  function handleForward(): void {
    if (nextNode !== null) goToNode(nextNode)
  }

  //----------------------------------------------------------------------------------------------
  //  handleReturnToMainLine — back to the game's move the variation starts from
  //----------------------------------------------------------------------------------------------
  function handleReturnToMainLine(): void {
    if (currentNode !== null) goToNode(findMainLineAncestor(currentNode))
  }

  //----------------------------------------------------------------------------------------------
  //  handlePieceDrop — a piece dragged to a square (rs7-chess handlePieceDrop): a legal move is
  //  added to the tree, or found there, and shown; a pawn on the last rank becomes a queen
  //  Params:  sourceSquare — the square dragged from
  //           targetSquare — the square dropped on, null when off the board
  //  Returns: true when it was a legal move; false puts the piece back
  //----------------------------------------------------------------------------------------------
  function handlePieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (tree === null || targetSquare === null || sourceSquare === targetSquare) return false
    const parent = currentNode ?? tree.root
    const chess = new Chess(parent.fen)
    const piece = chess.get(sourceSquare as Square)
    const lastRank = piece?.color === 'w' ? '8' : '1'
    const isPromotion = piece?.type === 'p' && targetSquare[1] === lastRank
    const promotion = isPromotion ? 'q' : undefined
    try {
      const move = chess.move({ from: sourceSquare, to: targetSquare, promotion })
      const node = addBranch(parent, move.san, move.from, move.to, chess.fen())
      setTree({ ...tree })
      goToNode(node)
      loadPoseEvals([node.fen])
      return true
    } catch {
      //
      //  Not a legal move: chess.js throws, the piece goes back
      //
      return false
    }
  }

  //----------------------------------------------------------------------------------------------
  //  handleSelectLine — an engine line tapped (rs7-chess handleSelectPvLine): the whole line is
  //  added from the position on the board, and its first move shown
  //  Params:  line — the line
  //----------------------------------------------------------------------------------------------
  function handleSelectLine(line: MultiPvResult): void {
    if (tree === null) return
    const nodes = addPvBranch(currentNode ?? tree.root, line.lineSans)
    if (nodes.length === 0) return
    setTree({ ...tree })
    goToNode(nodes[0])
    loadPoseEvals(nodes.map(node => node.fen))
  }

  //----------------------------------------------------------------------------------------------
  //  handleSelectGame — a game tapped in the Position tab: opened in place of this one
  //  Params:  hit — the game
  //----------------------------------------------------------------------------------------------
  function handleSelectGame(hit: PositionGameHit): void {
    router.replace({ pathname: '/game', params: { gdid: String(hit.gdid) } })
  }

  //----------------------------------------------------------------------------------------------
  //  handleFlip — turns the board round
  //----------------------------------------------------------------------------------------------
  function handleFlip(): void {
    setIsFlipped(!isFlipped)
  }

  const positionFens = gamePlies === null ? [] : gamePositionFens(gamePlies)
  //
  //  Analysis starts at the position before White's ANALYSIS_FROM_MOVE-th move (S3); a game
  //  needs at least one move from there (two positions) to analyse
  //
  const firstPositionIndex = (ANALYSIS_FROM_MOVE - 1) * 2
  const isTooShort = positionFens.length < firstPositionIndex + 2
  const lastIndex = positionFens.length - 1
  //
  //  The position on the board: a node of the tree, null at the start. boardPly is the moves
  //  played to reach it; positionIndex its place in the game, null on a variation
  //
  const fen = currentNode?.fen ?? tree?.root.fen ?? null
  const boardPly = currentNode === null ? 0 : getPath(currentNode).length
  const showVariation = !isOnMainLine(currentNode)
  const mainLineIndex = tree === null || currentNode === null ? -1 : getMainLineIndex(currentNode, tree)
  const positionIndex = showVariation ? null : mainLineIndex + 1
  const lastMainLineNode = tree?.mainLine[tree.mainLine.length - 1] ?? null
  const nextNode = (currentNode ?? tree?.root)?.children[0] ?? null
  const isWhite = game !== null && game.gd_player_color === 'white'
  const ownOrientation = isWhite ? 'white' : 'black'
  const flippedOrientation = isWhite ? 'black' : 'white'
  //
  //  Flip is a tablet control only: on a phone the player's own side is always at the bottom
  //
  const isBoardFlipped = isTablet && isFlipped
  const boardOrientation = isBoardFlipped ? flippedOrientation : ownOrientation
  //
  //  The scores shown: the deeper of the game's rows and the FEN store (B6)
  //
  const shownEvalRows = gamePlies === null ? [] : mergeGameEvalRows(gameEvalRows, gamePlies.plies, poseEvals)
  const allPlyReviews = gamePlies === null ? [] : buildPlyReviews(gamePlies.plies, shownEvalRows)
  const boardPlyReview = allPlyReviews[mainLineIndex] ?? null
  const currentClassification = boardPlyReview?.classification ?? null
  const squareStyles = currentNode === null ? {} : lastMoveSquareStyles(currentNode.from, currentNode.to, currentClassification)
  //
  //  The best move in the position on the board: from the FEN store, else from the row of the
  //  game's next move (which holds the best move in the position before it)
  //
  const boardPoseEval = fen === null ? undefined : poseEvals[truncateFen(fen)]
  const nextRowBestMove = positionIndex === null ? null : (allPlyReviews[positionIndex]?.gev_best_move ?? null)
  const boardBestMove = boardPoseEval?.pose_best_move ?? nextRowBestMove
  const arrows = boardBestMove === null ? [] : [bestMoveArrow(boardBestMove)]
  const boardOptions: ChessboardOptions = {
    position: fen ?? 'start',
    boardOrientation,
    allowDragging: true,
    onPieceDrop: handlePieceDrop,
    allowDrawingArrows: false,
    arrows,
    squareStyles
  }
  //
  //  rs7-chess's board column: the opening line, the two player bars (the player at the bottom
  //  unless flipped) and the game info line
  //
  const openingText = game === null ? '' : openingLine(game.gd_opening_name ?? '', game.gd_eco_code ?? '', game.gd_time_class)
  const barSides = game === null ? null : playerBarSides(game)
  const topSide = barSides === null ? NO_BAR_SIDE : isBoardFlipped ? barSides.own : barSides.opponent
  const bottomSide = barSides === null ? NO_BAR_SIDE : isBoardFlipped ? barSides.opponent : barSides.own
  const finalRow = shownEvalRows.find(row => row.gev_ply === lastIndex - 1) ?? null
  const finalCp = finalRow?.gev_cp ?? game?.gd_final_eval ?? null
  const infoText = game === null ? '' : gameInfoLine(gdid, game.gd_end_time, game.gd_termination ?? '', finalCp)
  const currentMoveLabel = getCurrentMoveLabel(currentNode, boardPly)
  const countText = positionIndex === null ? '' : `   Move ${positionIndex} of ${lastIndex < 0 ? 0 : lastIndex}`
  const isBackDisabled = currentNode === null
  const isForwardDisabled = nextNode === null
  const isLastDisabled = currentNode === lastMainLineNode
  const showBars = barSides !== null
  const positionFen = fen ?? ''
  const showBoard = fen !== null
  const showMessage = message !== ''
  const plyReviews = allPlyReviews.filter(plyReview => plyReview.ply.gev_ply >= firstPositionIndex)
  const counts = classificationCounts(plyReviews)
  //
  //  A run's rows: from the move into its first position (gev_ply firstPositionIndex − 1) to the
  //  last move — one per position it searches
  //
  const heldRows = gameEvalRows.filter(row => row.gev_ply >= firstPositionIndex - 1 && row.gev_depth !== null)
  const hasResults = heldRows.length > 0
  const runRowCount = Math.max(0, positionFens.length - firstPositionIndex)
  const progress = {
    done: heldRows.filter(row => (row.gev_depth ?? 0) >= depth).length,
    total: runRowCount
  }
  const savedDepthText = savedDepthLine(heldRows, runRowCount)
  //
  //  The Position tab shows a run's lines only on the position it analysed
  //
  const isAnalyzedPosition = analyzedFen !== null && analyzedFen === fen
  const shownPositionUpdate = isAnalyzedPosition ? positionUpdate : null
  const shownSaveMessage = isAnalyzedPosition ? saveAnalysisMessage : ''
  const shownPositionError = isAnalyzedPosition ? positionErrorText : ''
  //
  //  The tablet's eval line (R10): always the board position's eval — the row of the move into
  //  it, as the Moves table's Eval (a variation's from the FEN store) — or 'Analysing…' while the
  //  run is searching it
  //
  const variationEval = showVariation ? boardPoseEval : undefined
  const boardCp = variationEval?.pose_cp ?? boardPlyReview?.gev_cp ?? null
  const boardDepth = variationEval?.pose_depth ?? boardPlyReview?.gev_depth ?? null
  const isBoardBeingSearched = isRunning && positionIndex !== null && runPositionIndex === positionIndex
  const playedBestSan = boardPlyReview?.gev_best_move_san ?? null
  const betterSan = playedBestSan === currentNode?.san ? null : playedBestSan
  const evalText = boardEvalLine(boardCp, boardDepth, isBoardBeingSearched, depth, betterSan)
  const evalColor = boardCp !== null && boardCp < 0 && !isBoardBeingSearched ? EVAL_NEGATIVE_COLOR : EVAL_POSITIVE_COLOR
  //
  //  The layout (PLAN_phone-test-1-0-11): phone — full-width board, no controls, the opening /
  //  info lines at the top of the Analysis tab, the Moves table a tab; tablet upright —
  //  rs7-chess's full column with the Moves table always on its right, the Analysis / Position
  //  tabs below; tablet sideways — the board column (sized to the height), the Moves table, then
  //  the tabs (R9). On a tablet the board is never bigger than GAME_BOARD_SIZE (480, as
  //  rs7-chess, PLAN_phone-test-1-0-12 R7); the phone's board is full width
  //
  const isSideways = isTablet && windowSize.width > windowSize.height
  const isUprightTablet = isTablet && !isSideways
  const fullWidthSide = windowSize.width - SCREEN_PADDING * 2
  const deviceBoardSide = isSideways ? windowSize.height : fullWidthSide
  const maxBoardSide = isTablet ? Math.min(GAME_BOARD_SIZE, deviceBoardSide) : deviceBoardSide
  const showGameLinesInTab = !isTablet
  const showBoardRow = isUprightTablet
  const showBoardColumnAlone = !isUprightTablet
  const showMovesAlone = isSideways
  const gameTabs = isTablet ? TABLET_GAME_TABS : GAME_TABS
  //
  //  The tablet has no Moves tab: it opens on (and keeps) the first of its own tabs
  //
  const shownGameTab = isTablet && gameTab === 'moves' ? TABLET_GAME_TABS[0].value : gameTab
  const screenStyle = [styles.screen, { paddingBottom: SCREEN_PADDING + insets.bottom }]
  const bodyStyle = isSideways ? [styles.body, styles.sidewaysBody] : styles.body
  const moveTableProps = {
    tree: tree ?? EMPTY_TREE,
    plyReviews: allPlyReviews,
    poseEvals,
    firstAnalysedPly: firstPositionIndex,
    moveCounts,
    currentNode,
    onSelectNode: goToNode
  }
  const analysisProps = showBoard
    ? {
        counts,
        depth,
        onDepthChange: handleDepthChange,
        threads,
        onThreadsChange: handleThreadsChange,
        savedDepthText,
        hasResults,
        isRunning,
        progress,
        statusText,
        resultMessage,
        errorText,
        onRun: handleRun,
        onStop: handleStop,
        disableRun: isAnalyzing
      }
    : null
  const positionProps = {
    moveLabel: currentMoveLabel,
    fen: positionFen,
    positionPly: boardPly,
    depth: positionDepth,
    onDepthChange: setPositionDepth,
    numLines: positionLines,
    onLinesChange: setPositionLines,
    isAnalyzing,
    isGameRunning: isRunning,
    update: shownPositionUpdate,
    saveMessage: shownSaveMessage,
    errorText: shownPositionError,
    onAnalyze: handleAnalyzePosition,
    onStop: stopPositionAnalysis,
    onSelectLine: handleSelectLine
  }
  const positionGamesProps = { fen: positionFen, player, currentGdid: gdid, onSelectGame: handleSelectGame }
  //
  //  The board column and the tablet's Moves table, placed by the layout below
  //
  const boardColumn = (
    <GameBoardColumn
      boardOptions={boardOptions}
      topSide={topSide}
      bottomSide={bottomSide}
      showBars={showBars}
      maxSide={maxBoardSide}
      fitHeight={isSideways}
      isFull={isTablet}
      openingText={openingText}
      infoText={infoText}
      moveText={currentMoveLabel}
      countText={countText}
      evalText={evalText}
      evalColor={evalColor}
      isBackDisabled={isBackDisabled}
      isForwardDisabled={isForwardDisabled}
      isLastDisabled={isLastDisabled}
      showVariation={showVariation}
      onFirst={() => goToNode(null)}
      onBack={() => goToNode(currentNode?.parent ?? null)}
      onForward={handleForward}
      onLast={() => goToNode(lastMainLineNode)}
      onFlip={handleFlip}
      onReturnToMainLine={handleReturnToMainLine}
    />
  )
  const movesBox = (
    <View style={styles.movesBox}>
      <MoveTable {...moveTableProps} />
    </View>
  )

  return (
    <View style={screenStyle}>
      {showMessage && <Text style={styles.message}>{message}</Text>}

      {showBoard && (
        <View style={bodyStyle}>
          {showBoardRow && (
            <View style={styles.boardRow}>
              {boardColumn}
              {movesBox}
            </View>
          )}
          {showBoardColumnAlone && boardColumn}
          {showMovesAlone && movesBox}
          <GameTabs
            tabs={gameTabs}
            gameTab={shownGameTab}
            onTabChange={setGameTab}
            showGameLines={showGameLinesInTab}
            openingText={openingText}
            infoText={infoText}
            moveTableProps={moveTableProps}
            analysisProps={analysisProps}
            positionProps={positionProps}
            positionGamesProps={positionGamesProps}
          />
        </View>
      )}
    </View>
  )
}
//----------------------------------------------------------------------------------------------
//  lastMoveSquareStyles — the colours on the move just played's squares, as rs7-chess: the
//  to-square in its badge colour (blunder / mistake / inaccuracy), otherwise both squares yellow
//  Params:  from           — the square moved from
//           to             — the square moved to
//           classification — the move's badge, or null when not analysed
//  Returns: the board's squareStyles
//----------------------------------------------------------------------------------------------
function lastMoveSquareStyles(from: string, to: string, classification: PlyReview['classification']): Record<string, { backgroundColor: string }> {
  const badgeColor = classification === null || classification === 'good' ? null : (CLASSIFICATION_SQUARE_COLORS[classification] ?? null)
  const squareStyles = {
    [from]: { backgroundColor: LAST_MOVE_SQUARE_COLOR },
    [to]: { backgroundColor: badgeColor ?? LAST_MOVE_SQUARE_COLOR }
  }
  return squareStyles
}

//----------------------------------------------------------------------------------------------
//  bestMoveArrow — the board's arrow for the engine's best move
//  Params:  uciMove — the move, e.g. 'g1f3'
//  Returns: the arrow
//----------------------------------------------------------------------------------------------
function bestMoveArrow(uciMove: string): { startSquare: string; endSquare: string; color: string } {
  const arrow = { startSquare: uciMove.slice(0, 2), endSquare: uciMove.slice(2, 4), color: BEST_MOVE_ARROW_COLOR }
  return arrow
}

//----------------------------------------------------------------------------------------------
//  boardEvalLine — the tablet's eval line under the board (R10), as the Moves table's Eval cell
//  Params:  gev_cp       — the board position's score (White's side), or null when none
//           gev_depth    — its depth, or null
//           isBeingSearched — the run is searching the board position now
//           runDepth     — the depth the run searches to
//           betterSan    — the engine's choice instead of the move just played, or null when it was
//                          that move or isn't known
//  Returns: 'Eval: +0.35 (20)', 'Eval: +0.35 (20) · Best: Nf3', 'Eval: analysing… (depth 20)', or
//           '' when there is none
//----------------------------------------------------------------------------------------------
function boardEvalLine(
  gev_cp: number | null,
  gev_depth: number | null,
  isBeingSearched: boolean,
  runDepth: number,
  betterSan: string | null
): string {
  if (isBeingSearched) {
    const searchingLine = `Eval: analysing… (depth ${runDepth})`
    return searchingLine
  }
  if (gev_cp === null) return ''
  const depthText = gev_depth === null ? '' : ` (${gev_depth})`
  const betterText = betterSan === null ? '' : ` · Best: ${betterSan}`
  const line = `Eval: ${formatCp(gev_cp)}${depthText}${betterText}`
  return line
}

//----------------------------------------------------------------------------------------------
//  classificationCounts — the game's blunder / mistake / inaccuracy counts (A9)
//  Params:  plyReviews — every move's review row
//  Returns: the counts, or null when no move has both its positions analysed yet
//----------------------------------------------------------------------------------------------
function classificationCounts(plyReviews: PlyReview[]): ClassificationCounts | null {
  const reviewed = plyReviews.filter(plyReview => plyReview.classification !== null)
  if (reviewed.length === 0) return null
  const counts: ClassificationCounts = {
    blunder: reviewed.filter(plyReview => plyReview.classification === 'blunder').length,
    mistake: reviewed.filter(plyReview => plyReview.classification === 'mistake').length,
    inaccuracy: reviewed.filter(plyReview => plyReview.classification === 'inaccuracy').length
  }
  return counts
}

//----------------------------------------------------------------------------------------------
//  savedDepthLine — rs7-chess's "Saved at depth: 16–20" for the rows held (G4)
//  Params:  heldRows — the rows held for the moves a run covers (each with a gev_depth)
//           rowCount — the rows a run covers (one per position from ANALYSIS_FROM_MOVE)
//  Returns: 'Saved at depth: 20', or a range ('16–20') when depths differ, with
//           '(40 of 61 positions)' when some are missing; null when none is held
//----------------------------------------------------------------------------------------------
function savedDepthLine(heldRows: table_GameEvals[], rowCount: number): string | null {
  if (heldRows.length === 0) return null
  const depths = heldRows.map(row => row.gev_depth ?? 0)
  const minDepth = Math.min(...depths)
  const maxDepth = Math.max(...depths)
  const depthRange = minDepth === maxDepth ? String(minDepth) : `${minDepth}–${maxDepth}`
  const partText = heldRows.length < rowCount ? ` (${heldRows.length} of ${rowCount} positions)` : ''
  const line = `Saved at depth: ${depthRange}${partText}`
  return line
}

//----------------------------------------------------------------------------------------------
//  analysisResultLine — rs7-chess's result message after a game run (G5)
//  Params:  ending       — 'done' or 'stopped'
//           updatedPlies — the rows the run built
//           skippedPlies — the rows kept (already held at depth or deeper)
//  Returns: 'Stopped — updated N plies', 'Updated N plies, kept M at deeper depth' or
//           'Updated N plies'
//----------------------------------------------------------------------------------------------
function analysisResultLine(ending: 'done' | 'stopped', updatedPlies: number, skippedPlies: number): string {
  const doneLine = skippedPlies > 0 ? `Updated ${updatedPlies} plies, kept ${skippedPlies} at deeper depth` : `Updated ${updatedPlies} plies`
  const line = ending === 'stopped' ? `Stopped — updated ${updatedPlies} plies` : doneLine
  return line
}

//----------------------------------------------------------------------------------------------
//  openingLine — rs7-chess's line above the board
//  Params:  openingName — from the PGN's ECOUrl ('' when none)
//           eco         — the ECO code ('' when none)
//           time_class  — chess.com's time class
//  Returns: 'Sicilian Defense (B20) blitz' ('Unknown' when there is no opening name)
//----------------------------------------------------------------------------------------------
function openingLine(openingName: string, eco: string, time_class: string): string {
  const nameText = openingName === '' ? 'Unknown' : openingName
  const ecoText = eco === '' ? '' : ` (${eco})`
  const line = `${nameText}${ecoText} ${time_class}`
  return line
}

//----------------------------------------------------------------------------------------------
//  playerBarSides — the two player bars' name, rating and score (rs7-chess: 1 / 0 / 1/2)
//  Params:  game — the game
//  Returns: own (the player) and opponent
//----------------------------------------------------------------------------------------------
function playerBarSides(game: table_GamesDeconRow): { own: BarSide; opponent: BarSide } {
  const isWhite = game.gd_player_color === 'white'
  const ownRating = isWhite ? game.gd_white_rating : game.gd_black_rating
  const isWin = game.gd_player_result === 'win'
  const isLoss = game.gd_player_result === 'loss'
  const ownScore = isWin ? '1' : isLoss ? '0' : '1/2'
  const opponentScore = isWin ? '0' : isLoss ? '1' : '1/2'
  const sides = {
    own: { username: game.gd_player, rating: ownRating, score: ownScore },
    opponent: { username: game.gd_opponent_username, rating: game.gd_opponent_rating, score: opponentScore }
  }
  return sides
}

//----------------------------------------------------------------------------------------------
//  gameInfoLine — rs7-chess's game info line under the board (B6)
//  Params:  gdid        — the game (gd_gdid)
//           end_time    — the game's end (unix seconds)
//           termination — rs7-chess's short label ('Resignation'), or ''
//           finalCp     — the last position's score, or null when not analysed
//  Returns: 'Game #123 · 21/12/26 · Resignation · Final eval: +2.89'
//----------------------------------------------------------------------------------------------
function gameInfoLine(gdid: number, end_time: number, termination: string, finalCp: number | null): string {
  const parts = [
    `Game #${gdid}`,
    formatGameDate(end_time),
    termination,
    `Final eval: ${finalCp === null ? '—' : formatCp(finalCp)}`
  ]
  const line = parts.filter(part => part !== '').join(' · ')
  return line
}

//----------------------------------------------------------------------------------------------
//  formatGameDate — unix epoch seconds -> dd/mm/yy (rs7-chess formatGameDate)
//  Params:  endTime — the game's end time, in unix seconds
//  Returns: the date text
//----------------------------------------------------------------------------------------------
function formatGameDate(endTime: number): string {
  const date = new Date(endTime * 1000)
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const yy = String(date.getFullYear()).slice(2)
  const dateText = `${dd}/${mm}/${yy}`
  return dateText
}

const styles = StyleSheet.create({
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#b91c1c' },
  screen: { flex: 1, padding: SCREEN_PADDING, gap: 6 },
  body: { flex: 1, gap: 6 },
  sidewaysBody: { flexDirection: 'row', gap: SCREEN_PADDING },
  boardRow: { flexDirection: 'row', gap: SCREEN_PADDING },
  movesBox: { flex: 1 }
})
