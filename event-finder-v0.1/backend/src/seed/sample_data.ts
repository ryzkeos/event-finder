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
    description: 'Local singers and bands play relaxed acoustic sets by the river as the sun goes down.',
    category: 'Music',
    venue_key: 'F2',
    when: { day: 3, hour: 18, duration_h: 3 },
    price: 0,
    capacity: 150,
    status: 'published',
    tags: ['acoustic', 'live music', 'outdoor'],
    organizer_name: 'Riverside Music Club',
    contact: 'hello@riversidemusic.example',
    website_url: 'https://example.com/acoustic-night',
  },
  {
    key: 'food_fair',
    title: 'Town Plaza Food Fair',
    description: 'More than 30 food stalls with local dishes, desserts and drinks. Fun for the whole family.',
    category: 'Food & Drink',
    venue_key: 'B2',
    when: { day: 2, hour: 10, duration_h: 10 },
    price: 0,
    capacity: 500,
    status: 'published',
    tags: ['street food', 'family'],
    organizer_name: 'Town Business Council',
    contact: '0917 000 0001',
    website_url: null,
  },
  {
    key: 'fun_run',
    title: 'Fun Run 5K',
    description: 'A friendly 5 kilometer run around the town loop. All fitness levels are welcome.',
    category: 'Sports',
    venue_key: 'B4',
    when: { day: 5, hour: 6, duration_h: 3 },
    price: 250,
    capacity: 200,
    status: 'published',
    tags: ['running', 'fitness', 'outdoor'],
    organizer_name: 'Greenfield Runners',
    contact: 'run@greenfield.example',
    website_url: 'https://example.com/fun-run',
  },
  {
    key: 'art_walk',
    title: 'Local Art Walk',
    description: 'Walk through Art Gallery Row and meet the artists. Open studios and live painting.',
    category: 'Arts & Culture',
    venue_key: 'D4',
    when: { day: 1, hour: 15, duration_h: 4 },
    price: 0,
    capacity: null,
    status: 'published',
    tags: ['gallery', 'walking tour'],
    organizer_name: 'Gallery Row Association',
    contact: 'info@galleryrow.example',
    website_url: null,
  },
  {
    key: 'coding',
    title: 'Coding for Beginners',
    description: 'A hands-on workshop for students who want to write their first program. Bring a laptop.',
    category: 'Education',
    venue_key: 'E3',
    when: { day: 4, hour: 13, duration_h: 3 },
    price: 150,
    capacity: 30,
    status: 'published',
    tags: ['workshop', 'technology', 'students'],
    organizer_name: 'Town Library',
    contact: 'library@town.example',
    website_url: 'https://example.com/coding',
  },
  {
    key: 'cleanup',
    title: 'Community Clean-up Drive',
    description: 'Join your neighbors to clean the streets and the park. Gloves and bags are provided.',
    category: 'Community',
    venue_key: 'F4',
    when: { day: 6, hour: 7, duration_h: 4 },
    price: 0,
    capacity: 80,
    status: 'published',
    tags: ['volunteer', 'environment'],
    organizer_name: 'Community Hall Volunteers',
    contact: '0917 000 0002',
    website_url: null,
  },
  {
    key: 'jazz_harbor',
    title: 'Jazz at the Harbor',
    description: 'An evening of live jazz with three bands at the Harbor Arena.',
    category: 'Music',
    venue_key: 'G3',
    when: { day: 7, hour: 19, duration_h: 4 },
    price: 500,
    capacity: 400,
    status: 'published',
    tags: ['jazz', 'live music', 'night'],
    organizer_name: 'Harbor Arena',
    contact: 'tickets@harborarena.example',
    website_url: 'https://example.com/jazz',
  },
  {
    key: 'science_fair',
    title: 'Science Fair Open Day',
    description: 'Student science projects, live demos and a visit to the museum galleries.',
    category: 'Education',
    venue_key: 'H2',
    when: { day: 8, hour: 9, duration_h: 7 },
    price: 50,
    capacity: 300,
    status: 'published',
    tags: ['science', 'family', 'students'],
    organizer_name: 'Science Museum',
    contact: 'visit@sciencemuseum.example',
    website_url: null,
  },
  {
    key: 'pottery',
    title: 'Pottery Workshop',
    description: 'Learn to shape and glaze a bowl at the old mill. Small group with a limited number of seats.',
    category: 'Arts & Culture',
    venue_key: 'A3',
    when: { day: 3, hour: 10, duration_h: 3 },
    price: 350,
    capacity: 3,
    status: 'published',
    tags: ['workshop', 'crafts'],
    organizer_name: 'Old Mill Studio',
    contact: 'studio@oldmill.example',
    website_url: null,
  },
  {
    key: 'open_mic',
    title: 'Open Mic Lunch',
    description: 'Come for lunch and stay for songs, poems and stand-up from local performers.',
    category: 'Music',
    venue_key: 'H4',
    when: { from_now_h: -1, duration_h: 3 },
    price: 0,
    capacity: 60,
    status: 'published',
    tags: ['open mic', 'live music', 'food'],
    organizer_name: 'Lakeside Cafe',
    contact: '0917 000 0003',
    website_url: null,
  },
  {
    key: 'movie_night',
    title: 'Rooftop Movie Night',
    description: 'An outdoor movie night at the Civic Center. This event was cancelled by the organizer.',
    category: 'Arts & Culture',
    venue_key: 'D2',
    when: { day: 4, hour: 19, duration_h: 3 },
    price: 120,
    capacity: 100,
    status: 'cancelled',
    tags: ['film', 'night'],
    organizer_name: 'Civic Center',
    contact: 'events@civiccenter.example',
    website_url: null,
  },
  {
    key: 'gala',
    title: 'Winter Charity Gala',
    description: 'A formal dinner to raise funds for the town library. Still being planned.',
    category: 'Community',
    venue_key: 'D2',
    when: { day: 14, hour: 18, duration_h: 4 },
    price: 1000,
    capacity: 200,
    status: 'draft',
    tags: ['charity', 'formal'],
    organizer_name: 'Civic Center',
    contact: 'events@civiccenter.example',
    website_url: null,
  },
  {
    key: 'book_fair',
    title: 'Spring Book Fair',
    description: 'Used and new books, author talks and reading corners for children.',
    category: 'Education',
    venue_key: 'E3',
    when: { day: -10, hour: 10, duration_h: 7 },
    price: 0,
    capacity: 300,
    status: 'published',
    tags: ['books', 'family'],
    organizer_name: 'Town Library',
    contact: 'library@town.example',
    website_url: null,
  },
  {
    key: 'jazz_brunch',
    title: 'Riverside Jazz Brunch',
    description: 'A slow morning of brunch and live jazz by the river.',
    category: 'Food & Drink',
    venue_key: 'F2',
    when: { day: -6, hour: 9, duration_h: 4 },
    price: 300,
    capacity: 80,
    status: 'published',
    tags: ['brunch', 'jazz'],
    organizer_name: 'Riverside Music Club',
    contact: 'hello@riversidemusic.example',
    website_url: null,
  },
  {
    key: 'soccer_day',
    title: 'Neighborhood Soccer Day',
    description: 'Friendly matches for all ages on the Greenfield pitch.',
    category: 'Sports',
    venue_key: 'B4',
    when: { day: -3, hour: 8, duration_h: 4 },
    price: 0,
    capacity: 100,
    status: 'published',
    tags: ['soccer', 'community'],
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
  { event: 'book_fair', user: 'ana', rating: 5, comment: 'Great choice of books and friendly staff.', is_hidden: false },
  { event: 'book_fair', user: 'ben', rating: 4, comment: 'Nice event, a bit crowded in the afternoon.', is_hidden: false },
  { event: 'book_fair', user: 'dino', rating: 3, comment: 'Good, but the schedule was hard to follow.', is_hidden: false },
  { event: 'jazz_brunch', user: 'ben', rating: 5, comment: 'Lovely music and good food by the river.', is_hidden: false },
  { event: 'jazz_brunch', user: 'carla', rating: 4, comment: 'Relaxing morning. The food ran out early.', is_hidden: false },
  { event: 'jazz_brunch', user: 'ella', rating: 2, comment: 'Not what I expected.', is_hidden: true },
  { event: 'soccer_day', user: 'ana', rating: 4, comment: 'Fun games and good weather.', is_hidden: false },
  { event: 'soccer_day', user: 'dino', rating: 5, comment: 'Well organized. See you next year.', is_hidden: false },
  { event: 'soccer_day', user: 'faye', rating: 5, comment: 'Great for the whole family.', is_hidden: false },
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
