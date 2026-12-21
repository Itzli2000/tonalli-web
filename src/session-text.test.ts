import { bestSetText } from './session-text';

const none = { weightKg: null, reps: null, durationS: null, distanceM: null };

describe('bestSetText', () => {
  it.each([
    [{ weightKg: 42.5, reps: 9 }, '42.5 kg × 9'],
    // As Ejercicio, whose weights come rounded from the API.
    [{ weightKg: 22.68, reps: 9 }, '22.7 kg × 9'],
    [{ weightKg: 22.68, distanceM: 40 }, '22.7 kg, 40 m'],
    [{ reps: 15 }, '15 repeticiones'],
    [{ weightKg: 0, reps: 15 }, '15 repeticiones'],
    [{ reps: 1 }, '1 repetición'],
    [{ durationS: 60 }, '60 s'],
    [{ durationS: 754 }, '12 min 34 s'],
    [{ durationS: 1200 }, '20 min'],
    [{ distanceM: 400 }, '400 m'],
    [{ distanceM: 2400, durationS: 754 }, '2.4 km, 12 min 34 s'],
    [{ weightKg: 24, distanceM: 40 }, '24 kg, 40 m'],
    [{ weightKg: 40, reps: 9, durationS: 30 }, '40 kg × 9'],
    [{}, null],
  ])('%o is "%s"', (set, text) => {
    expect(bestSetText({ ...none, ...set })).toBe(text);
  });
});
