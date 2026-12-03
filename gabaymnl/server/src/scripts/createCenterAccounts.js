
const fs = require('fs');
const crypto = require('crypto');
const db = require('../config/db');
const { hashPassword } = require('../utils/password');

async function main() {
  // Mga health center na wala pang account
  const [centers] = await db.execute(
    `SELECT f.id, f.code, f.name
     FROM facilities f
     WHERE f.type = 'health_center'
       AND NOT EXISTS (
         SELECT 1 FROM users u WHERE u.role = 'staff' AND u.facility_id = f.id
       )
     ORDER BY f.id`
  );

  if (!centers.length) {
    console.log('All health centers already have an account.');
    process.exit(0);
  }

  const lines = ['Health Center, Password'];
  for (const c of centers) {
    const password = crypto.randomBytes(5).toString('hex'); // 10 characters
    await db.execute(
      `INSERT INTO users (full_name, email, password_hash, role, facility_id)
       VALUES (?, ?, ?, 'staff', ?)`,
      [`${c.name} Staff`, `${c.code.toLowerCase()}@staff.gabaymnl.local`, hashPassword(password), c.id]
    );
    lines.push(`${c.name}, ${password}`);
    console.log(`Created: ${c.name}  ->  ${password}`);
  }

  fs.writeFileSync('center_accounts.csv', lines.join('\n'));
  console.log('\nSaved to center_accounts.csv. Huwag itong i-upload sa GitHub!');
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});