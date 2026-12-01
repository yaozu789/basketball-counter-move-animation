const lengthFactors = { m: 1, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048 } as const;
const massFactors = { kg: 1, g: 0.001, lb: 0.45359237 } as const;
const speedFactors = { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704 } as const;
const accelerationFactors = { "m/s^2": 1, "ft/s^2": 0.3048 } as const;

function converted(value: number, factor: number): number {
  const result = value * factor;
  if (!Number.isFinite(value) || !Number.isFinite(result) || !Number.isFinite(factor))
    throw new RangeError("Unit conversion requires a finite value and known unit");
  return result;
}

export const lengthToMeters = (value: number, unit: keyof typeof lengthFactors) =>
  converted(value, lengthFactors[unit]);
export const metersToLength = (value: number, unit: keyof typeof lengthFactors) =>
  converted(value, 1 / lengthFactors[unit]);
export const massToKg = (value: number, unit: keyof typeof massFactors) =>
  converted(value, massFactors[unit]);
export const kgToMass = (value: number, unit: keyof typeof massFactors) =>
  converted(value, 1 / massFactors[unit]);
export const speedToMps = (value: number, unit: keyof typeof speedFactors) =>
  converted(value, speedFactors[unit]);
export const mpsToSpeed = (value: number, unit: keyof typeof speedFactors) =>
  converted(value, 1 / speedFactors[unit]);
export const accelerationToSI = (value: number, unit: keyof typeof accelerationFactors) =>
  converted(value, accelerationFactors[unit]);
export const accelerationFromSI = (value: number, unit: keyof typeof accelerationFactors) =>
  converted(value, 1 / accelerationFactors[unit]);
