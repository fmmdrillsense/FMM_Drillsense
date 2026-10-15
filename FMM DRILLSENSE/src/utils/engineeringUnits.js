export const engineeringUnits = {
  lpmToGpm: (value) => value * 0.264172052,
  m3ToBbl: (value) => value * 6.28981077,
  barToPsi: (value) => value * 14.5037738,
  sgToPpg: (value) => value * 8.34540445,
  kNmToKftLb: (value) => value * 0.737562149,
};

export function convert(value, converter) {
  if (value == null || !Number.isFinite(Number(value))) return null;
  return converter(Number(value));
}
