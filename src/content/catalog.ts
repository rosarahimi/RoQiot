export type RobotStatus = 'available' | 'quotation' | 'prototype' | 'concept' | 'research' | 'third-party'
export type RobotCategory = 'desktop' | 'educational' | 'drones' | 'dogs' | 'humanoid' | 'custom'
export interface RobotEntry {
  id: string; name: string; category: RobotCategory; status: RobotStatus; summary: string
  template?: string; image?: string; videos: string[]; specs: { label: string; value: string }[]; updated: string
}
export const CATEGORIES: { id: RobotCategory; name: string; blurb: string }[] = [
  { id: 'desktop', name: 'Desktop Robots', blurb: 'Compact companions for desks and learning spaces.' },
  { id: 'educational', name: 'Educational Robots', blurb: 'Hands-on platforms for STEM and robotics education.' },
  { id: 'drones', name: 'Drones', blurb: 'Aerial platforms. Subject to UAE aviation regulation.' },
  { id: 'dogs', name: 'Robotic Dogs', blurb: 'Quadruped platforms for research and inspection.' },
  { id: 'humanoid', name: 'Humanoid Robots', blurb: 'ROQIOT’s long-term programme: intelligent humanoids for homes and workplaces.' },
  { id: 'custom', name: 'Custom Robots', blurb: 'Designed in Robot Studio, reviewed by ROQIOT engineering.' },
]
export const STATUS_INFO: Record<RobotStatus, { label: string; help: string }> = {
  available: { label: 'Available for sale', help: 'Verified for sale by NAJAH AI.' },
  quotation: { label: 'By quotation', help: 'Built to order after engineering review and an approved quotation.' },
  prototype: { label: 'Prototype', help: 'An in-development ROQIOT build. Not for sale.' },
  concept: { label: 'Concept', help: 'A design direction, not a finished product. Not for sale.' },
  research: { label: 'Research subject', help: 'A platform ROQIOT is studying. Not a ROQIOT product.' },
  'third-party': { label: 'Third-party robot', help: 'Made by another company. Listed only with verified details.' },
}
const NA = 'Pending verification'
/** Catalogue seed. Nothing here is marked "available": no product has been verified for sale yet.
 *  Replace/extend via the `products` table (see supabase/migrations) once NAJAH AI approves real listings. */
export const ROBOTS: RobotEntry[] = [
  { id: 'desktop-companion', name: 'Desktop companion', category: 'desktop', status: 'concept', template: 'desktop', videos: [], updated: '2026-12-04',
    summary: 'A compact two-wheeled desktop robot with an expressive face display, microphone and speaker. Explore and modify the concept in Robot Studio.',
    specs: [{ label: 'Weight', value: NA }, { label: 'Battery life', value: NA }, { label: 'Dimensions', value: NA }] },
  { id: 'edu-rover', name: 'Educational rover', category: 'educational', status: 'concept', template: 'rover', videos: [], updated: '2026-12-04',
    summary: 'A four-wheel platform with camera, ultrasonic sensor and range scanner mounts for classroom robotics concepts.',
    specs: [{ label: 'Payload', value: NA }, { label: 'Runtime', value: NA }, { label: 'Dimensions', value: NA }] },
  { id: 'quadruped-study', name: 'Quadruped platform', category: 'dogs', status: 'research', template: 'quadruped', videos: [], updated: '2026-12-04',
    summary: 'A robotic-dog layout used to study legged locomotion and modular leg assemblies.',
    specs: [{ label: 'Degrees of freedom', value: NA }, { label: 'Weight', value: NA }] },
  { id: 'humanoid-programme', name: 'ROQIOT humanoid platform', category: 'humanoid', status: 'research', template: 'humanoid', videos: [], updated: '2026-12-04',
    summary: 'The long-term programme: design, develop, manufacture, distribute and support intelligent humanoid robots. The 3D model shows a configurable layout, not a finished robot.',
    specs: [{ label: 'Status', value: 'Research & architecture' }, { label: 'Specifications', value: NA }] },
  { id: 'custom-build', name: 'Custom robot build', category: 'custom', status: 'quotation', videos: [], updated: '2026-12-04',
    summary: 'Design a robot in Robot Studio and submit it for engineering review. ROQIOT replies with a feasibility assessment and, where appropriate, a quotation.',
    specs: [{ label: 'Process', value: 'Design → review → quotation → approval' }, { label: 'Price', value: 'Set by NAJAH AI after review' }] },
]
