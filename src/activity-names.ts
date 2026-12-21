/** Apple's workout types, as the API names them. */
const NAMES = new Map([
  ['strength', 'Fuerza'],
  ['walking', 'Caminata'],
  ['running', 'Carrera'],
  ['hiking', 'Senderismo'],
  ['cycling', 'Bicicleta'],
  ['elliptical', 'Elíptica'],
  ['stair_climbing', 'Escaleras'],
  ['stairs', 'Escaleras'],
  ['rowing', 'Remo'],
  ['swimming', 'Natación'],
  ['cardio_dance', 'Baile'],
  ['social_dance', 'Baile'],
  ['dance', 'Baile'],
  ['high_intensity_interval_training', 'Intervalos'],
  ['yoga', 'Yoga'],
  ['pilates', 'Pilates'],
  ['core_training', 'Core'],
  ['flexibility', 'Flexibilidad'],
  ['cooldown', 'Enfriamiento'],
]);

/** What a workout is called in Spanish. */
export const activityName = (type: string): string => NAMES.get(type) ?? 'Otro entreno';
