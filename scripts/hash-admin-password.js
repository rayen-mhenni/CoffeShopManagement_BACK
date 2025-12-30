/**
 * Generate bcrypt hash for the admin password.
 * Usage:
 *   ADMIN_PASSWORD=adminCoffeShop2025 npm run seed:admin-hash
 */
const bcrypt = require('bcryptjs');

async function main() {
  const pwd = process.env.ADMIN_PASSWORD;
  if (!pwd) {
    console.error('Missing ADMIN_PASSWORD env var');
    process.exit(1);
  }
  const hash = await bcrypt.hash(pwd, 10);
  console.log('\nADMIN_PASSWORD_HASH=' + hash + '\n');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
