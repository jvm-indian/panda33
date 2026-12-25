export const CF = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';

export function imgWrap(file: string, w = 2048, q = 90): string {
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(CF + file)}&w=${w}&q=${q}`;
}

export const ASSETS = {
  dolly: CF + 'hf_20261127_075326_45e42d39-00f4-4c74-9c90-5ba233fb43f4.mp4',
  herd: CF + 'hf_20261127_075332_3402758d-81b7-4c2f-a15e-4af2c1d39f3b.mp4',
  grow: CF + 'hf_20261127_075342_e4d5673d-dce5-4f3a-bbf6-b954479997e2.mp4',
  egrets: CF + 'hf_20261127_075346_035c9c3b-fa18-4c20-8e09-5b3ab8ae5c0b.mp4',
  plate1400: imgWrap('hf_20261127_075131_03af1295-d235-4be2-98ac-3762e8b10de0.png', 1400, 90),
  plate2048: imgWrap('hf_20261127_075131_03af1295-d235-4be2-98ac-3762e8b10de0.png', 2048, 90),
  acacia: imgWrap('hf_20261127_075134_28bc20a4-7a98-45c6-8c50-9ab46dfa7187.png', 2048, 90),
  hills: imgWrap('hf_20261127_090756_1f4f07e2-2ea7-49d7-b623-a0587dd288f5.png', 2048, 90),
  ridge: imgWrap('hf_20261127_090759_edf571ce-eb55-4986-96dd-4ece3a90470a.png', 2048, 90),
  huts: imgWrap('hf_20261127_090801_6b5e67c6-077f-4ba2-9179-86abaebda375.png', 2048, 90),
  cloud: imgWrap('hf_20261127_090805_2a28cc34-c9b1-448e-aba8-6abc89cc2de6.png', 2048, 90),
  cards: imgWrap('hf_20261127_075144_175f1302-11c1-4f72-b7ef-35320b7d50e1.png', 2048, 90),
} as const;

export interface ProjectItem {
  id: string;
  slot: 'c1' | 'c2' | 'c3' | 'c4';
  title: string;
  category: string;
  summary: string;
  bullets: string[];
  githubUrl: string;
  bgPosition: string;
}

export const RESUME = {
  fullName: 'Pravallika M',
  wordmark: 'PRAVALLIKA',
  location: 'Bengaluru, Karnataka',
  phone: '+91 9739895755',
  email: 'pravallikam31@gmail.com',
  linkedin: 'https://www.linkedin.com/in/pravallika-m-833396279',
  github: 'https://github.com/pravallikam31-spec',
  resumePdfUrl: '/assets/aistudio/Updated_Resume_abe8d599.pdf',
  heroLabel: 'Information Science · 2027',
  heroInfo: [
    {
      title: 'B.E. ISE · SJBIT',
      sub: 'CGPA 8.61 · SGPA 9.26',
    },
    {
      title: 'Full-Stack & AI',
      sub: 'Java · Python · React',
    },
    {
      title: 'GDG 3rd · SIH Top 5',
      sub: 'Technex Finalist',
    },
  ],
  skillsQuote:
    'JAVA, PYTHON, C & JAVASCRIPT. REACT, TAILWIND, FIREBASE & MYSQL. DATA STRUCTURES, OOP, OS, DBMS & REST APIS.',
  skillsLine: 'GIT · GITHUB · VS CODE · INTELLIJ · SDLC · AGILE · DEBUGGING · TESTING',
  skillGroups: [
    {
      label: 'Programming Languages',
      items: 'Java, Python, C, JavaScript',
    },
    {
      label: 'Computer Science',
      items: 'Data Structures & Algorithms, Object-Oriented Programming, Operating Systems, Computer Networks, DBMS, Software Engineering',
    },
    {
      label: 'Web Technologies',
      items: 'HTML, CSS, React.js, Tailwind CSS',
    },
    {
      label: 'Backend & Database',
      items: 'Firebase, MySQL, Firebase Firestore',
    },
    {
      label: 'Developer Tools',
      items: 'Git, GitHub, VS Code, IntelliJ',
    },
    {
      label: 'Concepts & Practices',
      items: 'REST APIs, SDLC, Agile Development, Debugging, Problem Solving, Testing',
    },
  ],
  education: [
    {
      school: 'SJB Institute of Technology (SJBIT)',
      place: 'Bengaluru, Karnataka',
      degree: 'Bachelor of Engineering in Information Science & Engineering',
      period: '2023 – 2027',
      score: 'CGPA: 8.61/10 — 6th Semester SGPA: 9.26',
      extra: 'Relevant Coursework: Data Structures & Algorithms, Object-Oriented Programming, Operating Systems, Computer Networks, DBMS, Software Engineering',
    },
    {
      school: 'Kumarans PU College',
      place: 'Bengaluru, Karnataka',
      degree: 'Pre-University (Science)',
      period: '2021 – 2023',
      score: 'Percentage: 87.5%',
    },
    {
      school: 'Auden Public School',
      place: 'Bengaluru, Karnataka',
      degree: 'SSLC',
      period: '2021',
      score: 'Percentage: 91.36%',
    },
  ],
  achievements: [
    {
      title: 'Google Developer Groups (GDG) Hackathon 2026',
      detail: 'Secured 3rd Place.',
    },
    {
      title: 'Smart India Hackathon (SIH) 2025',
      detail: 'Selected among the Top 5 teams from 500+ submitted ideas during the institutional evaluation.',
    },
    {
      title: 'Technex 2026 – IIT (BHU), Varanasi',
      detail: 'Finalist in both Eco Hackathon and Eureka after qualifying through two competitive online rounds.',
    },
    {
      title: 'Tata Elxsi Hackathon 2026',
      detail: 'Participated in solving industry-oriented software engineering challenges.',
    },
  ],
  certifications: [
    'AWS Cloud Technical Essentials – Coursera',
    'NPTEL – Patent Law for Engineers and Scientists',
    'NPTEL – Social Networks',
    'Network Support and Security – Cisco Networking Academy Program',
    'Introduction to RPA, UiPath, and Initial Projects – Packt (Coursera)',
  ],
} as const;

export const PROJECTS: ProjectItem[] = [
  {
    id: 'health-drift-ai',
    slot: 'c1',
    title: 'Health Drift AI',
    category: 'AI · Modular Full-Stack',
    summary: 'AI-powered health monitoring platform for early lifestyle-based disease risk prediction.',
    bullets: [
      'Developed an AI-powered health monitoring platform for early lifestyle-based disease risk prediction using a modular frontend and backend architecture.',
      'Built the frontend and backend modules for food tracking, medication reminders, sleep monitoring, and wellness insights.',
    ],
    githubUrl: 'https://github.com/pravallikam31-spec',
    bgPosition: '1% 1%',
  },
  {
    id: 'civicq',
    slot: 'c2',
    title: 'CivicQ',
    category: 'Civic Tech · End-to-End',
    summary: 'Civic issue reporting platform to report and track public infrastructure issues.',
    bullets: [
      'Developed a civic issue reporting platform to enable users to report and track public infrastructure issues.',
      'Independently designed, developed, tested, and deployed the complete application.',
    ],
    githubUrl: 'https://github.com/pravallikam31-spec',
    bgPosition: '99% 1%',
  },
  {
    id: 'temple-to-ayurveda',
    slot: 'c3',
    title: 'Temple to Ayurveda',
    category: 'Sustainability · Frontend',
    summary: 'Converts temple floral waste into value-added Ayurvedic products.',
    bullets: [
      'Developed a platform that converts temple floral waste into value-added Ayurvedic products through sustainable waste management and resource optimization.',
      'Designed the frontend, collaborated on solution development, and presented the project during hackathon evaluations.',
    ],
    githubUrl: 'https://github.com/pravallikam31-spec',
    bgPosition: '1% 99%',
  },
  {
    id: 'nayantara',
    slot: 'c4',
    title: 'Nayantara',
    category: 'AI · Accessibility',
    summary: 'AI-based solution designed for neurodivergent children.',
    bullets: [
      'Contributed to the planning and presentation of an AI-based solution for neurodivergent children.',
      'Assisted in documentation, feature planning, and project demonstrations.',
    ],
    githubUrl: 'https://github.com/pravallikam31-spec',
    bgPosition: '99% 99%',
  },
];
