const { Pool, Client } = require('pg');

const dbConfig = {
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
};

async function ensureDatabaseAndTables() {
  // Step 1: Connect to default 'postgres' DB to check/create your DB
  const adminClient = new Client({ ...dbConfig, database: 'postgres' });
  await adminClient.connect();

  const dbName = dbConfig.database;
  const dbExists = await adminClient.query(
    `SELECT 1 FROM pg_database WHERE datname = $1`, [dbName]
  );

  if (dbExists.rowCount === 0) {
    await adminClient.query(`CREATE DATABASE "${dbName}"`);
    console.log(`Database "${dbName}" created.`);
  }
  await adminClient.end();

  // Step 2: Connect to your DB and create tables if not exist
  const pool = new Pool(dbConfig);
  const client = await pool.connect();

  // Table creation SQL (all in one string)
  const tableSql = `
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'viewer',
    profile_image VARCHAR(255),
    token TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS movies (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    thumbnail_url VARCHAR(255) NOT NULL,
    video_url VARCHAR(255) NOT NULL,
    duration VARCHAR(50) NOT NULL,
    rating DECIMAL(2,1) DEFAULT 0,
    views INTEGER DEFAULT 0,
    genre VARCHAR(50),
    is_free BOOLEAN DEFAULT false,
    is_featured BOOLEAN DEFAULT false,
    country VARCHAR(100),
    continent VARCHAR(100),
    uploaded_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS user_watchlist (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    movie_id INTEGER REFERENCES movies(id),
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, movie_id)
  );
  CREATE TABLE IF NOT EXISTS user_history (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    movie_id INTEGER REFERENCES movies(id),
    watched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    progress INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS uploader_applications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    experience TEXT NOT NULL,
    content_type VARCHAR(255) NOT NULL,
    portfolio TEXT,
    motivation TEXT NOT NULL,
    status VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    type VARCHAR(50) NOT NULL,
    start_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    end_date TIMESTAMP NOT NULL,
    status VARCHAR(50) NOT NULL,
    payment_id VARCHAR(255)
  );
  CREATE INDEX IF NOT EXISTS idx_movies_genre ON movies(genre);
  CREATE INDEX IF NOT EXISTS idx_movies_country ON movies(country);
  CREATE INDEX IF NOT EXISTS idx_movies_continent ON movies(continent);
  CREATE INDEX IF NOT EXISTS idx_user_watchlist_user ON user_watchlist(user_id);
  CREATE INDEX IF NOT EXISTS idx_user_history_user ON user_history(user_id);
  `;

  await client.query(tableSql);

  // Insert default user (plain password '123456')
  await client.query(`
    INSERT INTO users (name, email, password, role)
    VALUES ('Admin User', 'admin@example.com', '123456', 'admin')
    ON CONFLICT (email) DO NOTHING;
  `);

  // Insert default movies
  await client.query(`
    INSERT INTO movies (title, description, thumbnail_url, video_url, duration, genre, is_free, country, continent, uploaded_by)
    VALUES
      ('Sample Movie 1', 'A great movie.', 'https://example.com/thumb1.jpg', 'https://example.com/video1.mp4', '120 min', 'Action', true, 'USA', 'North America', 1),
      ('Sample Movie 2', 'Another great movie.', 'https://example.com/thumb2.jpg', 'https://example.com/video2.mp4', '90 min', 'Comedy', false, 'UK', 'Europe', 1)
  `);

  // You can add more default data as needed

  client.release();
  console.log('Database, tables, and default data are ready.');
}

ensureDatabaseAndTables().catch(err => {
  console.error('Database setup error:', err);
  process.exit(1);
});

const pool = new Pool(dbConfig);

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};