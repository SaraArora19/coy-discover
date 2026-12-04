import type { NewProfile } from "./schema";

/** The single logged-in user. No auth: every request acts as this profile. */
export const CURRENT_USER_ID = 1;

const photo = (set: "women" | "men", n: number) =>
  `https://randomuser.me/api/portraits/${set}/${n}.jpg`;

export const currentUser: NewProfile = {
  id: CURRENT_USER_ID,
  name: "You",
  age: 22,
  photoUrl: photo("women", 1),
  bio: "Just here to see who I click with.",
  location: "Bengaluru",
  interests: ["Music", "Travel", "Coffee"],
};

export const seedProfiles: NewProfile[] = [
  { id: 2, name: "Aarav", age: 23, photoUrl: photo("men", 11), bio: "Weekend trekker, weekday coder. Will trade chai for trail recommendations.", location: "IIT Bombay", interests: ["Trekking", "Coding", "Chai"] },
  { id: 3, name: "Diya", age: 21, photoUrl: photo("women", 12), bio: "Film club president. Ask me about Satyajit Ray.", location: "St. Xavier's, Mumbai", interests: ["Cinema", "Photography", "Poetry"] },
  { id: 4, name: "Kabir", age: 25, photoUrl: photo("men", 14), bio: "Product designer who still sketches on paper first.", location: "Bengaluru", interests: ["Design", "Sketching", "Cycling"] },
  { id: 5, name: "Ananya", age: 22, photoUrl: photo("women", 15), bio: "Debater. I will win the argument about the best biryani.", location: "Hyderabad", interests: ["Debate", "Food", "Podcasts"] },
  { id: 6, name: "Vihaan", age: 24, photoUrl: photo("men", 17), bio: "Guitarist in a band you haven't heard of yet.", location: "Pune", interests: ["Music", "Guitar", "Gigs"] },
  { id: 7, name: "Ishita", age: 20, photoUrl: photo("women", 18), bio: "Biology major, plant parent of 23.", location: "Miranda House, Delhi", interests: ["Plants", "Science", "Baking"] },
  { id: 8, name: "Arjun", age: 26, photoUrl: photo("men", 21), bio: "Runs half marathons, mostly for the breakfast after.", location: "Chennai", interests: ["Running", "Fitness", "Breakfast"] },
  { id: 9, name: "Meera", age: 23, photoUrl: photo("women", 22), bio: "Classical dancer learning to code.", location: "Kochi", interests: ["Dance", "Coding", "Travel"] },
  { id: 10, name: "Rohan", age: 22, photoUrl: photo("men", 24), bio: "Quizzing nerd. Bring your best trivia.", location: "BITS Pilani", interests: ["Quizzing", "History", "Board games"] },
  { id: 11, name: "Saanvi", age: 24, photoUrl: photo("women", 25), bio: "Architect who judges every building I walk into.", location: "Ahmedabad", interests: ["Architecture", "Travel", "Sketching"] },
  { id: 12, name: "Aditya", age: 21, photoUrl: photo("men", 27), bio: "Cricket on Sundays, startup ideas every other day.", location: "IIT Delhi", interests: ["Cricket", "Startups", "Coffee"] },
  { id: 13, name: "Kavya", age: 25, photoUrl: photo("women", 28), bio: "Journalist. Professionally curious.", location: "Delhi", interests: ["Writing", "News", "Coffee"] },
  { id: 14, name: "Reyansh", age: 23, photoUrl: photo("men", 31), bio: "Amateur chef, professional taster.", location: "Kolkata", interests: ["Cooking", "Food", "Football"] },
  { id: 15, name: "Myra", age: 22, photoUrl: photo("women", 32), bio: "Painting murals and overthinking playlists.", location: "NID Ahmedabad", interests: ["Art", "Music", "Murals"] },
  { id: 16, name: "Ishaan", age: 24, photoUrl: photo("men", 34), bio: "Data scientist who believes in gut feelings.", location: "Bengaluru", interests: ["Data", "Chess", "Hiking"] },
  { id: 17, name: "Aadhya", age: 21, photoUrl: photo("women", 35), bio: "Law student. I read the terms and conditions.", location: "NLSIU Bengaluru", interests: ["Law", "Books", "Yoga"] },
  { id: 18, name: "Krishna", age: 27, photoUrl: photo("men", 37), bio: "Photographer chasing golden hour across the Western Ghats.", location: "Mysuru", interests: ["Photography", "Travel", "Nature"] },
  { id: 19, name: "Anika", age: 23, photoUrl: photo("women", 38), bio: "Stand-up comedy open mics are my cardio.", location: "Mumbai", interests: ["Comedy", "Theatre", "Food"] },
  { id: 20, name: "Dhruv", age: 22, photoUrl: photo("men", 41), bio: "Building robots and the occasional IKEA shelf.", location: "IIT Madras", interests: ["Robotics", "Coding", "Gaming"] },
  { id: 21, name: "Pari", age: 24, photoUrl: photo("women", 42), bio: "Marketing by day, salsa by night.", location: "Gurugram", interests: ["Dance", "Marketing", "Travel"] },
  { id: 22, name: "Vivaan", age: 25, photoUrl: photo("men", 44), bio: "Doctor in training. Yes, I'll look at that rash.", location: "AIIMS Delhi", interests: ["Medicine", "Badminton", "Movies"] },
  { id: 23, name: "Navya", age: 20, photoUrl: photo("women", 45), bio: "Economics student with strong opinions on pani puri.", location: "SRCC, Delhi", interests: ["Economics", "Food", "Podcasts"] },
  { id: 24, name: "Atharv", age: 23, photoUrl: photo("men", 47), bio: "Swimmer, sci-fi reader, terrible at small talk.", location: "Pune", interests: ["Swimming", "Sci-fi", "Books"] },
  { id: 25, name: "Riya", age: 22, photoUrl: photo("women", 48), bio: "Fashion student who thrifts everything.", location: "NIFT Delhi", interests: ["Fashion", "Thrifting", "Art"] },
  { id: 26, name: "Sai", age: 24, photoUrl: photo("men", 51), bio: "Carnatic violin and Formula 1, don't ask me to pick.", location: "Chennai", interests: ["Music", "F1", "Violin"] },
  { id: 27, name: "Tara", age: 26, photoUrl: photo("women", 52), bio: "UX researcher. I'll ask why five times.", location: "Bengaluru", interests: ["Research", "Design", "Hiking"] },
  { id: 28, name: "Yash", age: 21, photoUrl: photo("men", 54), bio: "Gym in the morning, anime at night.", location: "VIT Vellore", interests: ["Fitness", "Anime", "Gaming"] },
  { id: 29, name: "Zara", age: 23, photoUrl: photo("women", 55), bio: "Bookstore hopper. Recommend me your comfort read.", location: "Jaipur", interests: ["Books", "Writing", "Tea"] },
  { id: 30, name: "Neil", age: 25, photoUrl: photo("men", 57), bio: "Surfing in Goa whenever work lets me.", location: "Goa", interests: ["Surfing", "Beaches", "Music"] },
  { id: 31, name: "Aisha", age: 22, photoUrl: photo("women", 58), bio: "Med student who bakes to de-stress.", location: "Manipal", interests: ["Baking", "Medicine", "Movies"] },
  { id: 32, name: "Karan", age: 24, photoUrl: photo("men", 61), bio: "Mountains over beaches, always.", location: "Chandigarh", interests: ["Trekking", "Camping", "Photography"] },
  { id: 33, name: "Siya", age: 21, photoUrl: photo("women", 62), bio: "Volunteer at an animal shelter. Dogs > people (mostly).", location: "Christ University, Bengaluru", interests: ["Animals", "Volunteering", "Yoga"] },
];

/**
 * Profiles that have already liked the current user, so a demo can produce
 * matches. Spread through the deck on purpose; the feed must not treat them
 * any differently.
 */
export const seedInboundLikeIds = [3, 6, 10, 15, 19, 24, 28, 31];

/** Profiles that have already passed on the current user. */
export const seedInboundPassIds = [5, 12, 22, 30];
