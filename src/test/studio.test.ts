import { describe, it, expect, beforeEach } from 'vitest'
import { addPart, newDesign, removePart, replacePart, replaceParts, rootPart, compatibleSockets, isValidDesign, duplicateDesign, mobilityOf, updatePart, geometryScale, oppositePart, worldMatrices } from '../studio/design'
import { validateDesign, computeTotals, hasBlockingErrors } from '../studio/compat'
import { buildTemplate, TEMPLATE_IDS } from '../studio/templates'
import { PARTS } from '../studio/registry'
import { HAND_LINKS, linkRotation } from '../studio/articulation'
import { encodeShell, fittedShell } from '../studio/custom-shell'
import { useStudio } from '../studio/store'
import { parseIdentifier, passwordSchema, contactSchema } from '../lib/validation'
import { listLocal } from '../studio/persistence'

const ok = <T extends { ok: boolean }>(r: T) => { expect(r.ok).toBe(true); return r as Extract<T, { ok: true }> }

describe('assembly & snapping', () => {
  it('requires a body first and then attaches heads to the neck socket', () => {
    const d0 = newDesign()
    expect(addPart(d0, 'head-round').ok).toBe(false)
    const d1 = ok(addPart(d0, 'body-capsule')).design
    const d2 = ok(addPart(d1, 'head-round')).design
    const head = d2.parts.find(p => p.defId === 'head-round')!
    expect(head.socketId).toBe('neck')
  })
  it('refuses incompatible and occupied sockets', () => {
    let d = ok(addPart(newDesign(), 'body-capsule')).design
    const rootUid = rootPart(d)!.uid
    expect(addPart(d, 'head-round', { partUid: rootUid, socketId: 'wheel-l' }).ok).toBe(false)
    d = ok(addPart(d, 'head-round')).design
    expect(addPart(d, 'head-box').ok).toBe(false) // neck now occupied
    expect(compatibleSockets(d, 'head-box')).toHaveLength(0)
  })
  it('removing a part removes its attached children', () => {
    let d = ok(addPart(newDesign(), 'body-capsule')).design
    d = ok(addPart(d, 'head-round')).design
    const head = d.parts.find(p => p.defId === 'head-round')!
    d = ok(addPart(d, 'display-face', { partUid: head.uid, socketId: 'face' })).design
    expect(removePart(d, head.uid).parts).toHaveLength(1)
  })
  it('replaces within a category and keeps compatible children', () => {
    let d = ok(addPart(newDesign(), 'body-capsule')).design
    d = ok(addPart(d, 'head-round')).design
    const head = d.parts.find(p => p.defId === 'head-round')!
    d = ok(addPart(d, 'display-face', { partUid: head.uid, socketId: 'face' })).design
    const r = ok(replacePart(d, head.uid, 'head-box'))
    expect(r.design.parts.map(p => p.defId)).toContain('display-face')
    expect(r.design.parts).toHaveLength(d.parts.length)
    expect(isValidDesign(r.design)).toBe(true)
    expect(replacePart(d, head.uid, 'wheel-std').ok).toBe(false)
  })
  it('swaps both hands without dropping any other part of the H1 assembly', () => {
    const design = buildTemplate('humanoid')!
    const hands = design.parts.filter(part => part.defId === 'h1-hand').map(part => part.uid)
    const next = ok(replaceParts(design, hands, 'hand-gripper')).design
    expect(next.parts.map(part => part.uid)).toEqual(design.parts.map(part => part.uid))
    expect(next.parts.filter(part => part.defId === 'hand-gripper')).toHaveLength(2)
    expect(hasBlockingErrors(validateDesign(next))).toBe(false)
  })
  it('clamps scale to engineering limits', () => {
    let d = ok(addPart(newDesign(), 'body-capsule')).design
    d = updatePart(d, d.parts[0].uid, { scale: [9, 0.01, 1] })
    expect(d.parts[0].scale[0]).toBeLessThanOrEqual(1.4); expect(d.parts[0].scale[1]).toBeGreaterThanOrEqual(0.7)
  })
  it('duplicates with fresh ids and consistent parents', () => {
    const d = buildTemplate('desktop')!; const c = duplicateDesign(d)
    expect(c.id).not.toBe(d.id); expect(isValidDesign(c)).toBe(true)
    expect(c.parts.some(p => d.parts.find(q => q.uid === p.uid))).toBe(false)
  })
})

describe('templates & registry integrity', () => {
  it.each(TEMPLATE_IDS)('template %s builds with no blocking errors beyond stated warnings', id => {
    const d = buildTemplate(id)!; expect(isValidDesign(d)).toBe(true)
    const errs = validateDesign(d).filter(i => i.severity === 'error')
    // rover/quadruped templates intentionally lack some parts; ensure the validator only reports known codes
    errs.forEach(e => expect(['no-battery', 'no-motor', 'display-controller', 'family']).toContain(e.code))
  })
  it('every part has unique id, sockets reference valid types, and no invented specs', () => {
    expect(new Set(PARTS.map(p => p.id)).size).toBe(PARTS.length)
    PARTS.forEach(p => { expect(p.prims.length).toBeGreaterThan(0); expect(p.spec).toBeUndefined() })
  })
  it('renders mirrored hands and moves their mounting points when both elbows are posed', () => {
    const design = buildTemplate('humanoid')!
    const elbow = design.parts.find(p => p.defId === 'h1-forearm')!
    const otherElbow = oppositePart(design, elbow)!
    const hand = design.parts.find(p => p.parentUid === elbow.uid)!
    const otherHand = oppositePart(design, hand)!
    expect(geometryScale(design, hand)[0]).toBe(1)
    expect(geometryScale(design, otherHand)[0]).toBe(-1)
    const posed = updatePart(design, elbow.uid, { pitch: -45 }, true)
    expect(posed.parts.find(p => p.uid === otherElbow.uid)?.pitch).toBe(-45)
    expect(worldMatrices(posed).get(hand.uid)?.elements[14]).toBeGreaterThan(
      worldMatrices(design).get(hand.uid)!.elements[14],
    )
    expect(hasBlockingErrors(validateDesign(posed))).toBe(false)
    expect(validateDesign(removePart(design, elbow.uid)).map(issue => issue.code)).toContain('incomplete-limb')
  })
  it('mirrors axial turns and preserves independently edited finger controls through serialization', () => {
    const d = buildTemplate('humanoid')!
    const hand = d.parts.find(part => part.defId === 'h1-hand')!
    const opposite = oppositePart(d, hand)!
    const rotated = updatePart(d, hand.uid, { yaw: 30, roll: 14, controls: { index: 42, thumb: 31 } }, true)
    const saved: unknown = JSON.parse(JSON.stringify(updatePart(rotated, hand.uid, { controls: { index: 57 } })))
    if (!isValidDesign(saved)) throw new Error('Articulated design did not survive a JSON round trip')
    expect(saved.parts.find(p => p.uid === opposite.uid)).toMatchObject({ yaw: -30, roll: -14, controls: { index: 42 } })
    const edited = saved.parts.find(p => p.uid === hand.uid)!
    expect(edited.controls).toMatchObject({ index: 57, thumb: 31 })
    expect(linkRotation(HAND_LINKS[0], edited)[0]).toBeLessThan(0)
    expect(worldMatrices(rotated).get(hand.uid)?.elements).not.toEqual(worldMatrices(d).get(hand.uid)?.elements)
  })
  it('fits imported STL geometry to the selected H1 part while retaining template pivots', () => {
    const bytes = new ArrayBuffer(84 + 50)
    const stl = new DataView(bytes)
    stl.setUint32(80, 1, true)
    const coordinates = [0, 0, 0, 0, 7, 0, 3, 0, 5]
    coordinates.forEach((value, i) => stl.setFloat32(96 + 4 * i, value, true))
    const encoded = encodeShell(bytes, 'z')
    const design = buildTemplate('humanoid')!
    const torso = rootPart(design)!
    const geometry = fittedShell(encoded, PARTS.find(part => part.id === torso.defId)!)!
    expect(geometry.getAttribute('position').count).toBe(3)
    const next = updatePart(design, torso.uid, { exteriorMesh: encoded })
    expect(isValidDesign(next)).toBe(true)
    expect(next.parts.map(p => p.socketId)).toEqual(design.parts.map(p => p.socketId))
    geometry.dispose()
    stl.setUint32(80, 100_000, true)
    expect(() => encodeShell(bytes, 'y')).toThrow(/valid STL/)
  })
})

describe('compatibility & totals', () => {
  it('flags mixed mobility, missing battery and odd legs', () => {
    let d = ok(addPart(newDesign(), 'body-capsule')).design
    d = ok(addPart(d, 'wheel-std')).design
    expect(validateDesign(d).some(i => i.code === 'no-motor')).toBe(true)
    let h = ok(addPart(newDesign(), 'body-torso')).design
    h = ok(addPart(h, 'leg-biped')).design
    expect(validateDesign(h).some(i => i.code === 'leg-odd')).toBe(true)
    expect(hasBlockingErrors(validateDesign(h))).toBe(true)
  })
  it('capabilities require supporting hardware', () => {
    let d = ok(addPart(newDesign(), 'body-capsule')).design
    d = { ...d, global: { ...d.global, capabilities: ['vision'] } }
    expect(validateDesign(d).some(i => i.code === 'cap-vision')).toBe(true)
  })
  it('never invents totals when data is unverified', () => {
    const t = computeTotals(buildTemplate('desktop')!)
    expect(t.weightG).toBeNull(); expect(t.powerW).toBeNull(); expect(t.verifiedParts).toBe(0)
  })
  it('detects mobility class', () => { expect(mobilityOf(buildTemplate('rover')!)).toBe('Wheeled'); expect(mobilityOf(buildTemplate('humanoid')!)).toBe('Legged') })
})

describe('store: undo/redo & autosave recovery', () => {
  beforeEach(() => { useStudio.getState().newBlank() })
  it('undoes and redoes edits', () => {
    const s = useStudio.getState(); s.add('body-capsule'); s.add('head-round')
    expect(useStudio.getState().design.parts).toHaveLength(2)
    useStudio.getState().undo(); expect(useStudio.getState().design.parts).toHaveLength(1)
    useStudio.getState().redo(); expect(useStudio.getState().design.parts).toHaveLength(2)
  })
  it('autosaves to IndexedDB after debounce and recovers', async () => {
    useStudio.getState().add('body-capsule')
    await new Promise(r => setTimeout(r, 1200))
    const saved = await listLocal()
    expect(saved.some(d => d.id === useStudio.getState().design.id && d.parts.length === 1)).toBe(true)
    expect(useStudio.getState().save).toBe('local') // no backend configured => truthful "Saved on this device"
  })
  it('rejects corrupted persisted data', () => { expect(isValidDesign({ schema: 1, id: 'x', parts: [{ uid: 'a', defId: 'nope', parentUid: null, scale: [1, 1, 1] }], global: {}, meta: {} })).toBe(false) })
})

describe('validation', () => {
  it('parses emails and international phones', () => {
    expect(parseIdentifier(' Test@Example.COM ')).toEqual({ kind: 'email', value: 'test@example.com' })
    expect(parseIdentifier('+971 50 123 4567')).toEqual({ kind: 'phone', value: '+971501234567' })
    expect('error' in parseIdentifier('0501234567')).toBe(true)
  })
  it('enforces password strength', () => { expect(passwordSchema.safeParse('short').success).toBe(false); expect(passwordSchema.safeParse('Str0ngPassw0rd').success).toBe(true) })
  it('requires consent on contact form', () => { expect(contactSchema.safeParse({ name: 'Ali', email: 'a@b.co', topic: 'general', message: 'Hello there friend', consent: false }).success).toBe(false) })
})
