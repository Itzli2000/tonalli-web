import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch } from '@/test/mock-fetch';
import { currentTheme, startTheme } from '@/theme/theme';
import { ThemePicker } from './ThemePicker';

const NOT_SAVED = 'No se pudo guardar. Se aplicó solo en este dispositivo.';
const OK = { status: 200, body: {} };
const FAILED = { status: 500, body: { error: 'INTERNAL', message: '' } };

const option = (name: string) => screen.getByRole('radio', { name });
const choose = (name: string) => userEvent.click(option(name));
const chosen = () => screen.getAllByRole('radio', { checked: true }).map((item) => item.textContent);
const message = () => screen.getByRole('status');

/** A fetch whose answers the test gives when it wants, in the order of the calls. */
function mockSlowFetch() {
  const answers: ((res: Response) => void)[] = [];
  vi.stubGlobal('fetch', () => new Promise<Response>((answer) => answers.push(answer)));
  return (index: number, { status }: { status: number }) =>
    act(async () => {
      answers[index](new Response('{}', { status }));
      // Each save waits for the one before: let the next one start.
      await new Promise((done) => setTimeout(done));
    });
}

let stop = () => {};
beforeEach(() => {
  localStorage.clear();
  stop = startTheme();
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
  document.documentElement.className = '';
});

describe('ThemePicker', () => {
  it('marks the current theme', () => {
    localStorage.setItem('tonalli-theme', 'light');
    stop();
    stop = startTheme();
    render(<ThemePicker />);
    expect(screen.getByRole('radiogroup', { name: 'Tema' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio').map((item) => item.textContent)).toEqual(['Claro', 'Oscuro', 'Sistema']);
    expect(chosen()).toEqual(['Claro']);
    expect(message()).toBeEmptyDOMElement();
  });

  it('choosing one applies it at once and saves it, without a message', async () => {
    const fetchMock = mockFetch(OK);
    render(<ThemePicker />);
    expect(chosen()).toEqual(['Sistema']);
    await choose('Oscuro');
    expect(document.documentElement).toHaveClass('dark');
    expect(chosen()).toEqual(['Oscuro']);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/settings',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ theme: 'dark' }) }),
    );
    expect(message()).toBeEmptyDOMElement();
  });

  it('tapping the chosen one again leaves it, and saves nothing', async () => {
    const fetchMock = mockFetch();
    render(<ThemePicker />);
    await choose('Sistema');
    expect(chosen()).toEqual(['Sistema']);
    expect(currentTheme()).toBe('system');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('if saving fails, says so and keeps the theme; a choice that is saved takes the message away', async () => {
    mockFetch(FAILED, OK);
    render(<ThemePicker />);
    await choose('Oscuro');
    await vi.waitFor(() => expect(message()).toHaveTextContent(NOT_SAVED));
    expect(chosen()).toEqual(['Oscuro']);
    await choose('Claro');
    await vi.waitFor(() => expect(message()).toBeEmptyDOMElement());
  });

  it('a choice that fails after another one was made does not show the message', async () => {
    const answer = mockSlowFetch();
    render(<ThemePicker />);
    await choose('Oscuro');
    await choose('Claro');
    await answer(0, FAILED);
    expect(message()).toBeEmptyDOMElement();
    await answer(1, OK);
    expect(message()).toBeEmptyDOMElement();
  });

  it('a choice that is saved after another one was made does not take the message away: the last one does', async () => {
    const answer = mockSlowFetch();
    render(<ThemePicker />);
    await choose('Oscuro');
    await answer(0, FAILED);
    await choose('Claro');
    await choose('Sistema');
    await answer(1, OK);
    expect(message()).toHaveTextContent(NOT_SAVED);
    await answer(2, OK);
    expect(message()).toBeEmptyDOMElement();
  });

  it('a result that arrives when it is gone does nothing', async () => {
    const errors = vi.spyOn(console, 'error');
    const answer = mockSlowFetch();
    const { unmount } = render(<ThemePicker />);
    await choose('Oscuro');
    unmount();
    await answer(0, FAILED);
    render(<ThemePicker />);
    expect(message()).toBeEmptyDOMElement();
    expect(chosen()).toEqual(['Oscuro']);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
