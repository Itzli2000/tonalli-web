import { formatChange } from './change';
import { SCALE_METRICS } from './scale-metrics';

const value = (key: keyof typeof SCALE_METRICS, figure: number) => {
  const { format, unit } = SCALE_METRICS[key];
  return unit ? `${format(figure)} ${unit}` : format(figure);
};

const change = (key: keyof typeof SCALE_METRICS, figure: number) => {
  const { format, changeUnit } = SCALE_METRICS[key];
  return formatChange(figure, format, changeUnit(figure));
};

describe('SCALE_METRICS', () => {
  it('names the 7 metrics of the scale', () => {
    expect(Object.values(SCALE_METRICS).map(({ name }) => name)).toEqual([
      'Grasa visceral', 'Agua corporal', 'Masa muscular', 'Masa ósea', 'Proteína', 'Metabolismo basal', 'Edad metabólica',
    ]);
  });

  it('writes each value with its unit, visceral fat without one', () => {
    expect(value('visceral_fat', 8)).toBe('8');
    expect(value('body_water_pct', 55)).toBe('55.0 %');
    expect(value('muscle_mass_kg', 38.9)).toBe('38.9 kg');
    expect(value('bone_mass_kg', 3)).toBe('3.0 kg');
    expect(value('protein_pct', 17.8)).toBe('17.8 %');
    expect(value('bmr_kcal', 1710)).toBe('1,710 kcal');
    expect(value('metabolic_age', 33)).toBe('33 años');
  });

  it('writes each change with its sign, water and protein in points', () => {
    expect(change('visceral_fat', -1)).toBe('−1');
    expect(change('body_water_pct', 0.3)).toBe('+0.3 puntos');
    expect(change('muscle_mass_kg', 0.2)).toBe('+0.2 kg');
    expect(change('bone_mass_kg', 0)).toBe('Igual');
    expect(change('protein_pct', -1)).toBe('−1.0 puntos');
    expect(change('bmr_kcal', 5)).toBe('+5 kcal');
    expect(change('metabolic_age', -1)).toBe('−1 año');
    expect(change('metabolic_age', 2)).toBe('+2 años');
  });
});
