import crypto from "node:crypto";
import { prisma } from "../../../lib/db.js";
import { adminAuth } from "../../config/firebase.js";
import { sendEmail } from "../../config/nodemailer.js";
import type { User } from "../../../generated/prisma/client.js";
import type { z } from "zod";
import type { RegisterBodySchema, UpdateProfileBodySchema } from "./auth.schema.js";
import { neo4jDatabase, neo4jDriver } from "../../config/neo4j.js";

const RESET_CODE_TTL_MS = 15 * 60 * 1000;
const MAX_RESET_ATTEMPTS = 5;

interface PasswordResetRecord {
  codeHash: string;
  expiresAt: number;
  attempts: number;
  uid: string;
}

const passwordResetStore = new Map<string, PasswordResetRecord>();

const hashResetCode = (email: string, code: string): string =>
  crypto.createHash("sha256").update(`${email.toLowerCase()}:${code}`).digest("hex");

const pruneExpiredResetCodes = (): void => {
  const now = Date.now();
  for (const [key, record] of passwordResetStore.entries()) {
    if (record.expiresAt <= now) {
      passwordResetStore.delete(key);
    }
  }
};

export type RegisterInput = z.infer<typeof RegisterBodySchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileBodySchema>;

// ── Neo4j preference seeding ──────────────────────────────────────────────────

async function seedUserPreferences(userId: string, cuisines: string[]): Promise<void> {
  const session = neo4jDriver.session({ database: neo4jDatabase });
  try {
    for (const cuisine of cuisines) {
      await session.run(
        `
        MERGE (u:User {id: $userId})
        MERGE (c:Cuisine {name: $cuisine})
        MERGE (u)-[r:PREFERS]->(c)
        ON CREATE SET r.weight = 0.3
        ON MATCH  SET r.weight = r.weight + 0.1
        `,
        { userId, cuisine },
      );
    }
  } finally {
    await session.close();
  }
}

export const findOrCreateUser = async (
  input: RegisterInput,
  options?: { canRelinkByEmail?: boolean },
): Promise<User> => {
  const existing = await prisma.user.findUnique({
    where: { firebaseUid: input.firebaseUid },
  });
  if (existing) return existing;

  const existingByEmail = await prisma.user.findFirst({
    where: { email: { equals: input.email, mode: "insensitive" } },
  });
  if (existingByEmail) {
    if (options?.canRelinkByEmail) {
      return prisma.user.update({
        where: { id: existingByEmail.id },
        data: {
          firebaseUid: input.firebaseUid,
          ...(input.name && !existingByEmail.name ? { name: input.name } : {}),
        },
      });
    }
    throw Object.assign(new Error("An account with this email already exists"), {
      status: 409,
    });
  }

  const hasDiningPrefs = input.cuisines || input.dietaryRestrictions || input.budgetPreference || input.occasions;

  const user = await prisma.user.create({
    data: {
      firebaseUid: input.firebaseUid,
      email: input.email,
      name: input.name,
      phone: input.phone,
      role: input.role ?? "CUSTOMER",
      dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
      preferredLanguage: input.preferredLanguage,
      diningPreferences: hasDiningPrefs
        ? {
            cuisines: input.cuisines ?? [],
            dietaryRestrictions: input.dietaryRestrictions ?? [],
            budgetPreference: input.budgetPreference,
            preferredDiningTimes: [],
            seatingPreferences: [],
            occasions: input.occasions ?? [],
          }
        : undefined,
    },
  });

  // Seed cuisine preferences into Neo4j for immediate AI personalisation
  if (input.cuisines && input.cuisines.length > 0) {
    seedUserPreferences(user.id, input.cuisines).catch((err) =>
      console.error("Neo4j preference seed failed (non-fatal):", err),
    );
  }

  await sendEmail(
    user.email,
    "Welcome to Restaurant Chatbot!",
    `<h2>Welcome ${user.name ?? ""}!</h2>
     <p>Your account is ready. Start discovering restaurants in Colombo today.</p>`,
  ).catch((err) => console.error("Welcome email failed (non-fatal):", err));

  return user;
};

export const getUserById = async (id: string): Promise<User | null> => {
  return prisma.user.findUnique({ where: { id } });
};

export const updateUser = async (
  id: string,
  data: UpdateProfileInput,
): Promise<User> => {
  return prisma.user.update({ where: { id }, data });
};

export const requestPasswordResetCode = async (
  rawEmail: string,
): Promise<{
  message: string;
  expiresInMinutes: number;
  emailSent: boolean;
  devCode?: string;
}> => {
  pruneExpiredResetCodes();
  const email = rawEmail.trim().toLowerCase();

  let firebaseUser;
  try {
    firebaseUser = await adminAuth.getUserByEmail(email);
  } catch {
    throw Object.assign(new Error("No account found with this email address"), {
      status: 404,
    });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  passwordResetStore.set(email, {
    codeHash: hashResetCode(email, code),
    expiresAt: Date.now() + RESET_CODE_TTL_MS,
    attempts: 0,
    uid: firebaseUser.uid,
  });

  let emailSent = false;
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    try {
      await sendEmail(
        email,
        "AgentDine — Your Password Reset Code",
        `<div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color: #47131F;">Reset Your AgentDine Password</h2>
          <p>Use the 6-digit code below to reset your password. This code is valid for <strong>15 minutes</strong>.</p>
          <div style="font-size: 32px; font-weight: 700; letter-spacing: 8px; padding: 16px 24px; background: #F8F4EE; border-radius: 12px; text-align: center; color: #47131F; margin: 20px 0;">
            ${code}
          </div>
          <p style="color: #666; font-size: 13px;">If you did not request a password reset, you can safely ignore this email.</p>
        </div>`,
      );
      emailSent = true;
    } catch (err) {
      console.error("Password reset email failed:", err);
    }
  }

  const isDev = process.env.NODE_ENV !== "production";
  return {
    message: emailSent
      ? "Password reset code sent to your email (valid for 15 minutes)."
      : "Password reset code generated (valid for 15 minutes).",
    expiresInMinutes: 15,
    emailSent,
    ...(isDev && !emailSent ? { devCode: code } : {}),
  };
};

export const resetPasswordWithCode = async (
  rawEmail: string,
  code: string,
  newPassword: string,
): Promise<{ message: string }> => {
  pruneExpiredResetCodes();
  const email = rawEmail.trim().toLowerCase();
  const record = passwordResetStore.get(email);

  if (!record || record.expiresAt <= Date.now()) {
    passwordResetStore.delete(email);
    throw Object.assign(
      new Error("Reset code has expired or was not requested. Please request a new code."),
      { status: 400 },
    );
  }

  if (record.attempts >= MAX_RESET_ATTEMPTS) {
    passwordResetStore.delete(email);
    throw Object.assign(
      new Error("Too many incorrect attempts. Please request a new code."),
      { status: 429 },
    );
  }

  const expectedBuf = Buffer.from(record.codeHash, "hex");
  const actualBuf = Buffer.from(hashResetCode(email, code.trim()), "hex");
  const matches =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!matches) {
    record.attempts += 1;
    throw Object.assign(new Error("Invalid 6-digit reset code. Please try again."), {
      status: 400,
    });
  }

  await adminAuth.updateUser(record.uid, { password: newPassword });
  passwordResetStore.delete(email);

  return { message: "Password reset successfully. You can now sign in with your new password." };
};
