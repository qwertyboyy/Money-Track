import { create } from 'zustand';

type PrivacyState = {
  areAmountsVisible: boolean;
  toggleAmountsVisibility: () => void;
};

export const usePrivacyStore = create<PrivacyState>((set) => ({
  areAmountsVisible: true,
  toggleAmountsVisibility: () => set((state) => ({ areAmountsVisible: !state.areAmountsVisible })),
}));
