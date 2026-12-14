import type { Request, Response } from "express";
import { adminAuth } from "../../config/firebase.js";
import type { AuthRequest } from "../../types/index.js";
import * as authService from "./auth.service.js";

export const register = async (req: Request, res: Response): Promise<void> => {
  const input = req.body as authService.RegisterInput;
  const token = req.headers.authorization?.split("Bearer ")[1];
  let verifiedUid: string | undefined;
  let verifiedEmail: string | undefined;

  if (token) {
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      verifiedUid = decoded.uid;
      verifiedEmail = decoded.email?.toLowerCase();
    } catch {
      // Leave unverified so an existing email cannot be relinked without a valid Firebase token
    }
  }

  const canRelinkByEmail =
    Boolean(verifiedUid && verifiedEmail) &&
    verifiedUid === input.firebaseUid &&
    verifiedEmail === input.email.toLowerCase();

  const user = await authService.findOrCreateUser(input, { canRelinkByEmail });
  res.status(201).json(user);
};

export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  const user = await authService.getUserById(req.user!.dbId);
  res.json(user);
};

export const updateProfile = async (
  req: AuthRequest,
  res: Response,
): Promise<void> => {
  const user = await authService.updateUser(
    req.user!.dbId,
    req.body as authService.UpdateProfileInput,
  );
  res.json(user);
};

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body as { email: string };
  const result = await authService.requestPasswordResetCode(email);
  res.json(result);
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  const { email, code, newPassword } = req.body as {
    email: string;
    code: string;
    newPassword: string;
  };
  const result = await authService.resetPasswordWithCode(email, code, newPassword);
  res.json(result);
};
