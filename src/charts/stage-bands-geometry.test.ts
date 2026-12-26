import { placeStages, stagesText } from './stage-bands-geometry';

/** 13 weeks from Monday 2025-10-20; each week is 70 px wide, from 0 to 910. */
const mondays = Array.from({ length: 13 }, (_, week) => {
  const day = new Date(Date.UTC(2025, 9, 20 + week * 7));
  return day.toISOString().slice(0, 10);
});
const x = (week: number) => 35 + week * 70;
const place = (stages: Parameters<typeof placeStages>[0], clip: [number, number] = [0, 910]) => placeStages(stages, mondays, x, clip);
const stage = (name: string, startsOn: string, endsOn: string | null) => ({ id: name, name, startsOn, endsOn });

describe('placeStages', () => {
  it('a stage that starts on a Wednesday starts inside its week', () => {
    const [band] = place([stage('A', '2025-10-29', '2025-11-09')]);
    // The week of 27 Oct goes from 70 to 140; Wednesday is its third day.
    expect(band.left).toBeCloseTo(70 + 2 * 10);
    expect(band.right).toBeCloseTo(210);
    expect(band.continues).toBe(false);
  });

  it('in a chart by days takes its whole days', () => {
    const days = Array.from({ length: 13 }, (_, day) => `2025-12-${String(day + 1).padStart(2, '0')}`);
    const [band] = placeStages([stage('A', '2025-12-03', '2025-12-04')], days, x, [0, 910], 1);
    expect(band.left).toBeCloseTo(140);
    expect(band.right).toBeCloseTo(280);
    expect(band).toMatchObject({ cutBefore: false, continues: false });
  });

  it('one from before the chart is cut at its edge', () => {
    const [band] = place([stage('A', '2025-09-01', '2025-11-02')]);
    expect(band.left).toBe(0);
    expect(band.cutBefore).toBe(true);
    expect(band.right).toBeCloseTo(140);
  });

  it('an open one reaches the end and continues', () => {
    const [band] = place([stage('A', '2025-12-01', null)]);
    expect(band.right).toBe(910);
    expect(band.continues).toBe(true);
  });

  it('an open one reaches the edge of the plot, past the last week', () => {
    const [band] = place([stage('A', '2025-12-01', null)], [0, 950]);
    expect(band.right).toBe(950);
  });

  it('one that ends after the chart continues too', () => {
    const [band] = place([stage('A', '2025-12-01', '2026-03-01')]);
    expect(band.right).toBe(910);
    expect(band.continues).toBe(true);
  });

  it('days between two stages leave a gap', () => {
    const [first, second] = place([stage('A', '2025-10-20', '2025-11-02'), stage('B', '2025-11-10', null)]);
    expect(second.left - first.right).toBeCloseTo(70);
  });

  it('a long name without spaces is cut with an ellipsis', () => {
    const [band] = place([stage('X'.repeat(60), '2025-10-20', '2025-11-16')]);
    expect(band.text).toMatch(/^X+…$/);
    expect(band.text!.length * 6.8).toBeLessThan(band.right - band.left);
  });

  it('a name that fits is whole', () => {
    expect(place([stage('Déficit', '2025-10-20', '2025-11-16')])[0].text).toBe('Déficit');
  });

  it('without room the name has no text', () => {
    expect(place([stage('Mantenimiento', '2026-01-16', null)])[0].text).toBeNull();
  });

  it('a stage outside the chart is left out', () => {
    expect(place([stage('A', '2025-01-01', '2025-02-01')])).toEqual([]);
  });
});

describe('stagesText', () => {
  it('leaves out the year of today', () => {
    const stages = [stage('Etapa A', '2026-01-05', null)];
    expect(stagesText(stages, place(stages), '2026-01-18').description).toBe('Etapas: Etapa A, desde el 5 de enero.');
  });

  it('names the last stage when it has no room', () => {
    const stages = [stage('Déficit', '2025-10-20', '2025-11-16'), stage('Mantenimiento', '2026-01-16', null)];
    expect(stagesText(stages, place(stages), '2026-01-18').note).toBe('La última es Mantenimiento.');
  });

  it('says nothing more when every name fits', () => {
    const stages = [stage('Déficit', '2025-10-20', '2025-11-16')];
    expect(stagesText(stages, place(stages), '2026-01-18').note).toBeNull();
  });

  it('describes every stage with its dates', () => {
    const stages = [stage('Déficit', '2025-09-01', '2025-11-16'), stage('Mantenimiento', '2025-11-24', null)];
    expect(stagesText(stages, place(stages), '2026-01-18').description).toBe(
      'Etapas: Déficit, del 1 de septiembre de 2025 al 16 de noviembre de 2025; Mantenimiento, desde el 24 de noviembre de 2025.',
    );
  });
});
