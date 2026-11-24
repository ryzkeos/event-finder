export const CATEGORIES = [
  { name: 'Music', icon: 'music' },
  { name: 'Food & Drink', icon: 'utensils' },
  { name: 'Sports', icon: 'trophy' },
  { name: 'Arts & Culture', icon: 'palette' },
  { name: 'Community', icon: 'users' },
  { name: 'Education', icon: 'book' },
];

export const SAMPLE_USERS = [
  { key: 'ana', name: 'Ana Reyes', email: 'ana@example.test' },
  { key: 'ben', name: 'Ben Cruz', email: 'ben@example.test' },
  { key: 'carla', name: 'Carla Santos', email: 'carla@example.test' },
  { key: 'dino', name: 'Dino Lopez', email: 'dino@example.test' },
  { key: 'ella', name: 'Ella Garcia', email: 'ella@example.test' },
  { key: 'faye', name: 'Faye Mendoza', email: 'faye@example.test' },
];

export type When = { day: number; hour: number; duration_h: number } | { from_now_h: number; duration_h: number };

export interface SeedEvent {
  key: string;
  title: string;
  description: string;
  category: string;
  venue_key: string;
  when: When;
  price: number;
  capacity: number | null;
  status: 'draft' | 'published' | 'cancelled';
  tags: string[];
  organizer_name: string;
  contact: string;
  website_url: string | null;
}

export const SAMPLE_EVENTS: SeedEvent[] = [
  {
    key: 'acoustic',
    title: 'Sunset Acoustic Night',
    description: 'Local Singers and Bands Play Relaxed Acoustic Sets by the River as the Sun Goes Down.',
    category: 'Music',
    venue_key: 'F2',
    when: { day: 3, hour: 18, duration_h: 3 },
    price: 0,
    capacity: 150,
    status: 'published',
    tags: ['Acoustic', 'Live Music', 'Outdoor'],
    organizer_name: 'Riverside Music Club',
    contact: 'hello@riversidemusic.example',
    website_url: 'https://example.com/acoustic-night',
  },
  {
    key: 'food_fair',
    title: 'Town Plaza Food Fair',
    description: 'More Than 30 Food Stalls With Local Dishes, Desserts and Drinks. Fun for the Whole Family.',
    category: 'Food & Drink',
    venue_key: 'B2',
    when: { day: 2, hour: 10, duration_h: 10 },
    price: 0,
    capacity: 500,
    status: 'published',
    tags: ['Street Food', 'Family'],
    organizer_name: 'Town Business Council',
    contact: '0917 000 0001',
    website_url: null,
  },
  {
    key: 'fun_run',
    title: 'Fun Run 5K',
    description: 'A Friendly 5 Kilometer Run Around the Town Loop. All Fitness Levels Are Welcome.',
    category: 'Sports',
    venue_key: 'B4',
    when: { day: 5, hour: 6, duration_h: 3 },
    price: 250,
    capacity: 200,
    status: 'published',
    tags: ['Running', 'Fitness', 'Outdoor'],
    organizer_name: 'Greenfield Runners',
    contact: 'run@greenfield.example',
    website_url: 'https://example.com/fun-run',
  },
  {
    key: 'art_walk',
    title: 'Local Art Walk',
    description: 'Walk Through Art Gallery Row and Meet the Artists. Open Studios and Live Painting.',
    category: 'Arts & Culture',
    venue_key: 'D4',
    when: { day: 1, hour: 15, duration_h: 4 },
    price: 0,
    capacity: null,
    status: 'published',
    tags: ['Gallery', 'Walking Tour'],
    organizer_name: 'Gallery Row Association',
    contact: 'info@galleryrow.example',
    website_url: null,
  },
  {
    key: 'coding',
    title: 'Coding for Beginners',
    description: 'A Hands-On Workshop for Students Who Want to Write Their First Program. Bring a Laptop.',
    category: 'Education',
    venue_key: 'E3',
    when: { day: 4, hour: 13, duration_h: 3 },
    price: 150,
    capacity: 30,
    status: 'published',
    tags: ['Workshop', 'Technology', 'Students'],
    organizer_name: 'Town Library',
    contact: 'library@town.example',
    website_url: 'https://example.com/coding',
  },
  {
    key: 'cleanup',
    title: 'Community Clean-Up Drive',
    description: 'Join Your Neighbors to Clean the Streets and the Park. Gloves and Bags Are Provided.',
    category: 'Community',
    venue_key: 'F4',
    when: { day: 6, hour: 7, duration_h: 4 },
    price: 0,
    capacity: 80,
    status: 'published',
    tags: ['Volunteer', 'Environment'],
    organizer_name: 'Community Hall Volunteers',
    contact: '0917 000 0002',
    website_url: null,
  },
  {
    key: 'jazz_harbor',
    title: 'Jazz at the Harbor',
    description: 'An Evening of Live Jazz With Three Bands at the Harbor Arena.',
    category: 'Music',
    venue_key: 'G3',
    when: { day: 7, hour: 19, duration_h: 4 },
    price: 500,
    capacity: 400,
    status: 'published',
    tags: ['Jazz', 'Live Music', 'Night'],
    organizer_name: 'Harbor Arena',
    contact: 'tickets@harborarena.example',
    website_url: 'https://example.com/jazz',
  },
  {
    key: 'science_fair',
    title: 'Science Fair Open Day',
    description: 'Student Science Projects, Live Demos and a Visit to the Museum Galleries.',
    category: 'Education',
    venue_key: 'H2',
    when: { day: 8, hour: 9, duration_h: 7 },
    price: 50,
    capacity: 300,
    status: 'published',
    tags: ['Science', 'Family', 'Students'],
    organizer_name: 'Science Museum',
    contact: 'visit@sciencemuseum.example',
    website_url: null,
  },
  {
    key: 'pottery',
    title: 'Pottery Workshop',
    description: 'Learn to Shape and Glaze a Bowl at the Old Mill. Small Group With a Limited Number of Seats.',
    category: 'Arts & Culture',
    venue_key: 'A3',
    when: { day: 3, hour: 10, duration_h: 3 },
    price: 350,
    capacity: 3,
    status: 'published',
    tags: ['Workshop', 'Crafts'],
    organizer_name: 'Old Mill Studio',
    contact: 'studio@oldmill.example',
    website_url: null,
  },
  {
    key: 'open_mic',
    title: 'Open Mic Lunch',
    description: 'Come for Lunch and Stay for Songs, Poems and Stand-Up From Local Performers.',
    category: 'Music',
    venue_key: 'H4',
    when: { from_now_h: -1, duration_h: 3 },
    price: 0,
    capacity: 60,
    status: 'published',
    tags: ['Open Mic', 'Live Music', 'Food'],
    organizer_name: 'Lakeside Cafe',
    contact: '0917 000 0003',
    website_url: null,
  },
  {
    key: 'movie_night',
    title: 'Rooftop Movie Night',
    description: 'An Outdoor Movie Night at the Civic Center. This Event Was Cancelled by the Organizer.',
    category: 'Arts & Culture',
    venue_key: 'D2',
    when: { day: 4, hour: 19, duration_h: 3 },
    price: 120,
    capacity: 100,
    status: 'cancelled',
    tags: ['Film', 'Night'],
    organizer_name: 'Civic Center',
    contact: 'events@civiccenter.example',
    website_url: null,
  },
  {
    key: 'gala',
    title: 'Winter Charity Gala',
    description: 'A Formal Dinner to Raise Funds for the Town Library. Still Being Planned.',
    category: 'Community',
    venue_key: 'D2',
    when: { day: 14, hour: 18, duration_h: 4 },
    price: 1000,
    capacity: 200,
    status: 'draft',
    tags: ['Charity', 'Formal'],
    organizer_name: 'Civic Center',
    contact: 'events@civiccenter.example',
    website_url: null,
  },
  {
    key: 'book_fair',
    title: 'Spring Book Fair',
    description: 'Used and New Books, Author Talks and Reading Corners for Children.',
    category: 'Education',
    venue_key: 'E3',
    when: { day: -10, hour: 10, duration_h: 7 },
    price: 0,
    capacity: 300,
    status: 'published',
    tags: ['Books', 'Family'],
    organizer_name: 'Town Library',
    contact: 'library@town.example',
    website_url: null,
  },
  {
    key: 'jazz_brunch',
    title: 'Riverside Jazz Brunch',
    description: 'A Slow Morning of Brunch and Live Jazz by the River.',
    category: 'Food & Drink',
    venue_key: 'F2',
    when: { day: -6, hour: 9, duration_h: 4 },
    price: 300,
    capacity: 80,
    status: 'published',
    tags: ['Brunch', 'Jazz'],
    organizer_name: 'Riverside Music Club',
    contact: 'hello@riversidemusic.example',
    website_url: null,
  },
  {
    key: 'soccer_day',
    title: 'Neighborhood Soccer Day',
    description: 'Friendly Matches for All Ages on the Greenfield Pitch.',
    category: 'Sports',
    venue_key: 'B4',
    when: { day: -3, hour: 8, duration_h: 4 },
    price: 0,
    capacity: 100,
    status: 'published',
    tags: ['Soccer', 'Community'],
    organizer_name: 'Greenfield Stadium',
    contact: '0917 000 0004',
    website_url: null,
  },
];

export interface SeedRsvp {
  event: string;
  user: string;
  status: 'going' | 'waitlisted';
}

export const SAMPLE_RSVPS: SeedRsvp[] = [
  { event: 'pottery', user: 'ana', status: 'going' },
  { event: 'pottery', user: 'ben', status: 'going' },
  { event: 'pottery', user: 'carla', status: 'going' },
  { event: 'pottery', user: 'dino', status: 'waitlisted' },
  { event: 'pottery', user: 'ella', status: 'waitlisted' },
  { event: 'acoustic', user: 'ana', status: 'going' },
  { event: 'acoustic', user: 'ben', status: 'going' },
  { event: 'fun_run', user: 'carla', status: 'going' },
  { event: 'jazz_harbor', user: 'faye', status: 'going' },
  { event: 'open_mic', user: 'dino', status: 'going' },
  { event: 'book_fair', user: 'ana', status: 'going' },
  { event: 'book_fair', user: 'ben', status: 'going' },
  { event: 'book_fair', user: 'carla', status: 'going' },
  { event: 'book_fair', user: 'dino', status: 'going' },
  { event: 'jazz_brunch', user: 'ben', status: 'going' },
  { event: 'jazz_brunch', user: 'carla', status: 'going' },
  { event: 'jazz_brunch', user: 'ella', status: 'going' },
  { event: 'soccer_day', user: 'ana', status: 'going' },
  { event: 'soccer_day', user: 'dino', status: 'going' },
  { event: 'soccer_day', user: 'faye', status: 'going' },
];

export interface SeedReview {
  event: string;
  user: string;
  rating: number;
  comment: string;
  is_hidden: boolean;
}

export const SAMPLE_REVIEWS: SeedReview[] = [
  { event: 'book_fair', user: 'ana', rating: 5, comment: 'Great Choice of Books and Friendly Staff.', is_hidden: false },
  { event: 'book_fair', user: 'ben', rating: 4, comment: 'Nice Event, a Bit Crowded in the Afternoon.', is_hidden: false },
  { event: 'book_fair', user: 'dino', rating: 3, comment: 'Good, but the Schedule Was Hard to Follow.', is_hidden: false },
  { event: 'jazz_brunch', user: 'ben', rating: 5, comment: 'Lovely Music and Good Food by the River.', is_hidden: false },
  { event: 'jazz_brunch', user: 'carla', rating: 4, comment: 'Relaxing Morning. The Food Ran Out Early.', is_hidden: false },
  { event: 'jazz_brunch', user: 'ella', rating: 2, comment: 'Not What I Expected.', is_hidden: true },
  { event: 'soccer_day', user: 'ana', rating: 4, comment: 'Fun Games and Good Weather.', is_hidden: false },
  { event: 'soccer_day', user: 'dino', rating: 5, comment: 'Well Organized. See You Next Year.', is_hidden: false },
  { event: 'soccer_day', user: 'faye', rating: 5, comment: 'Great for the Whole Family.', is_hidden: false },
];

export const SAMPLE_FAVORITES: { user: string; event: string }[] = [
  { user: 'ana', event: 'acoustic' },
  { user: 'ana', event: 'jazz_harbor' },
  { user: 'ana', event: 'art_walk' },
  { user: 'ben', event: 'food_fair' },
  { user: 'ben', event: 'fun_run' },
];

export const TRAFFIC_RULES = [
  { day_type: 'weekday', start_hour: 7, end_hour: 9, multiplier: 1.8 },
  { day_type: 'weekday', start_hour: 17, end_hour: 19, multiplier: 2.0 },
];
