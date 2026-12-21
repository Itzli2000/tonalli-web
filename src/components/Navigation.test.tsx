import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Navigation } from './Navigation';

function openAt(path: string) {
  render(<MemoryRouter initialEntries={[path]}><Navigation /></MemoryRouter>);
  return within(screen.getByRole('navigation', { name: 'Secciones' }));
}

describe('Navigation', () => {
  beforeEach(() => vi.stubGlobal('scrollTo', vi.fn()));
  afterEach(() => vi.unstubAllGlobals());

  it('lists the five sections in order', () => {
    const items = openAt('/').getAllByRole('listitem').map((item) => item.textContent?.replace('Próximamente', ''));
    expect(items).toEqual(['Inicio', 'Cuerpo', 'Actividad', 'Entrenos', 'Ajustes']);
  });

  it.each([
    ['/', 'Inicio', 'Ajustes'],
    ['/ajustes', 'Ajustes', 'Inicio'],
  ])('at %s marks only %s as the current page', (path, current, other) => {
    const nav = openAt(path);
    expect(nav.getByRole('link', { name: current })).toHaveAttribute('aria-current', 'page');
    expect(nav.getByRole('link', { name: other })).not.toHaveAttribute('aria-current');
  });

  it.each(['Cuerpo', 'Actividad', 'Entrenos'])('says %s is coming soon and does not link to it', (name) => {
    const nav = openAt('/');
    const item = nav.getAllByRole('listitem').find((li) => li.textContent?.startsWith(name));
    expect(item).toHaveTextContent('Próximamente');
    expect(nav.queryByRole('link', { name: new RegExp(name) })).not.toBeInTheDocument();
  });

  it('only the available sections take the keyboard focus', async () => {
    const nav = openAt('/');
    await userEvent.tab();
    expect(nav.getByRole('link', { name: 'Inicio' })).toHaveFocus();
    await userEvent.tab();
    expect(nav.getByRole('link', { name: 'Ajustes' })).toHaveFocus();
    await userEvent.tab();
    expect(document.body).toHaveFocus();
  });

  it('opens a section from its top', async () => {
    await userEvent.click(openAt('/').getByRole('link', { name: 'Ajustes' }));
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });
});
