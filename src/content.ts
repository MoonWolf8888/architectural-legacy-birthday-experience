/**
 * ✏️  EDIT ME — all personal content lives here.
 *
 * THE FIVE FAMILY PHOTOS: replace these five files, keeping the same names —
 *   src/assets/img/family-1.jpg … family-5.jpg
 * No code changes are needed. They hang on the living-room wall, and nowhere
 * else, so every photo in the house is one of your five.
 */
import family1 from "./assets/img/family-1.jpg";
import family2 from "./assets/img/family-2.jpg";
import family3 from "./assets/img/family-3.jpg";
import family4 from "./assets/img/family-4.jpg";
import family5 from "./assets/img/family-5.jpg";

export interface Memory {
  title: string;
  caption: string;
  date?: string; // shown only when filled in, e.g. "June 2004"
  image: string;
}

/** 01 · Foyer — framed quotes along the hallway */
export const FOYER_QUOTES = [
  "A home is built with walls and beams. A family is built with love and dreams.",
  "The strongest foundations are the ones built through love, patience, and sacrifice.",
  "Every great structure begins with a strong foundation. Thank you for being ours.",
];

/** 02 · Living room — the five family photos */
export const LIVING_MEMORIES: Memory[] = [
  { title: "Little Fingers", caption: "Before we knew any words, we knew whose hand to hold.", date: "", image: family1 },
  { title: "Two Sets of Wheels", caption: "You ran beside us until we could balance — then you let go, and stayed close anyway.", date: "", image: family2 },
  { title: "Paper Boats", caption: "Some of the best things we ever built were made of folded paper and your patience.", date: "", image: family3 },
  { title: "Around the Table", caption: "Seconds were never optional, and nobody left without a story.", date: "", image: family4 },
  { title: "Walking Home", caption: "However far the road went, it always felt short beside you.", date: "", image: family5 },
];

/** 02 · Living room — the feature wall */
export const FAMILY_MESSAGE = {
  title: "To the man who built our home",
  body: [
    "Papa, this house is imaginary, but everything in it is real.",
    "The warmth in these rooms is the warmth you gave us. The strength in these walls is yours. The light left on by the door is the way you always waited up.",
    "Fifty-four years of you — and we are grateful for every single one that we have shared.",
  ],
  signature: "With all our love, your family",
};

/** 03 · Dining room — place cards (up to 8) */
export const PLACE_CARDS = [
  { name: "Mom", message: "Fifty-four looks wonderful on you. Thank you for every ordinary day — they turned out to be the best ones. I would choose this table, and you, all over again." },
  { name: "Your Son", message: "I used to think you could fix anything. Now I know how hard you worked to make it look that easy. Happy birthday, Papa." },
  { name: "Your Daughter", message: "You were my first safe place. You still are. I hope today feels as warm as you have always made home feel." },
  { name: "Grandma", message: "I have watched you grow from my child into someone else's whole world. I could not be prouder." },
  { name: "Uncle", message: "To my brother: still older, still pretending not to be. Cheers to 54 years, and to many more stories." },
  { name: "Everyone", message: "From all of us, one wish: that you finally rest a little, laugh a lot, and let us take care of you for a change." },
];

/** 04 · Study — chronological timeline */
export const TIMELINE: (Omit<Memory, "image"> & { era: string })[] = [
  { era: "Early Life", title: "The Groundwork", caption: "Where the story began — the streets you knew, the people who raised you, and the lessons that stayed. Every foundation is laid before anyone can see it.", date: "" },
  { era: "Milestones", title: "The First Columns", caption: "Studies, first jobs, first big risks. The days when you were still figuring it out, and kept going anyway.", date: "" },
  { era: "Family", title: "Raising the Walls", caption: "A home of your own, and the noise that filled it. Festivals, school mornings, late dinners — the memories we still retell.", date: "" },
  { era: "Accomplishments", title: "Load Bearing", caption: "The work you are proud of, and the quiet wins nobody applauded. You carried more than your share, and you carried it well.", date: "" },
  { era: "Fatherhood", title: "Shelter", caption: "Your greatest project. You taught by doing, protected without announcing it, and loved in a hundred practical ways.", date: "" },
  { era: "Legacy", title: "Still Building", caption: "Fifty-four years in, the drawings are not finished. There are new rooms to add — and this time, we are building them with you.", date: "" },
];
