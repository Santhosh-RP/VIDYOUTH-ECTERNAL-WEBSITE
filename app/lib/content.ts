/**
 * Site content shared by the current homepage (app/page.tsx) and the cinematic
 * 3D site (app/cinematic). Edit text here once and both pages update.
 */

export const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Programs", href: "#programs" },
  { label: "ISM", href: "#ism" },
  { label: "Partners", href: "#trust" },
  { label: "Docs", href: "/docs/" },
  { label: "Contact", href: "#contact" },
] as const;

export const HERO_FEATURES = [
  { icon: "mentorship", title: "Industry Mentors" },
  { icon: "labs", title: "Hands-on Projects" },
  { icon: "placement", title: "Career-Focused Learning" },
] as const;

export const MVF = [
  {
    icon: "mission",
    label: "Our Mission",
    body: "Our mission is not only to educate talent, but to cultivate the workforce that will power India’s semiconductor future.",
  },
  {
    icon: "vision",
    label: "Our Vision",
    body: "To help shape India’s future as a global leader in semiconductors by empowering a world-class, industry-ready workforce that drives innovation and strengthens the nation’s semiconductor ecosystem.",
  },
  {
    icon: "founder",
    label: "Founders Note",
    body: "India’s semiconductor future will be defined not only by the technology it creates, but by the people who create it. We believe India’s greatest contribution to the global semiconductor industry will be the talent it empowers.\n\nThat belief is the foundation of Vidyouth Intelligence. By empowering people with the right opportunities, knowledge, and ambition today, we believe they will create the innovations, industries, and global impact that define India’s semiconductor future.",
  },
] as const;

export const EMPOWERMENT_WORDS = [
  { label: "Empower", color: "#38bdf8", href: "#about" },
  { label: "Educate", color: "#34d399", href: "#programs" },
  { label: "Employ", color: "#a78bfa", href: "#contact" },
] as const;

export const PROGRAMS = [
  {
    icon: "vlsi",
    title: "VLSI Design Program",
    accent: "#38bdf8",
    items: [
      "Digital Design (Verilog, SystemVerilog)",
      "FPGA Design & Verification",
      "ASIC Flow & Methodologies",
      "Industry-standard EDA Tools",
      "Capstone Projects",
    ],
  },
  {
    icon: "embedded",
    title: "Embedded Systems Program",
    accent: "#34d399",
    items: [
      "C Programming & Data Structures",
      "Microcontrollers & SoC",
      "RTOS & Device Drivers",
      "IoT & Communication Protocols",
      "Hands-on Hardware Labs",
    ],
  },
  {
    icon: "physical",
    title: "Physical Design Program",
    accent: "#a78bfa",
    items: [
      "RTL to GDSII Flow",
      "Floorplanning & Placement",
      "Clock Tree & Routing",
      "Timing & Signoff",
      "Industry Tools: ICC2, PrimeTime",
    ],
  },
] as const;

// SWAP: replace text wordmarks with licensed partner logos when available.
export const HIRING_PARTNERS = [
  "Intel",
  "Qualcomm",
  "NVIDIA",
  "AMD",
  "Texas Instruments",
  "Synopsys",
  "Cadence",
  "Micron",
  "Bosch",
  "NXP",
  "Samsung",
] as const;

export const ISM_OBJECTIVES = [
  "Establish Semiconductor & Display Manufacturing Ecosystem",
  "Promote Design, Innovation & IP Development",
  "Build Skilled Workforce",
  "Strengthen Supply Chain & Global Partnerships",
  "Attract Investments & Drive Industry Growth",
] as const;

export const COLLABORATION = [
  "Industry-relevant curriculum designed with KTSemicon experts",
  "Live projects & real-time design challenges",
  "Mentorship by working professionals",
  "Placement support and hiring connections for trained students",
] as const;

// What every student gets. Deliberately no counts or success rates: the
// institute is new, so the section states commitments, not statistics.
export const TRUST_POINTS = [
  { icon: "mentor", title: "Industry Mentors", text: "Learn from engineers who work in semiconductor design today." },
  { icon: "labs", title: "Hands-on Projects", text: "Build real design flows on industry-standard tools, not just theory." },
  { icon: "placement", title: "Placement Support", text: "Resume reviews, interview preparation and introductions to hiring companies." },
  { icon: "handshake", title: "Built with Industry", text: "Delivered with KTSemicon and aligned to the India Semiconductor Mission." },
] as const;

export const CONTACT_INFO = [
  { icon: "mail", label: "Email", value: "info@vidyouthintelligence.com", href: "mailto:info@vidyouthintelligence.com" },
  { icon: "pin", label: "Location", value: "Hyderabad, India", href: "" },
] as const;

export const PROGRAM_OPTIONS = [
  "VLSI Design Program",
  "Embedded Systems Program",
  "Physical Design Program",
] as const;

export const FAQS = [
  {
    q: "What makes Vidyouth different from other learning platforms?",
    a: "Vidyouth delivers hands-on, industry-led learning designed for careers in Defence, Aerospace, Semiconductors, and emerging technologies. We focus on practical skills, real-world projects, and career readiness.",
  },
  {
    q: "Who can enroll in Vidyouth programs?",
    a: "Our programs welcome students and graduates from STEM backgrounds. Eligibility varies by course.",
  },
  {
    q: "Do I need any prior experience or coding knowledge?",
    a: "No prior experience or coding knowledge is required. We start from the basics and guide you step by step to advanced concepts and real-world applications.",
  },
  {
    q: "How do I know which course is right for me?",
    a: "Our counselors will assess your academic background, interests, and career goals to help you choose the course that's right for you.",
  },
  {
    q: "Will I work on real-world projects?",
    a: "Yes. Project-based learning is at the core of our training. You'll work on practical, industry-relevant projects that help you build a strong portfolio and showcase your skills.",
  },
  {
    q: "Will I receive a certificate after completing the course?",
    a: "Yes! Once you successfully complete the course and meet the completion requirements, you'll receive a Vidyouth Certificate of Completion.",
  },
  {
    q: "Do you offer placement assistance?",
    a: "We provide career support through resume building, interview preparation, and career guidance to help you become job-ready. However, we do not guarantee placements.",
  },
  {
    q: "Does Vidyouth offer Defence-related training?",
    a: "Yes. We offer industry-focused training for Defence, Aerospace, and Strategic Technology careers. Vidyouth is an independent edtech platform with no official government or military affiliation unless explicitly stated.",
  },
  {
    q: "Why should I choose a career in semiconductors?",
    a: "The semiconductor industry is one of the fastest-growing technology sectors, creating high-demand career opportunities in chip design, manufacturing, testing, and electronics. With significant investments in India's semiconductor ecosystem, now is an ideal time for STEM students to build future-ready skills.",
  },
  {
    q: "Is Vidyouth part of KT Semicon?",
    a: "No. Vidyouth is an independent edtech organization. We collaborate with KT Semicon on selected academic initiatives to enhance learning opportunities for our learners.",
  },
] as const;

// Year of the build, IST: the matching milestone glows as the current one.
export const CURRENT_YEAR = String(new Date(Date.now() + 5.5 * 3600 * 1000).getUTCFullYear());

export const ISM_MILESTONES = [
  { year: "2021", text: "India Semiconductor Mission (ISM) launched under the ₹76,000 crore Semicon India Programme." },
  { year: "2022", text: "50% fiscal support introduced for semiconductor and display manufacturing projects." },
  { year: "2023", text: "Global partnerships expanded through Semicon India 2023." },
  { year: "2024", text: "International collaborations strengthened to enhance India's semiconductor ecosystem." },
  { year: "2025", text: "First Made-in-India semiconductor chips showcased; key manufacturing agreements signed." },
  { year: "2026", text: "Semicon 2.0 launched with ₹1.275 lakh crore to accelerate ecosystem growth." },
] as const;

export const ISM_PILLARS = [
  { icon: "vlsi", title: "Design of Chips" },
  { icon: "equipment", title: "Machines & Materials" },
  { icon: "ecosystem", title: "Setting up more Fabs" },
  { icon: "embedded", title: "Strengthening ATMP/OSAT Industry" },
  { icon: "rnd", title: "Research & Development" },
  { icon: "mentor", title: "Talent Development" },
] as const;

export const SOCIALS = [
  { name: "LinkedIn", icon: "linkedin", href: "https://www.linkedin.com/company/vidyouth-intelligence-institute-pvt-ltd/" },
  { name: "Instagram", icon: "instagram", href: "https://www.instagram.com/vidyouthintelligence?igsh=MWpscGVqOWEyODRxNQ==" },
  { name: "YouTube", icon: "youtube", href: "https://www.youtube.com/@vidyouthintelligence" },
  { name: "Twitter", icon: "twitter", href: "https://x.com/VidyouthEdu" },
] as const;

// SWAP: government recognition marks — replace label badges with official logos.
export const RECOGNITION: {
  label: string;
  sub: string;
  tag: string;
  flag?: boolean;
  image?: string;
}[] = [
  { label: "Make in India, Made in India", sub: "", tag: "", image: "/make-in-india-logo-transparent.png" },
  { label: "NSDC", sub: "National Skill Development Corporation", tag: "", image: "/nsdc-transparent.png" },
];

export type LoopNode = { n: number; a: number; t: string };

// Client's sketch. Left loop (Vidyouth Intelligence) runs counter-clockwise
// from the hub over the top and back; the right loop (national ecosystem)
// runs clockwise. Angles leave the hub side (0° left loop, 180° right) free.
export const LOOP_LEFT: LoopNode[] = [
  { n: 1, a: 45, t: "Sign Up / Login" },
  { n: 2, a: 90, t: "Explore Programs" },
  { n: 3, a: 135, t: "Select Program" },
  { n: 4, a: 180, t: "Training" },
  { n: 5, a: -135, t: "Projects & Labs" },
  { n: 6, a: -90, t: "Mentorship" },
  { n: 7, a: -45, t: "Placement Support" },
];

export const LOOP_RIGHT: LoopNode[] = [
  { n: 1, a: 140, t: "ISM" },
  { n: 2, a: 100, t: "Investments" },
  { n: 3, a: 60, t: "Advanced Manufacturing" },
  { n: 4, a: 20, t: "New Jobs Created" },
  { n: 5, a: -20, t: "Skilled Talent Demand" },
  { n: 6, a: -60, t: "Skill Development" },
  { n: 7, a: -100, t: "Talent Supply" },
  { n: 8, a: -140, t: "Industry Growth" },
];

// Highlighted in neon green on the sketch: the alumni -> ISM hand-off and talent supply.
export const LOOP_GREEN = new Set(["ISM", "Talent Supply"]);

// Public serverless endpoint (API Gateway → Lambda → Resend) that emails the
// enquiry to info@vidyouthintelligence.com. Independent of the app servers.
export const CONTACT_ENDPOINT =
  process.env.NEXT_PUBLIC_CONTACT_ENDPOINT || "https://33o3mbswm1.execute-api.ap-south-1.amazonaws.com";
