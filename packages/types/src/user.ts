// Direct export for User type to avoid re-export issues with Vite
export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: string;
  orgId: string;
  createdAt: Date;
  updatedAt: Date;
}