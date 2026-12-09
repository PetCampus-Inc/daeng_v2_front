import { create } from 'zustand';

interface ForcedUpdateStore {
  /** 앱이 서버가 정한 최소 버전보다 낮아 업데이트가 필요한 상태 */
  isRequired: boolean;
  setRequired: (value: boolean) => void;
}

const useForcedUpdateStore = create<ForcedUpdateStore>((set) => ({
  isRequired: false,
  setRequired: (value) => set({ isRequired: value }),
}));

export { useForcedUpdateStore };
