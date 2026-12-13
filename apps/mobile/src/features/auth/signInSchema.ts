import { z } from 'zod';

export const MIN_PASSWORD_LENGTH = 8;

export const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters`),
});

export type SignInValues = z.infer<typeof signInSchema>;
