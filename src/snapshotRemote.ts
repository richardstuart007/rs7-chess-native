//==============================================================================================
//  1) DESCRIPTION
//    snapshotRemote — downloads rs7-chess's published snapshot from Cloudflare R2
//    (SNAPSHOT_BASE_URL). Called only when the user taps Sync now.
//
//    Exports:
//      downloadSnapshotDb — downloads the snapshot's SQLite file (SNAPSHOT_DB_FILENAME) into a
//                           file on the tablet
//
//  2) NOTES
//    The file goes straight to the tablet's storage (expo-file-system), never into memory. The
//    download gives up after SNAPSHOT_FETCH_TIMEOUT_MS; a file over SNAPSHOT_MAXBYTES is refused.
//    Offline, timeout or HTTP error all come back as { ok: false, error } with a readable message;
//    nothing throws. The caller (snapshotStore) checks the file before it is used.
//    Copied from rs7-bridge-tracker-native's snapshotRemote.ts — keep the two parallel. Added here:
//    the progress, as this file is three times the size.
//
//  3) CHANGE HISTORY
//    2027-01-01 — new: copied from rs7-bridge-tracker-native (PLAN_games-analysis-app Z10)
//==============================================================================================

import { File } from 'expo-file-system'
import { write_logging } from 'rs7-shared-native/write_logging'

import { SNAPSHOT_BASE_URL, SNAPSHOT_DB_FILENAME, SNAPSHOT_FETCH_TIMEOUT_MS, SNAPSHOT_MAXBYTES } from '@/constants'
import type { CheckResult } from '@/gameCheck'

const BYTES_PER_MB = 1024 * 1024

//----------------------------------------------------------------------------------
//  downloadSnapshotDb — downloads the snapshot file
//  Params:  destination — the file to write (overwritten if it is there)
//           onProgress  — called with a text for the user as the download goes on
//  Returns: ok, or a readable error (the destination may then hold a part file)
//----------------------------------------------------------------------------------
export async function downloadSnapshotDb(destination: File, onProgress: (text: string) => void): Promise<CheckResult<null>> {
  const url = SNAPSHOT_BASE_URL + encodeURIComponent(SNAPSHOT_DB_FILENAME)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SNAPSHOT_FETCH_TIMEOUT_MS)
  let shownText = ''

  //
  //  Told many times a second: the text is passed on only when it changes
  //
  function showProgress({ bytesWritten, totalBytes }: { bytesWritten: number; totalBytes: number }): void {
    const text = progressText(bytesWritten, totalBytes)
    if (text === shownText) return
    shownText = text
    onProgress(text)
  }

  try {
    const file = await File.downloadFileAsync(url, destination, {
      idempotent: true,
      signal: controller.signal,
      onProgress: showProgress
    })
    if ((file.size ?? 0) > SNAPSHOT_MAXBYTES) {
      const result: CheckResult<null> = { ok: false, error: 'The file is too large.' }
      return result
    }
    const result: CheckResult<null> = { ok: true, data: null }
    return result
  } catch (error) {
    write_logging({
      lg_caller: 'snapshotRemote',
      lg_functionname: 'downloadSnapshotDb',
      lg_msg: 'Snapshot not downloaded: ' + (error as Error).message,
      lg_severity: 'E'
    })
    const result: CheckResult<null> = {
      ok: false,
      error: 'The games could not be downloaded. Check your internet connection and try again.'
    }
    return result
  } finally {
    clearTimeout(timer)
  }
}

//----------------------------------------------------------------------------------
//  progressText — how far the download is
//  Params:  bytesWritten — bytes received
//           totalBytes   — the file's size, or below 1 when not known
//  Returns: e.g. 'Downloading 40 of 119 MB…'
//----------------------------------------------------------------------------------
function progressText(bytesWritten: number, totalBytes: number): string {
  const doneMb = Math.floor(bytesWritten / BYTES_PER_MB)
  const totalMb = Math.round(totalBytes / BYTES_PER_MB)
  const text = totalBytes > 0 ? `Downloading ${doneMb} of ${totalMb} MB…` : `Downloading ${doneMb} MB…`
  return text
}
