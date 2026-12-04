import { useSeo } from '../lib/seo'
import InquiryForm from '../components/InquiryForm'
const T = [['Manufacturer relationships', 'Component and robot manufacturers interested in working with ROQIOT.'], ['Technology partnerships', 'AI, sensing, software and platform collaborations.'], ['Distributors', 'Regional distribution and resale opportunities, starting with the UAE.'], ['Business collaboration', 'Education, research, enterprise and public-sector projects.']]
export default function Partners() {
  useSeo('Partners', 'Partnership opportunities with ROQIOT, the robotics brand of NAJAH AI.')
  return (<div className="container section"><h1>Partners</h1><p className="lead">ROQIOT welcomes conversations with companies that share our ambition to build useful, trustworthy robots.</p>
    <div className="cards">{T.map(([t, d]) => <div className="card" key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
    <p className="notice">ROQIOT does not currently list any official partners. A company will be named here only after the relationship is verified and approved by NAJAH AI.</p>
    <h2>Start a conversation</h2><InquiryForm topic="partnership" kind="partnership" /></div>)
}
