import { render } from '@testing-library/react';
import { AnimatedLogo } from './AnimatedLogo';
import { FEET } from './logo-paths';

describe('AnimatedLogo', () => {
  it('draws every part of both feet', () => {
    const { container } = render(<AnimatedLogo />);
    const drawn = [...container.querySelectorAll('path')].map((path) => path.getAttribute('d'));
    for (const { sole, arch, toes } of FEET) {
      expect(drawn).toEqual(expect.arrayContaining([sole, arch, ...toes]));
    }
  });

  it('cuts each arch out of its own sole, also with two logos in the page', () => {
    const { container } = render(<><AnimatedLogo /><AnimatedLogo /></>);
    const cut = [...container.querySelectorAll('path[mask]')].map((sole) => {
      const id = sole.getAttribute('mask')?.replace(/^url\(#(.*)\)$/, '$1') ?? '';
      const masks = [...container.querySelectorAll('mask')].filter((mask) => mask.id === id);
      return [sole.getAttribute('d'), masks.map((mask) => mask.querySelector('path')?.getAttribute('d'))];
    });
    const once = FEET.map(({ sole, arch }) => [sole, [arch]]);
    expect(cut).toEqual([...once, ...once]);
  });

  it('starts the second foot later, and each toe after the one before', () => {
    const { container } = render(<AnimatedLogo />);
    const starts = [...container.querySelectorAll<SVGGElement>('svg > g')].map((foot) => foot.style.getPropertyValue('--start'));
    expect(starts).toEqual(['0s', '0.7s']);
    const toes = [...container.querySelectorAll<SVGPathElement>('path[style]')];
    const order = ['0', '1', '2', '3', '4'];
    expect(toes.map((toe) => toe.style.getPropertyValue('--order'))).toEqual([...order, ...order]);
  });

  it('is hidden from screen readers', () => {
    expect(render(<AnimatedLogo />).container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
