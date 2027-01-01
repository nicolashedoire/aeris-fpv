import test from 'node:test'
import assert from 'node:assert/strict'
import { compareStop, archivedReference } from '../tools/verify-stop.mjs'

const event = { trial: 'fixture-A', event: 'arret-usb', rotor: 'avant-droit', stopUs: 3000 }
// Synthetic times and speeds for software tests only.
function fixture() {
  return {
    trial: event.trial,
    rotor: event.rotor,
    commonClock: true,
    syncErrorUs: 100,
    maxGapUs: 1000,
    thresholdRpm: 5,
    holdUs: 2000,
    samples: [30, 30, 20, 15, 10, 5, 0, 0, 0, 0, 0].map((rpm, i) => [1000 * i, rpm, true]),
  }
}

test('la chronologie du 12 indique une intention et ne contient aucune vitesse de rotor', () => {
  const ref = archivedReference()
  assert.equal(ref.stopUs, 238444)
  assert.equal(ref.event, 'intention-hote')
  assert.equal(compareStop(ref).observation, 'indéterminée')
  assert.equal(compareStop(ref, fixture()).observation, 'indéterminée')
})

test('la marge élargit la fenêtre de franchissement, sans attribuer de cause', () => {
  const result = compareStop(event, fixture())
  assert.deepEqual(result.intervalleRelatifUs, [900, 2100])
  assert.equal(result.ordre, 'après')
  assert.equal(result.causeEtablie, false)
  assert.equal(compareStop({ ...event, stopUs: 6000 }, fixture()).ordre, 'avant')
  for (const stopUs of [3900, 4500, 5100])
    assert.equal(compareStop({ ...event, stopUs }, fixture()).ordre, 'indéterminé')
})

test('refuse les signaux perdus, interrompus, non synchronisés ou associés à un autre essai', () => {
  for (const change of [
    (s) => {
      s.trial = 'fixture-B'
    },
    (s) => {
      s.rotor = 'autre'
    },
    (s) => {
      s.commonClock = false
    },
    (s) => {
      delete s.syncErrorUs
    },
    (s) => {
      s.samples[5][2] = false
    },
    (s) => {
      s.samples[3][1] = null
    },
    (s) => {
      s.samples[4][0] = 100
    },
    (s) => {
      s.samples.splice(5, 1)
    },
    (s) => {
      s.samples.splice(7)
    },
    (s) => {
      s.samples.at(-1)[1] = -45
    },
    (s) => {
      s.samples.forEach((v) => {
        v[1] = 0
      })
    },
    (s) => {
      s.samples.forEach((v) => {
        v[1] = 15
      })
    },
  ]) {
    const trace = fixture()
    change(trace)
    const result = compareStop(event, trace)
    assert.equal(result.observation, 'indéterminée')
    assert.equal(result.causeEtablie, false)
    assert.equal(result.intervalleRelatifUs, undefined)
  }
})

test('une rotation constatée seulement après la demande ne valide pas un arrêt', () => {
  const delayed = fixture()
  for (const point of delayed.samples.slice(0, 4)) point[1] = 0
  assert.equal(compareStop(event, delayed).observation, 'indéterminée')
  assert.equal(compareStop({ ...event, event: 'reponse-seule' }, fixture()).observation, 'indéterminée')
})
