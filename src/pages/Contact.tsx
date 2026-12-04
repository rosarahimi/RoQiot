import { useSearchParams } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import InquiryForm from '../components/InquiryForm'
import { usePublishedRobots } from '../content/usePublishedRobots'

export default function Contact() {
  const [search] = useSearchParams()
  const demo = search.get('topic') === 'demo'
  const { robots, loading } = usePublishedRobots()
  const robot = robots.find(entry => entry.id === search.get('robot'))
  const title = demo ? 'Request a demo' : 'Contact ROQIOT'
  useSeo(title, 'Contact ROQIOT, the robotics brand of NAJAH AI.')
  return (
    <div className="container section narrow">
      <h1>{title}</h1>
      <p className="lead">{demo
        ? 'Tell us what you want to see and how you plan to use it. We can discuss a Robot Studio walkthrough or confirm whether a hardware demonstration is available.'
        : 'Contact the ROQIOT team about robotics projects, business inquiries, or support.'}</p>
      {loading && search.has('robot') && !robot ? <p role="status">Loading robot details…</p> : <InquiryForm key={search.toString()} topic={demo ? 'demo' : 'general'} robot={robot?.name} />}
    </div>
  )
}
