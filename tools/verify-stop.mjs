// Compares archived observations only. No USB, camera, network or device driver.
import { readFileSync, statSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const target = 'avant-droit'
const known = '2026-11-12-essai-01'

function unknown(reason) {
  return { observation: 'indéterminée', raison: reason, causeEtablie: false }
}

// Measurement timestamps are in the USB log's time base after independent alignment.
// A valid low reading is evidence of a threshold crossing, not proof of zero speed.
export function compareStop(reference, trace) {
  if (!trace) return unknown('Aucune mesure indépendante du moteur avant droit.')
  if (typeof reference?.trial !== 'string' || !reference.trial.trim() || trace.trial !== reference.trial)
    return unknown('Essais différents ou non identifiés.')
  if (reference.rotor !== target || trace.rotor !== target)
    return unknown('Le repère avant droit ne correspond pas dans les deux relevés.')
  if (!['intention-hote', 'arret-usb'].includes(reference.event)) return unknown('Repère USB non identifié.')
  const { stopUs } = reference
  const { syncErrorUs, maxGapUs, thresholdRpm, holdUs, samples } = trace
  if (trace.commonClock !== true || ![stopUs, syncErrorUs].every(Number.isSafeInteger) || syncErrorUs < 0)
    return unknown('Synchronisation ou incertitude non documentée.')
  if (
    ![maxGapUs, holdUs].every((v) => Number.isSafeInteger(v) && v > 0) ||
    !Number.isFinite(thresholdRpm) ||
    thresholdRpm < 0
  )
    return unknown('Critères de mesure incomplets.')
  if (!Array.isArray(samples) || samples.length < 3) return unknown('Il manque des mesures de vitesse.')

  let previous, moving, low, firstMotion
  for (const sample of samples) {
    if (!Array.isArray(sample) || sample.length !== 3) return unknown('Format de mesure incorrect.')
    const [time, rpm, valid] = sample
    if (valid !== true || !Number.isFinite(rpm) || !Number.isSafeInteger(time))
      return unknown('Signal absent ou mesure invalide.')
    if (previous !== undefined && (time <= previous || time - previous > maxGapUs))
      return unknown('Horodatages incohérents ou interruption du relevé.')
    previous = time
    if (Math.abs(rpm) > thresholdRpm) {
      if (low !== undefined) return unknown('Reprise de rotation après le passage au seuil.')
      firstMotion ??= time
      moving = time
    } else if (moving !== undefined) {
      low ??= time
    }
  }
  if (samples[0][0] > stopUs - syncErrorUs || previous < stopUs + syncErrorUs)
    return unknown('La demande est hors de la période couverte avec certitude.')
  if (moving === undefined) return unknown('Rotation initiale non observée.')
  if (firstMotion >= stopUs - syncErrorUs)
    return unknown('Rotation avant la demande non établie.')
  if (low === undefined) return unknown('Aucun passage sous le seuil observé.')
  if (previous - low < holdUs || previous - (stopUs + syncErrorUs) < holdUs)
    return unknown('La période d’observation est trop courte.')
  const min = moving - stopUs - syncErrorUs
  const max = low - stopUs + syncErrorUs
  if (![min, max].every(Number.isSafeInteger)) return unknown('Horodatage hors limites.')
  return {
    observation: 'passage au seuil de vitesse ou en dessous',
    seuilTrMin: thresholdRpm,
    repere: reference.event,
    intervalleRelatifUs: [min, max],
    ordre: min > 0 ? 'après' : max < 0 ? 'avant' : 'indéterminé',
    causeEtablie: false,
  }
}

export function archivedReference() {
  const csv = readFileSync(new URL('./hobbits/chronologie.csv', import.meta.url), 'utf8')
  const rows = csv
    .trim()
    .split(/\r?\n/)
    .filter((line) => /^\d+,B$/.test(line))
  if (rows.length !== 1) throw new Error('Repère absent ou ambigu.')
  return { trial: known, rotor: target, event: 'intention-hote', stopUs: Number(rows[0].split(',')[0]) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    let report = {}
    if (process.argv.length > 3) throw new Error()
    if (process.argv[2]) {
      const file = statSync(process.argv[2])
      if (!file.isFile() || file.size > 16_000_000) throw new Error()
      report = JSON.parse(readFileSync(process.argv[2], 'utf8'))
      if (!report?.reference || !report.trace) throw new Error()
    }
    const reference = report.reference ?? archivedReference()
    if (
      reference.trial === known &&
      (reference.stopUs !== archivedReference().stopUs || reference.event !== 'intention-hote')
    )
      throw new Error()
    const result = compareStop(reference, report.trace)
    console.log(JSON.stringify(result, null, 2))
    if (result.raison) process.exitCode = 2
  } catch {
    console.error('Fichier illisible ou référence incompatible. Consultez docs/verification-arret.md.')
    process.exitCode = 1
  }
}
