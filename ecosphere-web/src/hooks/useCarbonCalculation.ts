import { useMemo } from 'react';

/**
 * Custom hook to calculate and memoize carbon emissions preview.
 */
export const useCarbonCalculation = (quantity: number, co2eFactor: number) => {
  return useMemo(() => {
    if (isNaN(quantity) || quantity <= 0 || isNaN(co2eFactor)) {
      return 0;
    }
    return Number((quantity * co2eFactor).toFixed(2));
  }, [quantity, co2eFactor]);
};
