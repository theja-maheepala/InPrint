export type AuthFormState = {
  errors?: {
    email?: string[];
    password?: string[];
    name?: string[];
    role?: string[];
    newPassword?: string[];
    confirmPassword?: string[];
  };
  message?: string;
  temporaryPassword?: string;
  createdEmail?: string;
  success?: boolean;
};

export type ManagedUser = {
  id: number;
  email: string;
  name: string | null;
  role: string;
  mustChangePassword: boolean;
  createdAt: Date | string;
};

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
