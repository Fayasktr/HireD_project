const { Client } = require('pg');
require('dotenv').config();
const client = new Client({ connectionString: process.env.DATABASE_URL });

async function run() {
  await client.connect();
  const u = await client.query("SELECT id, email, password_hash, status FROM users;");
  console.log('USERS_COUNT:', u.rows.length);
  u.rows.forEach(r => console.log(r.id, r.email, r.status));
  const a = await client.query('SELECT user_id, role FROM admins;');
  console.log('ADMINS:', a.rows);
  await client.end();
}

run().catch(console.error);
