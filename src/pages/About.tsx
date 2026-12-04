import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'
export default function About() {
  useSeo('About', 'About ROQIOT, the robotics brand of NAJAH AI.')
  return (<div className="container prose section"><h1>About ROQIOT</h1>
    <p className="lead">ROQIOT is the robotics brand of NAJAH AI, starting in the United Arab Emirates.</p>
    <h2>Mission</h2><p>To make robotics approachable: to let people explore, design and learn about robots, and to build trustworthy intelligent machines through careful engineering.</p>
    <h2>Long-term vision</h2><p>ROQIOT’s long-term ambition is to design, develop, manufacture, distribute and support intelligent humanoid robots for homes, companies and workplaces. That is a multi-year goal. Today the focus is Robot Studio, robotics research and learning content, and custom robot enquiries.</p>
    <h2>How we work</h2><p>We label what is real: concepts, prototypes and research are never presented as products for sale, and engineering figures are shown only when verified. All commercial, legal, import, export, manufacturing and regulatory responsibilities are managed by NAJAH AI.</p>
    <p><Link className="btn btn-primary" to="/studio">Open Robot Studio</Link> <Link className="btn" to="/contact">Contact us</Link></p></div>)
}
