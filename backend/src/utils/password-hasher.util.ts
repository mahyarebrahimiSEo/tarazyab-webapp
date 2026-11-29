import argon2 from "argon2";
import crypto from "crypto";
import { env } from "../config/env.config";

/**
 * Doc 04: Argon2id Cryptography + Server-Side 256-bit Pepper
 * Memory Cost: 64MB (65536 KB), Time Cost: 3, Parallelism: 4
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  const peppered = `${plainPassword}:${env.ARGON2_PEPPER}`;
  return argon2.hash(peppered, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
}

export async function verifyPassword(
  storedHash: string,
  plainPassword: string
): Promise<boolean> {
  try {
    const peppered = `${plainPassword}:${env.ARGON2_PEPPER}`;
    return await argon2.verify(storedHash, peppered);
  } catch {
    return false;
  }
}

export function generateSecurePassword(length = 10): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "#@!$%";
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];
  for (let i = chars.length; i < length; i++) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  return chars.sort(() => crypto.randomInt(3) - 1).join("");
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 999999));
}
