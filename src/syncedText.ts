//==============================================================================================
//  1) DESCRIPTION
//    syncedText — how fresh the data from the web is, for the Games, Players and Sync screens.
//
//    Parameters:
//      syncedAt — when the web exported it (ms since 1970)
//
//    Returns:
//      e.g. 'Web data from 31/12/2026, 14:05'
//
//  3) CHANGE HISTORY
//    2026-12-31 — new (PLAN_games-analysis-app Z4)
//    2027-01-01 — the time of the export, not of the download (PLAN_games-analysis-app Z13)
//==============================================================================================

export function syncedText(syncedAt: number): string {
  const date = new Date(syncedAt)
  const dd = String(date.getDate()).padStart(2, '0')
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const time = date.toTimeString().slice(0, 5)
  const text = `Web data from ${dd}/${mm}/${date.getFullYear()}, ${time}`
  return text
}
