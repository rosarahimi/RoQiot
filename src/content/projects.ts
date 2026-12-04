export interface Project { slug: string; name: string; status: 'In development' | 'Planned' | 'Research'; summary: string; timeline: { date: string; event: string }[]; docs: string[] }
export const PROJECTS: Project[] = [
  { slug: 'robot-studio', name: 'ROQIOT Robot Studio', status: 'In development', summary: 'A browser-based 3D robot configurator with modular assembly, compatibility checking, autosave and a quotation workflow.',
    timeline: [{ date: '2026-12', event: 'First functional foundation: 3D engine, component registry, compatibility rules, autosave, quotation workflow.' }, { date: 'Next', event: 'Verified engineering data per component; optimised GLB models; staff review tooling.' }],
    docs: ['Component compatibility rules are documented in the repository (docs/STUDIO.md).'] },
  { slug: 'humanoid-programme', name: 'Humanoid robot programme', status: 'Research', summary: 'The long-term goal: intelligent humanoid robots for homes, companies and workplaces, designed, developed, manufactured, distributed and supported by ROQIOT.',
    timeline: [{ date: 'Now', event: 'Architecture studies and component research.' }], docs: [] },
  { slug: 'education-kits', name: 'Educational robotics concepts', status: 'Planned', summary: 'Concepts for classroom-ready robots and learning material. No product has been announced.', timeline: [{ date: 'TBD', event: 'Scope to be defined by NAJAH AI.' }], docs: [] },
]
