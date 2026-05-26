import { create } from 'zustand';
import type { UserRole } from '../db/schema';

type RoleState = {
  role: UserRole | null;
  setRole: (role: UserRole) => void;
};

export const useRoleStore = create<RoleState>((set) => ({
  role: null,
  setRole: (role) => set({ role }),
}));

