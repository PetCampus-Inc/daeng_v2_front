import { create } from 'zustand';

interface WebBottomNavStore {
  isFilterBottomSheetOpen: boolean;
  setFilterBottomSheetOpen: (isOpen: boolean) => void;
  isSaveOverlayOpen: boolean;
  setSaveOverlayOpen: (isOpen: boolean) => void;
}

const useWebBottomNavStore = create<WebBottomNavStore>((set) => ({
  isFilterBottomSheetOpen: false,
  setFilterBottomSheetOpen: (isOpen) => set({ isFilterBottomSheetOpen: isOpen }),
  isSaveOverlayOpen: false,
  setSaveOverlayOpen: (isOpen) => set({ isSaveOverlayOpen: isOpen }),
}));

export { useWebBottomNavStore };
