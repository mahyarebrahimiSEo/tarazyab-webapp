import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export const env = {
  PORT: Number(process.env.PORT || 4000),
  NODE_ENV: process.env.NODE_ENV || "development",
  DATABASE_URL: process.env.DATABASE_URL || "file:./dev.db",
  REDIS_URL: process.env.REDIS_URL || "",
  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET || "tarazyab_local_dev_access_secret_key_change_in_prod_2026",
  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET || "tarazyab_local_dev_refresh_secret_key_change_in_prod_2026",
  ARGON2_PEPPER:
    process.env.ARGON2_PEPPER || "tarazyab_local_pepper_256bit_secret_key_change_in_prod",
  BFF_HMAC_SECRET:
    process.env.BFF_HMAC_SECRET || "tarazyab_bff_hmac_integrity_key_change_in_prod",
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || "http://localhost:3000",
};
