import { render } from '@testing-library/react';
import favicon from '../../public/favicon.svg?raw';
import { Logo } from './Logo';

/** The closed shapes of a path, in any order. */
const shapes = (d: string) => d.split('z').map((shape) => shape.trim().replace(/\s+/g, ' ')).filter(Boolean).sort();

describe('Logo', () => {
  it('is the same mark as the favicon', () => {
    const mark = shapes(/<path[^>]* d="([^"]+)"/.exec(favicon)?.[1] ?? '');
    const { container } = render(<Logo />);
    expect(mark).toHaveLength(14);
    expect(shapes(container.querySelector('path')?.getAttribute('d') ?? '')).toEqual(mark);
  });

  it('takes the color of the text and is hidden from screen readers', () => {
    const { container } = render(<Logo className="h-5" />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('fill', 'currentColor');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveClass('h-5');
  });
});
