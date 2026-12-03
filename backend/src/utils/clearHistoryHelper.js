import bcrypt from 'bcryptjs';
import User from '../models/User.js';

/**
 * Re-authenticates the currently logged-in Principal/Admin before destructive history wipe.
 * Throws a 401-annotated error or returns { ok, status, message }.
 */
export const verifyActorPassword = async (userId, password) => {
  const actor = await User.findById(userId).select('+password');
  if (!actor) return { ok: false, status: 401, message: 'Account not found' };

  const match = await bcrypt.compare(password, actor.password);
  if (!match) return { ok: false, status: 401, message: 'Incorrect password' };

  return { ok: true };
};
