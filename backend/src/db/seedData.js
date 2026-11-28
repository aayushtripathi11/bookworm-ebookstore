// Seed content for the Book Worm demo store. Covers (title/author/price/format) mirror the wireframes.
// Cover artwork is rendered in the UI from cover_bg / cover_fg, so no image assets are required.

export const CATEGORIES = [
  'Romance', 'Mystery', 'Science Fiction', 'Fantasy', 'Historical', 'Biography', 'Self-help',
  'Memoir', 'Travel', 'Cooking', "Children's", 'Young Adult', 'Comics & Graphic Novels',
  'Poetry', 'Drama', 'Science', 'Philosophy', 'Religion', 'Language Learning',
];

export const PUBLISHERS = ['ABC Publishers', 'Lumen Press', 'Northwind Books', 'Paperleaf', 'Harbor & Co'];

export const COUPONS = [
  { code: 'WELCOME100', discount_type: 'flat', value: 100, min_subtotal: 400 },
  { code: 'BOOK10', discount_type: 'percent', value: 10, min_subtotal: 300 },
];

// [title, writer, publisher, kind, format, price, categories[], section, rating, sold, days, bg, fg, description]
const B = (...a) => a;

export const BOOKS = [
  // --- from the wireframes ---
  B('The Art of Focus', 'Arjun Patel', 'ABC Publishers', 'Non-fiction', 'Paperback', 399, ['Self-help'], 'regular', 4.6, 312, 4, '#f4efe6', '#1f2937',
    'Practical guide to mastering focus & boosting productivity every day.'),
  B('The Art of Learning', 'Raj Patel', 'Lumen Press', 'Non-fiction', 'Paperback', 259, ['Self-help'], 'regular', 4.3, 188, 4, '#dc2626', '#ffffff',
    'Master the mindset and methods for effective lifelong learning.'),
  B('The Path to Success', 'James Wright', 'ABC Publishers', 'Non-fiction', 'Paperback', 359, ['Self-help', 'Biography'], 'regular', 4.4, 241, 4, '#0e7490', '#fde047',
    'A practical guide to achieving goals with clarity and confidence.'),
  B('The Midnight Hour', 'James Adams', 'Northwind Books', 'Fiction', 'Paperback', 299, ['Mystery'], 'bestseller', 4.5, 530, 5, '#14352f', '#f5d28a',
    "Haunting tale of a man's journey & the shadows of a forgotten past."),
  B('Beneath the Stars', 'Jessica Martin', 'Paperleaf', 'Fiction', 'Hard Cover', 499, ['Romance', 'Drama'], 'bestseller', 4.7, 610, 6, '#7c2d12', '#fde68a',
    'A heartwarming tale, where two souls discover who you need.'),
  B('The Final Frontier', 'Laura Mitchell', 'Harbor & Co', 'Fiction', 'Paperback', 359, ['Science Fiction'], 'bestseller', 4.4, 402, 5, '#1d4ed8', '#fef9c3',
    'A mission to space secrets to change humanity forever.'),
  B('Joy of Minimalism', 'Daniel Reed', 'ABC Publishers', 'Non-fiction', 'Paperback', 149, ['Self-help'], 'new', 4.5, 145, 5, '#facc15', '#111827',
    'Declutter your life to uncover peace, clarity, and joy.',
    'Daniel Reed is a productivity coach and advocate for intentional living. His work has helped thousands embrace minimalism as a lifestyle for clarity, freedom, and focus.'),
  B('The Vanishing House', 'Clara Nelson', 'Northwind Books', 'Fiction', 'eBook', 99, ['Mystery', 'Young Adult'], 'new', 4.1, 77, 0, '#0f172a', '#e2e8f0',
    'A chilling mystery unfolds within a house that disappears.'),
  B('The Lost Kitten', 'Emily Parker', 'Paperleaf', 'Fiction', 'Hard Cover', 339, ["Children's"], 'new', 4.8, 95, 4, '#f97316', '#fff7ed',
    'A heartwarming tale of courage, friendship, and feline adventure.'),
  // --- extra catalogue so every category has titles ---
  B('Letters from Lavender Lane', 'Priya Nair', 'Paperleaf', 'Fiction', 'Paperback', 279, ['Romance'], 'regular', 4.2, 120, 5, '#a21caf', '#fae8ff', 'Two strangers, one shared mailbox, and a summer of unsent letters.'),
  B('The Cartographer\'s Secret', 'Helena Voss', 'Northwind Books', 'Fiction', 'Paperback', 329, ['Mystery', 'Historical'], 'regular', 4.3, 205, 5, '#3f2d1d', '#e7c98f', 'A map with one missing island leads a young archivist into danger.'),
  B('Orbit of Silence', 'Kenji Arai', 'Harbor & Co', 'Fiction', 'Paperback', 389, ['Science Fiction'], 'regular', 4.5, 260, 5, '#0b132b', '#5bc0be', 'The last crew on a drifting station must decide what to do with a signal.'),
  B('Dragonglass Crown', 'Mira Sol', 'Lumen Press', 'Fiction', 'Hard Cover', 549, ['Fantasy', 'Young Adult'], 'bestseller', 4.6, 480, 6, '#312e81', '#fcd34d', 'A reluctant heir inherits a crown that whispers.'),
  B('The Ember Court', 'Mira Sol', 'Lumen Press', 'Fiction', 'Paperback', 429, ['Fantasy'], 'regular', 4.4, 330, 5, '#7f1d1d', '#fecaca', 'Politics, fire, and forbidden magic in a court on the brink.'),
  B('Salt Roads of the Empire', 'Tomas Reyes', 'Harbor & Co', 'Non-fiction', 'Paperback', 449, ['Historical'], 'regular', 4.2, 140, 6, '#92400e', '#fef3c7', 'How salt shaped trade, power, and cities across three continents.'),
  B('Ordinary Genius', 'Ananya Rao', 'ABC Publishers', 'Non-fiction', 'Hard Cover', 599, ['Biography', 'Science'], 'regular', 4.6, 175, 6, '#064e3b', '#d1fae5', 'The life of the self-taught mathematician who rewrote a field from a village library.'),
  B('Still Standing', 'Marcus Bell', 'Northwind Books', 'Non-fiction', 'Paperback', 319, ['Memoir'], 'regular', 4.3, 160, 4, '#374151', '#f9fafb', 'A memoir of losing everything and rebuilding one honest day at a time.'),
  B('A Year Without a Map', 'Sofia Alvarez', 'Paperleaf', 'Non-fiction', 'Paperback', 369, ['Memoir', 'Travel'], 'regular', 4.4, 190, 5, '#0369a1', '#e0f2fe', 'Twelve months, eleven countries, no itinerary.'),
  B('Slow Trains of Southeast Asia', 'Hana Lim', 'Lumen Press', 'Non-fiction', 'Paperback', 289, ['Travel'], 'new', 4.0, 65, 4, '#15803d', '#dcfce7', 'A rail traveller\'s guide to the region\'s most scenic and unhurried journeys.'),
  B('One-Pot Wonders', 'Chef Meera Iyer', 'ABC Publishers', 'Non-fiction', 'Hard Cover', 479, ['Cooking'], 'bestseller', 4.7, 520, 5, '#b91c1c', '#fef2f2', 'Eighty weeknight recipes that need one pan and thirty minutes.'),
  B('Spice Route Kitchen', 'Chef Meera Iyer', 'ABC Publishers', 'Non-fiction', 'Paperback', 399, ['Cooking', 'Travel'], 'regular', 4.5, 210, 5, '#c2410c', '#ffedd5', 'Recipes collected along the old spice routes, with the stories behind them.'),
  B('Bedtime for Brave Bears', 'Emily Parker', 'Paperleaf', 'Fiction', 'Hard Cover', 249, ["Children's"], 'regular', 4.6, 300, 4, '#2563eb', '#dbeafe', 'Five gentle stories to help little ones drift off.'),
  B('Skyline Summer', 'Noor Hassan', 'Lumen Press', 'Fiction', 'Paperback', 299, ['Young Adult', 'Romance'], 'regular', 4.1, 130, 5, '#db2777', '#fce7f3', 'One rooftop, one summer, and a friendship that changes shape.'),
  B('Pixel Knights Vol. 1', 'Ravi Menon', 'Harbor & Co', 'Fiction', 'Paperback', 349, ['Comics & Graphic Novels', 'Fantasy'], 'new', 4.3, 85, 5, '#111827', '#22d3ee', 'A graphic novel about game testers who fall into the game.'),
  B('Maps of Rain', 'Ishaan Verma', 'Paperleaf', 'Non-fiction', 'Paperback', 199, ['Poetry'], 'regular', 4.2, 110, 4, '#1e3a5f', '#bfdbfe', 'A collection of quiet poems about monsoon, memory, and home.'),
  B('The Understudy', 'Olivia Hart', 'Northwind Books', 'Fiction', 'Paperback', 259, ['Drama'], 'regular', 4.0, 90, 4, '#581c87', '#f3e8ff', 'Backstage drama on the night the lead disappears.'),
  B('Cosmos in a Cup of Tea', 'Dr. Leela Krishnan', 'Lumen Press', 'Non-fiction', 'Paperback', 379, ['Science'], 'regular', 4.5, 220, 5, '#134e4a', '#ccfbf1', 'Everyday kitchen experiments that explain the physics of the universe.'),
  B('The Examined Morning', 'Arvind Kulkarni', 'Harbor & Co', 'Non-fiction', 'Paperback', 309, ['Philosophy', 'Self-help'], 'regular', 4.2, 135, 5, '#44403c', '#fafaf9', 'Ancient philosophy turned into a daily practice for modern life.'),
  B('What the Mountains Teach', 'Swami Atmanand', 'ABC Publishers', 'Non-fiction', 'eBook', 129, ['Religion', 'Philosophy'], 'regular', 4.3, 98, 0, '#9a3412', '#ffedd5', 'Reflections on faith, silence, and service from a Himalayan retreat.'),
  B('Hindi in 30 Days', 'Neha Sharma', 'Lumen Press', 'Non-fiction', 'Paperback', 229, ['Language Learning'], 'regular', 4.1, 150, 4, '#ea580c', '#fff7ed', 'A friendly step-by-step course for absolute beginners.'),
  B('Speak Spanish Like You Mean It', 'Carlos Duarte', 'Northwind Books', 'Non-fiction', 'Paperback', 269, ['Language Learning'], 'new', 4.4, 70, 5, '#b45309', '#fef3c7', 'Conversation-first Spanish for travellers and curious minds.'),
];

export const WRITER_BIOS = {
  'Daniel Reed': 'Daniel Reed is a writer, minimalist, and productivity coach based in San Francisco. With a passion for intentional living, he has dedicated his career to helping individuals simplify their lives \u2014 one habit, one space, and one thought at a time. He is the author of The Joy of Minimalism.',
};
