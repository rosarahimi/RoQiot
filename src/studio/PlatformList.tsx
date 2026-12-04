import { useState } from 'react'
import { rootPart } from './design'
import { useStudio } from './store'
import { buildTemplate } from './templates'

const platforms = [
  { id: 'humanoid', root: 'h1-torso', image: 'humanoid-programme', name: 'H1 Humanoid', type: 'Biped · research platform' },
  { id: 'optimus-gen3-study', root: 'gen3-torso', image: 'optimus-gen3-study', name: 'Optimus Gen 3 study', type: 'Independent visual reference' },
  { id: 'quadruped', root: 'body-quad', image: 'quadruped-study', name: 'Quadruped', type: 'Four-legged · research platform' },
  { id: 'rover', root: 'chassis-rover', image: 'edu-rover', name: 'Wheeled Rover', type: 'Four-wheel · education' },
  { id: 'desktop', root: 'body-capsule', image: 'desktop-companion', name: 'Desktop Companion', type: 'Compact · interaction' },
]

export function PlatformList({ onOpen }: { onOpen: () => void }) {
  const st = useStudio()
  const [busy, setBusy] = useState<string | null>(null)
  const activeRoot = rootPart(st.design)?.defId

  async function open(id: string) {
    const draft = buildTemplate(id)
    if (!draft || busy) return
    setBusy(id)
    try {
      await st.startTemplate(draft)
      onOpen()
    } catch {
      st.flash('Could not save the design on this device.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="platform-list">
      <p>Choose a platform to start a new design.</p>
      {platforms.map(platform => (
        <button className="platform-card" key={platform.id} disabled={Boolean(busy)}
          data-active={activeRoot === platform.root} onClick={() => void open(platform.id)}>
          <span className="platform-image"><img alt="" src={`${import.meta.env.BASE_URL}renders/${platform.image}.png`} /></span>
          <span><strong>{platform.name}</strong><small>{busy === platform.id ? 'Opening…' : platform.type}</small></span>
          <span aria-hidden="true" className="platform-arrow">›</span>
        </button>
      ))}
    </div>
  )
}
