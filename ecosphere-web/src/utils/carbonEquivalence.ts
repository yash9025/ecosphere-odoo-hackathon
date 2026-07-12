/**
 * Converts CO2e (in kg) into relatable everyday statistics.
 */
export const convertCarbonEquivalence = (co2eKg: number) => {
  // 1 tree absorbs ~21 kg of CO2 per year
  const treesNeeded = Number((co2eKg / 21).toFixed(1));
  
  // Average passenger gasoline car emits ~0.12 kg of CO2 per km
  const carKm = Number((co2eKg / 0.12).toFixed(0));

  return {
    treesNeeded,
    carKm,
  };
};
