const crypto = require('crypto');

// Gumagawa ng hash na may kasamang random "salt". Format: salt:hash
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

// Ginagamit sa login: tinitingnan kung tugma ang password sa nakaimbak na hash
function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), test);
}

module.exports = { hashPassword, verifyPassword };