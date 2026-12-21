import { create } from 'zustand';

interface WebBottomNavStore {
  isFilterBottomSheetOpen: boolean;
  setFilterBottomSheetOpen: (isOpen: boolean) => void;
  /** 내 주변 탭에서 유치원 바텀시트가 올라와 있는지 */
  isMapDetailSheetOpen: boolean;
  setMapDetailSheetOpen: (isOpen: boolean) => void;
  isSaveOverlayOpen: boolean;
  setSaveOverlayOpen: (isOpen: boolean) => void;
}

const useWebBottomNavStore = create<WebBottomNavStore>((set) => ({
  isFilterBottomSheetOpen: false,
  setFilterBottomSheetOpen: (isOpen) => set({ isFilterBottomSheetOpen: isOpen }),
  isMapDetailSheetOpen: false,
  setMapDetailSheetOpen: (isOpen) => set({ isMapDetailSheetOpen: isOpen }),
  isSaveOverlayOpen: false,
  setSaveOverlayOpen: (isOpen) => set({ isSaveOverlayOpen: isOpen }),
}));

export { useWebBottomNavStore };
