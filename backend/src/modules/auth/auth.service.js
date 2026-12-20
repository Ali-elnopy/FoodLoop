const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../../config/database');
const { AppError } = require('../../utils/errors');

// Pre-computed hash so unknown emails take the same time as wrong passwords.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

async function login(email, password) {
  const errors = [];
  if (!email || typeof email !== 'string') errors.push({ field: 'email', message: 'Email is required' });
  if (!password || typeof password !== 'string') errors.push({ field: 'password', message: 'Password is required' });
  if (errors.length) throw new AppError(400, 'Validation failed', errors);

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  const valid = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !valid) throw new AppError(401, 'Invalid email or password');

  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });
  return {
    token,
    user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role },
  };
}

module.exports = { login };
