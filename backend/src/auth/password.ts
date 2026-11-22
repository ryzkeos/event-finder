import bcrypt from 'bcryptjs';
import { config } from '../config.js';

export const hash_password = (plain: string): Promise<string> => bcrypt.hash(plain, config.bcrypt_rounds);

export const verify_password = (plain: string, hash: string): Promise<boolean> => bcrypt.compare(plain, hash);

let dummy_hash: Promise<string> | null = null;

export async function burn_password_check(plain: string): Promise<void> {
  dummy_hash ??= bcrypt.hash('dummy-password-for-timing', config.bcrypt_rounds);
  await bcrypt.compare(plain, await dummy_hash);
}
