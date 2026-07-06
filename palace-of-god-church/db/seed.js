const pool = require('./pool');
const bcrypt = require('bcryptjs');

const DEFAULT_BOOKS = [
  { title: 'Covenant of Abundance', author: 'Apostle Michael Akpor', price_num: 3500, pages: 280,
    description: 'An in-depth study of biblical prosperity — spiritual, relational, and financial — anchored in the covenant promises of God.',
    preview_content: '<p>Chapter 1: Understanding Covenant<br><br>When God established His covenant with Abraham, He was not merely making a promise — He was entering into a binding, eternal agreement that would shape the destiny of an entire people.</p>' },
  { title: 'The Anatomy of Revival', author: 'Apostle Michael Akpor', price_num: 2800, pages: 224,
    description: 'What does genuine revival look like? This prophetic book traces the pattern of historic revivals and charts a path for the church today.',
    preview_content: '<p>Chapter 1: When Heaven Comes Down<br><br>There are seasons in history when the invisible world presses so close to the visible that ordinary men and women are undone by the weight of glory.</p>' },
  { title: 'Praying Without Ceasing', author: 'Apostle Michael Akpor', price_num: 2200, pages: 196,
    description: 'A practical, theologically grounded guide to maintaining a life of consistent, powerful prayer in the modern world.',
    preview_content: '<p>Chapter 1: The Command We Cannot Ignore<br><br>"Pray without ceasing." Three words. An entire lifestyle.</p>' },
  { title: 'Identity in the Spirit', author: 'Apostle Michael Akpor', price_num: 2500, pages: 210,
    description: 'Who are you, really? This transformative work helps believers discover and inhabit their true identity as children of God.',
    preview_content: '<p>Chapter 1: The Identity Crisis<br><br>The greatest crisis facing the modern believer is not moral failure, theological error, or cultural pressure — it is an identity crisis.</p>' }
];

const DEFAULT_SERMONS = [
  { youtube_id: 'dQw4w9WgXcQ', title: 'The Power of Persistent Prayer', speaker: 'Apostle Michael Akpor', sermon_date: 'Jun 15, 2025', series: 'Prayer Series' },
  { youtube_id: 'dQw4w9WgXcQ', title: 'Walking in Divine Purpose', speaker: 'Apostle Michael Akpor', sermon_date: 'Jun 8, 2025', series: 'Purpose & Identity' },
  { youtube_id: 'dQw4w9WgXcQ', title: 'Breaking Generational Chains', speaker: 'Apostle Michael Akpor', sermon_date: 'Jun 1, 2025', series: 'Freedom Series' },
  { youtube_id: 'dQw4w9WgXcQ', title: 'Faith That Moves Mountains', speaker: 'Apostle Michael Akpor', sermon_date: 'May 25, 2025', series: 'Faith Series' },
  { youtube_id: 'dQw4w9WgXcQ', title: 'The Covenant of Prosperity', speaker: 'Apostle Michael Akpor', sermon_date: 'May 18, 2025', series: 'Covenant Truths' },
  { youtube_id: 'dQw4w9WgXcQ', title: 'Healing Is Your Inheritance', speaker: 'Apostle Michael Akpor', sermon_date: 'May 11, 2025', series: 'Divine Health' }
];

const DEFAULT_EVENTS = [
  { month: 'JUN', day: '22', title: 'Annual Thanksgiving Sunday', event_time: '9:00 AM — 1:00 PM', location: 'Main Auditorium', description: 'A day of praise, testimonies, and gratitude to God for His faithfulness over the years.', tag: 'Worship' },
  { month: 'JUN', day: '28', title: 'Youth Summit 2025', event_time: '10:00 AM — 5:00 PM', location: 'Youth Hall', description: 'Two days of intensive discipleship, workshops, and worship for young adults aged 18–35.', tag: 'Youth' },
  { month: 'JUL', day: '4', title: 'Marriage Enrichment Retreat', event_time: 'Fri–Sun, All Day', location: 'Lekki Retreat Centre', description: 'A weekend getaway for married couples to reconnect, pray, and grow together in Christ.', tag: 'Family' },
  { month: 'JUL', day: '19', title: 'Healing & Deliverance Night', event_time: '7:00 PM Onwards', location: 'Main Auditorium', description: 'Come expecting a miracle. Pastor Emmanuel will minister in healing and the prophetic.', tag: 'Special Service' },
  { month: 'AUG', day: '3', title: 'Back-to-School Outreach', event_time: '9:00 AM — 2:00 PM', location: 'Church Premises', description: 'Free school supplies for children in underserved communities. Volunteers welcome.', tag: 'Outreach' }
];

async function seed() {
  const client = await pool.connect();
  try {
    const { rows: adminRows } = await client.query('SELECT COUNT(*)::int AS c FROM admin_users');
    if (adminRows[0].c === 0 && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);
      await client.query(
        `INSERT INTO admin_users (email, password_hash, role) VALUES ($1,$2,'super_admin')
         ON CONFLICT (email) DO NOTHING`,
        [process.env.ADMIN_EMAIL, hash]
      );
      console.log(`Seeded super_admin account for ${process.env.ADMIN_EMAIL}.`);
    }

    const { rows: bookRows } = await client.query('SELECT COUNT(*)::int AS c FROM books');
    if (bookRows[0].c === 0) {
      for (const b of DEFAULT_BOOKS) {
        await client.query(
          `INSERT INTO books (title, author, price_num, description, pages, preview_content)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [b.title, b.author, b.price_num, b.description, b.pages, b.preview_content]
        );
      }
      console.log('Seeded default books.');
    }

    const { rows: sermonRows } = await client.query('SELECT COUNT(*)::int AS c FROM sermons');
    if (sermonRows[0].c === 0) {
      for (const s of DEFAULT_SERMONS) {
        await client.query(
          `INSERT INTO sermons (youtube_id, title, speaker, sermon_date, series) VALUES ($1,$2,$3,$4,$5)`,
          [s.youtube_id, s.title, s.speaker, s.sermon_date, s.series]
        );
      }
      console.log('Seeded default sermons.');
    }

    const { rows: eventRows } = await client.query('SELECT COUNT(*)::int AS c FROM events');
    if (eventRows[0].c === 0) {
      for (const e of DEFAULT_EVENTS) {
        await client.query(
          `INSERT INTO events (month, day, title, event_time, location, description, tag) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [e.month, e.day, e.title, e.event_time, e.location, e.description, e.tag]
        );
      }
      console.log('Seeded default events.');
    }
  } finally {
    client.release();
  }
}

module.exports = seed;

if (require.main === module) {
  seed().then(() => { console.log('Seed complete.'); process.exit(0); })
    .catch((err) => { console.error(err); process.exit(1); });
}
