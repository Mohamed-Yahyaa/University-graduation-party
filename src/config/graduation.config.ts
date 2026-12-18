/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  THE GRADUATION EXPERIENCE — PERSONALIZATION
 * ─────────────────────────────────────────────────────────────────────────────
 *  Everything a creator needs to make this experience their own lives here.
 *  Edit the values below. No other file needs to change.
 *
 *  Photos: drop image files into /public/memories/ and reference them as
 *  "/memories/your-file.jpg". Any memory without `src` renders as an elegant
 *  numbered placeholder frame, so never ship random stock photos.
 *
 *  Music: put an audio file in /public/audio/ and set `audio.musicUrl`.
 *  Without a file, a generative orchestral score is synthesized in-browser.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type SceneId =
  | "invitation"
  | "journey"
  | "hardwork"
  | "memories"
  | "friendship"
  | "reveal"
  | "ceremony"
  | "nextchapter";

export interface Memory {
  /** Path in /public, e.g. "/memories/first-day.jpg". Leave empty for a placeholder. */
  src?: string;
  title: string;
  date: string;
  caption: string;
  story: string;
}

export interface FriendMessage {
  name: string;
  role: string;
  message: string;
  /** Optional portrait in /public. */
  photo?: string;
}

export interface BookStory {
  spine: string;
  title: string;
  year: string;
  /** Left page of the opened book. */
  pageLeft: string;
  /** Right page of the opened book. */
  pageRight: string;
}

export interface DeskPhoto {
  src?: string;
  title: string;
  memory: string;
}

export const graduationConfig = {
  graduate: {
    fullName: "Alexandra Morgan",
    firstName: "Alexandra",
    university: "Royal Meridian University",
    universityShort: "RMU",
    faculty: "Faculty of Engineering & Applied Science",
    degree: "Bachelor of Science in Computer Engineering",
    honours: "with First Class Honours",
    graduationYear: "2026",
    className: "The Class of 2026",
    monogram: "AM",
  },

  invitation: {
    headline: "An extraordinary journey deserves an extraordinary celebration.",
    subline: "You're invited to celebrate a milestone.",
    ceremonyDate: "Saturday, the Twentieth of June",
    venue: "The Great Hall",
  },

  journey: {
    headline: "Every journey begins with a dream.",
    body: "Years ago, it was just an ambition. Today, it is an achievement.",
    startYear: "2022",
  },

  hardWork: {
    messages: ["Countless nights.", "Unforgettable challenges.", "Small victories.", "Big dreams.", "Never giving up."],
    books: [
      {
        spine: "I",
        title: "The First Year",
        year: "2022",
        pageLeft: "The campus felt enormous. I got lost on the way to my first lecture and walked in twenty minutes late.",
        pageRight: "By December I knew every shortcut, and the library had become a second home.",
      },
      {
        spine: "II",
        title: "The Hardest Semester",
        year: "2024",
        pageLeft: "Four exams in five days. A project that crashed at 3 a.m. the night before the deadline.",
        pageRight: "We rebuilt it by sunrise. That was when I learned I could do hard things.",
      },
      {
        spine: "III",
        title: "The Final Thesis",
        year: "2026",
        pageLeft: "Two hundred pages, eleven drafts, and one professor who never stopped believing in the idea.",
        pageRight: "Defended on a Tuesday. Celebrated with pancakes. Remembered forever.",
      },
    ] satisfies BookStory[],
    deskPhotos: [
      { title: "Library, 2 a.m.", memory: "The night the whole study group fell asleep on our notes, and woke up to the cleaner's radio." },
      { title: "First Lab Report", memory: "A grade of 61. Taped above the desk as a promise that the next one would be better. It was." },
    ] satisfies DeskPhoto[],
  },

  memories: {
    headline: "Some moments become memories.",
    subline: "Some memories become part of who we are.",
    items: [
      { title: "First Day", date: "September 2022", caption: "The gates looked taller than they really were.", story: "Replace this with the story behind your very first photo on campus: who took it, what you felt, what you didn't know yet." },
      { title: "The Study Group", date: "March 2023", caption: "Five people, one whiteboard, zero sleep.", story: "Tell the story of the people who made the hardest weeks bearable." },
      { title: "Campus in Autumn", date: "October 2023", caption: "The walk from the library to the river.", story: "Every place has a season when it is most itself. This was ours." },
      { title: "Hackathon Night", date: "February 2024", caption: "36 hours. One prototype. Too much pizza.", story: "Describe the event, the people, and the moment it all clicked." },
      { title: "Field Trip", date: "May 2024", caption: "Somewhere between the lecture notes and the real world.", story: "The day theory became something you could touch." },
      { title: "Spring Festival", date: "April 2025", caption: "Music on the main lawn until midnight.", story: "Write about the night everyone forgot about deadlines." },
      { title: "Thesis Defense", date: "May 2026", caption: "Twenty minutes that took four years.", story: "The questions, the silence, and the moment the committee smiled." },
      { title: "Last Lecture", date: "June 2026", caption: "The final bell, the last notes, a quiet goodbye.", story: "What did it feel like to walk out of that hall for the last time?" },
    ] satisfies Memory[],
  },

  friendship: {
    messages: ["Friends who became family.", "Professors who inspired us.", "Memories we will carry forever.", "An experience that changed us."],
    people: [
      { name: "Sofia", role: "Roommate · 4 years", message: "From instant noodles at midnight to a diploma on stage. I'm so proud of you. Same apartment next year? Just kidding. Mostly." },
      { name: "Prof. Laurent", role: "Thesis Supervisor", message: "Your curiosity made every meeting a pleasure. Keep asking the questions nobody else dares to ask." },
      { name: "Daniel", role: "Lab Partner", message: "We broke three oscilloscopes and fixed one. Best team in the department, no contest." },
      { name: "Mom & Dad", role: "Forever Fans", message: "Every phone call, every exam, every late night: we were with you. Today the whole family celebrates you." },
      { name: "Amira", role: "Study Group", message: "You explained Fourier transforms to me four times and never once sighed. Legend." },
      { name: "Coach Rivera", role: "Rowing Club", message: "5 a.m. on the river taught you discipline. The degree taught you the rest. Go get the world." },
      { name: "Leo", role: "Hackathon Crew", message: "36 hours, one idea, zero regrets. Can't wait to see what you build next." },
    ] satisfies FriendMessage[],
  },

  reveal: {
    lineOne: "The journey was worth it.",
    lineTwo: "You did it!",
  },

  ceremony: {
    headline: "Officially Graduated.",
    body: "An achievement earned through dedication, courage, and perseverance.",
    diplomaConferral:
      "having fulfilled all the requirements prescribed by the University, is hereby admitted to the degree of",
    chancellor: "E. Whitmore",
    chancellorTitle: "Chancellor",
    dean: "R. Okonkwo",
    deanTitle: "Dean of the Faculty",
  },

  finale: {
    lines: ["One chapter ends.", "Another begins.", "The future is yours."],
    congratulations: "Congratulations",
    message: "May your next chapter be even greater than the journey that brought you here.",
    signoff: "Forever Remembered",
  },

  theme: {
    midnight: "#071426",
    academic: "#102B4C",
    gold: "#D8B56D",
    ivory: "#F8F3E9",
    white: "#FFFFFF",
    burgundy: "#682C45",
  },

  audio: {
    /** Optional: "/audio/score.mp3". Empty → generative in-browser score. */
    musicUrl: "",
    musicVolume: 0.55,
    sfxVolume: 0.7,
    enableMusic: true,
    enableSfx: true,
  },

  experience: {
    /** Remove ids to hide chapters. "invitation" is the gate and always shown. */
    scenes: ["invitation", "journey", "hardwork", "memories", "friendship", "reveal", "ceremony", "nextchapter"] as SceneId[],
    /** 0 → calm, 1 → full cinematic motion. Particle density and float amplitude scale with this. */
    animationIntensity: 1,
    /** Viewport heights of scroll per chapter. Higher = slower story. */
    scrollLengthPerScene: 4,
    /** Depth-of-field (desktop, high-end GPUs only). */
    depthOfField: true,
  },
};

export type GraduationConfig = typeof graduationConfig;
