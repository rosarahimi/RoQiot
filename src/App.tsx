import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'

const L = (f: () => Promise<{ default: React.ComponentType }>) => lazy(f)
const Robots = L(() => import('./pages/Robots')); const RobotDetail = L(() => import('./pages/RobotDetail'))
const Research = L(() => import('./pages/Research')); const ArticlePage = L(() => import('./pages/Article'))
const Projects = L(() => import('./pages/Projects')); const ProjectPage = L(() => import('./pages/Project'))
const Media = L(() => import('./pages/Media')); const Partners = L(() => import('./pages/Partners'))
const Support = L(() => import('./pages/Support')); const About = L(() => import('./pages/About')); const Contact = L(() => import('./pages/Contact'))
const Legal = L(() => import('./pages/Legal')); const Auth = L(() => import('./pages/Auth'))
const Dashboard = L(() => import('./pages/Dashboard')); const Admin = L(() => import('./pages/Admin')); const NotFound = L(() => import('./pages/NotFound'))
// The full 3D engine is only fetched when /studio is opened.
const Studio = L(() => import('./studio/StudioPage'))

const Loading = () => <div className="container section" role="status" aria-live="polite"><p className="muted">Loading…</p></div>
export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/studio" element={<Studio />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="robots" element={<Robots />} /><Route path="robots/:id" element={<RobotDetail />} />
          <Route path="research" element={<Research />} /><Route path="research/:slug" element={<ArticlePage />} />
          <Route path="projects" element={<Projects />} /><Route path="projects/:slug" element={<ProjectPage />} />
          <Route path="media" element={<Media />} /><Route path="partners" element={<Partners />} />
          <Route path="support" element={<Support />} /><Route path="about" element={<About />} /><Route path="contact" element={<Contact />} />
          <Route path="legal/:slug" element={<Legal />} /><Route path="auth" element={<Auth />} />
          <Route path="dashboard/*" element={<Dashboard />} /><Route path="admin/*" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
