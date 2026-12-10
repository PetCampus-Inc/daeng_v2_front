import { create } from 'zustand';

interface RecordingSupportState {
  /** `null` = 아직 모름 */
  supported: boolean | null;
  setSupported: (value: boolean) => void;
}

const useRecordingSupportStore = create<RecordingSupportState>((set) => ({
  supported: null,
  setSupported: (value) => set({ supported: value }),
}));

export { useRecordingSupportStore };
