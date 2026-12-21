import { activityName } from './activity-names';

describe('activityName', () => {
  it.each([
    ['strength', 'Fuerza'],
    ['walking', 'Caminata'],
    ['running', 'Carrera'],
    ['stair_climbing', 'Escaleras'],
    ['high_intensity_interval_training', 'Intervalos'],
  ])('names %s in Spanish', (type, name) => {
    expect(activityName(type)).toBe(name);
  });

  it.each(['made_up_sport', '', 'constructor'])('has a name for the unknown type "%s"', (type) => {
    expect(activityName(type)).toBe('Otro entreno');
  });
});
