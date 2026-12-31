//==============================================================================================
//  1) DESCRIPTION
//    objectiveGameResult — '1-0' / '0-1' / '½-½' from a player's own colour and result
//    (gd_player_color, gd_player_result). Copied from rs7-chess src/lib/objectiveGameResult.ts.
//
//    Parameters:
//      color  — the player's colour in the game ('white' or 'black')
//      result — the player's own result ('win' | 'loss' | 'draw')
//
//    Returns:
//      the result from White's side, whichever side the player had
//
//  3) CHANGE HISTORY
//    2026-12-31 — new: copied from rs7-chess (PLAN_games-analysis-app X4)
//==============================================================================================

export function objectiveGameResult(color: string, result: string): '1-0' | '0-1' | '½-½' {
  if (result === 'draw') return '½-½'
  const won = result === 'win'
  const whiteWon = (color === 'white' && won) || (color === 'black' && !won)
  const objectiveResult = whiteWon ? '1-0' : '0-1'
  return objectiveResult
}
