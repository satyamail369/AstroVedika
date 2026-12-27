export type Astrologer = {
  id: string;
  name: string;
  title: string;
  experience: number;
  specializations: string[];
  languages: string[];
  rating: number;
  reviews: number;
  price: number;
  online: boolean;
  image: string;
  imageUrl?: string;
  bio: string;
};

export const astrologers: Astrologer[] = [
  {
    id: "ananya-sharma",
    name: "Ananya Sharma",
    title: "Vedic astrologer",
    experience: 12,
    specializations: ["Vedic Astrology", "Career Guidance"],
    languages: ["English", "Hindi"],
    rating: 4.98,
    reviews: 1240,
    price: 35,
    online: true,
    image: "/portraits/ananya.svg",
    bio: "Ananya brings a thoughtful, practical approach to Vedic astrology. Her consultations help you explore career and life questions with clarity and care.",
  },
  {
    id: "rohan-mehta",
    name: "Rohan Mehta",
    title: "Numerology expert",
    experience: 9,
    specializations: ["Numerology", "Career Guidance"],
    languages: ["English", "Hindi"],
    rating: 4.95,
    reviews: 986,
    price: 28,
    online: true,
    image: "/portraits/rohan.svg",
    bio: "Rohan combines years of numerology practice with grounded guidance for life's important choices and new beginnings.",
  },
  {
    id: "meera-iyer",
    name: "Meera Iyer",
    title: "Tarot reader",
    experience: 8,
    specializations: ["Tarot Reading", "Marriage Compatibility"],
    languages: ["English"],
    rating: 4.97,
    reviews: 853,
    price: 32,
    online: false,
    image: "/portraits/meera.svg",
    bio: "Meera creates a warm, judgment-free space for exploring relationships and personal growth through tarot.",
  },
  {
    id: "arjun-rao",
    name: "Arjun Rao",
    title: "Vastu consultant",
    experience: 15,
    specializations: ["Vastu Consultation", "Vedic Astrology"],
    languages: ["English", "Hindi"],
    rating: 4.92,
    reviews: 1102,
    price: 40,
    online: true,
    image: "/portraits/arjun.svg",
    bio: "Arjun offers practical Vastu and astrology consultations for homes, workspaces, and life's transitions.",
  },
];

export const specializations = [
  "Vedic Astrology",
  "Numerology",
  "Tarot Reading",
  "Horoscope",
  "Marriage Compatibility",
  "Career Guidance",
  "Vastu Consultation",
];

export const avatarUrl = (image: string) =>
  image.startsWith("/") ? image : `https://images.unsplash.com/${image}?auto=format&fit=crop&w=640&q=85`;
