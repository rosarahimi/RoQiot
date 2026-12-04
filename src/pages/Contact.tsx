import { useSeo } from '../lib/seo'
import InquiryForm from '../components/InquiryForm'
export default function Contact() {
  useSeo('Contact', 'Contact ROQIOT, the robotics brand of NAJAH AI.')
  return (<div className="container section narrow"><h1>Contact</h1><p className="lead">Send us a message or business inquiry. We read every submission.</p><InquiryForm />
    <p className="muted small">Company contact details (telephone, address, email) will be published here once approved by NAJAH AI.</p></div>)
}
