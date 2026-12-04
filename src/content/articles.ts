export interface Article { slug: string; title: string; category: 'Education' | 'Comparison' | 'Technology' | 'News'; date: string; summary: string; body: string[]; references: { label: string; url: string }[] }
/** Editorial content authored for ROQIOT. General educational material only; no product claims. */
export const ARTICLES: Article[] = [
  { slug: 'wheels-tracks-or-legs', title: 'Wheels, tracks or legs? Choosing a robot’s way to move', category: 'Comparison', date: '2026-12-04',
    summary: 'A plain-language comparison of the three common locomotion families and the trade-offs behind each.',
    body: [
      'Almost every mobile robot is built around one of three locomotion families. Each solves a different problem, and the choice affects cost, complexity, battery life and where the robot can operate.',
      'Wheels are the simplest and most energy-efficient option on flat, hard surfaces such as floors, pavements and warehouse aisles. They need few actuators and are easy to control, which is why most educational and indoor service robots use them. Their weakness is rough terrain and stairs.',
      'Tracks spread weight over a larger contact area and grip loose or uneven ground, so they suit outdoor and inspection work. The cost is more friction, higher power consumption and difficulty turning on high-grip surfaces.',
      'Legs can step over obstacles and climb stairs, which makes them attractive for human environments, but they need many more actuators, far more sophisticated balance control and more energy. This is why legged and humanoid robots are an active research field rather than a solved one.',
      'In Robot Studio, ROQIOT treats these as distinct mobility systems: a robot is Wheeled, Tracked or Legged, and mixing them is flagged as unsupported until engineering review says otherwise.'],
    references: [{ label: 'Siegwart, Nourbakhsh & Scaramuzza — Introduction to Autonomous Mobile Robots (MIT Press)', url: 'https://mitpress.mit.edu/9780262015356/introduction-to-autonomous-mobile-robots/' }] },
  { slug: 'sensing-basics', title: 'How robots sense the world: cameras, depth and range sensors', category: 'Education', date: '2026-12-04',
    summary: 'An introduction to the sensors most robots rely on and what each can and cannot do.',
    body: [
      'A robot can only act on what it can measure. Cameras give rich colour images and are the basis of computer vision, but a single camera does not directly tell you how far away things are.',
      'Depth cameras add distance for each pixel, using techniques such as stereo vision or structured light. Range scanners such as LiDAR measure distances with light pulses and are widely used for mapping and obstacle avoidance. Ultrasonic sensors measure distance with sound and are inexpensive, but have a wide beam and low resolution.',
      'No single sensor is best everywhere. Robust systems combine several sensors and fuse their data, so that the weaknesses of one are covered by the strengths of another.'],
    references: [{ label: 'Thrun, Burgard & Fox — Probabilistic Robotics (MIT Press)', url: 'https://mitpress.mit.edu/9780262201629/probabilistic-robotics/' }] },
  { slug: 'why-modular-robots', title: 'Why modular design matters in robotics', category: 'Technology', date: '2026-12-04',
    summary: 'Modularity lets one platform serve many uses. Here is how ROQIOT Robot Studio applies the idea.',
    body: [
      'A modular robot is assembled from standard parts that connect through defined interfaces. Because the interface is fixed, parts can be swapped, upgraded or repaired without redesigning the whole machine.',
      'Robot Studio models this directly. Every component declares which attachment points it needs and offers its own. A head attaches to a neck, a wheel to a wheel mount, a battery to an internal core bay. The editor refuses connections that do not match and checks the finished assembly for missing power, controllers or unsupported combinations.',
      'A visual assembly is only the first step. Before anything is built, ROQIOT engineers must verify mechanical, electrical and safety details.'],
    references: [] },
]
