import { useState } from 'react';
import type { FilterOption } from '@entities/kindergarten';

interface UseLocalSearchFilterProps {
  initialFilters: FilterOption[];
  onApply: (filters: FilterOption[]) => void;
}

const useLocalSearchFilter = ({ initialFilters, onApply }: UseLocalSearchFilterProps) => {
  const [localFilters, setLocalFilters] = useState(initialFilters);

  const onToggleLocalFilter = (option: FilterOption) => {
    setLocalFilters((filters) => filters.includes(option)
      ? filters.filter((filter) => filter !== option)
      : [...filters, option]
    );
  };

  const onClearLocalFilters = () => setLocalFilters([]);
  const isLocalFilterSelected = (option: FilterOption) => localFilters.includes(option);
  const applyFilters = () => onApply(localFilters);

  return { localFilters, isLocalFilterSelected, onToggleLocalFilter, onClearLocalFilters, applyFilters };
};

export { useLocalSearchFilter };
