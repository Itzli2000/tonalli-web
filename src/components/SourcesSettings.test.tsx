import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RenphoUpload } from '@/api/renpho';
import { mockRoutes, type FakeAnswer } from '@/test/mock-fetch';
import { makeSources } from '@/test/sources';
import { SourcesSettings } from './SourcesSettings';

// Made-up values.
const uploaded: RenphoUpload = {
  rowsRead: 12, rowsSkipped: 0, stored: 9, duplicate: 3, from: '2026-01-05', to: '2026-01-15', duplicateFile: false,
};
const csv = () => new File(['made,up'], 'made-up.csv', { type: 'text/csv' });
const list = (...args: Parameters<typeof makeSources>): FakeAnswer => ({ status: 200, body: makeSources(...args) });

const picker = () => screen.getByLabelText<HTMLInputElement>('Archivo CSV de la báscula');
const button = () => screen.getByRole('button', { name: 'Subir CSV' });
const rows = () => screen.getAllByRole('listitem');
const uploads = (fetchMock: ReturnType<typeof mockRoutes>) =>
  fetchMock.mock.calls.filter(([url]) => url === '/renpho/csv').length;

async function ready(routes: Record<string, FakeAnswer | FakeAnswer[]>) {
  const fetchMock = mockRoutes(routes);
  render(<SourcesSettings />);
  await screen.findByText('Báscula');
  return fetchMock;
}

/** An upload that answers when the test says so. */
function slowUpload() {
  let answer!: (response: Response) => void;
  const fetchMock = vi.fn(async (url: string) =>
    url === '/renpho/csv'
      ? new Promise<Response>((resolve) => (answer = resolve))
      : new Response(JSON.stringify(makeSources())),
  );
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, finish: () => act(async () => answer(new Response(JSON.stringify(uploaded)))) };
}

describe('SourcesSettings', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-15T18:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('has one row for each source, with its date and its state', async () => {
    await ready({ '/sources': list({ health: { lastDataAt: '2026-01-15T16:00:00.000Z' }, hevy: { lastRunAt: '2026-01-15T16:00:00.000Z' } }) });
    expect(screen.getByText('De dónde llegan tus datos y cuándo llegó el último.')).toBeInTheDocument();
    const [health, hevy, scale] = rows();
    expect(health).toHaveTextContent('SaludÚltimo dato hace 2 horasAl día');
    expect(hevy).toHaveTextContent('HevySincronizado hace 2 horasAl día');
    expect(scale).toHaveTextContent('BásculaSubido hace 5 díasÚltimo pesaje: 9 eneAl día');
    expect(within(scale).getByRole('button', { name: 'Subir CSV' })).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('gives each state its word', async () => {
    await ready({
      '/sources': list({
        health: { state: 'behind' },
        hevy: { state: 'error' },
        renpho: { state: 'never', lastDataAt: null, lastMeasuredAt: null },
      }),
    });
    const [health, hevy, scale] = rows();
    expect(health).toHaveTextContent('Atrasada');
    expect(hevy).toHaveTextContent('Con error');
    expect(scale).toHaveTextContent('Sin datos todavía');
  });

  it('says it is loading, and offers to retry when it cannot load', async () => {
    mockRoutes({ '/sources': [{ status: 500, body: { error: 'INTERNAL', message: '' } }, list()] });
    render(<SourcesSettings />);
    expect(screen.getByRole('status', { name: 'Cargando fuentes' })).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar tus fuentes');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Báscula')).toBeInTheDocument();
  });

  it('opens the file picker, which takes a CSV, from the button', async () => {
    await ready({ '/sources': list() });
    expect(picker()).toHaveAttribute('accept', '.csv,text/csv');
    const opened = vi.spyOn(picker(), 'click');
    await userEvent.click(button());
    expect(opened).toHaveBeenCalledTimes(1);
  });

  it('marks the button as disabled and spins while it uploads', async () => {
    const { finish } = slowUpload();
    render(<SourcesSettings />);
    await screen.findByText('Báscula');
    await userEvent.upload(picker(), csv());
    const busy = screen.getByRole('button', { name: 'Subiendo…' });
    expect(busy).toHaveAttribute('aria-disabled', 'true');
    expect(busy).toHaveClass('aria-disabled:opacity-50');
    expect(busy.querySelector('.animate-spin')).not.toBeNull();
    await finish();
    expect(button()).not.toHaveAttribute('aria-disabled', 'true');
    expect(button().querySelector('.animate-spin')).toBeNull();
  });

  it('keeps the focus on the button while it uploads, and does not open the picker again', async () => {
    const { finish } = slowUpload();
    render(<SourcesSettings />);
    await screen.findByText('Báscula');
    const trigger = button();
    trigger.focus();
    fireEvent.change(picker(), { target: { files: [csv()] } });
    // A disabled button loses the focus in a browser; jsdom does not show that, so ask for the attribute.
    expect(trigger).not.toHaveAttribute('disabled');
    expect(trigger).toHaveFocus();
    const opened = vi.spyOn(picker(), 'click');
    await userEvent.keyboard('{Enter}');
    expect(opened).not.toHaveBeenCalled();
    await finish();
    expect(trigger).toHaveFocus();
  });

  it('says to a screen reader that it is uploading, in a region that was already there', async () => {
    const { finish } = slowUpload();
    render(<SourcesSettings />);
    await screen.findByText('Báscula');
    const status = within(rows()[2]).getByRole('status');
    expect(status).toBeEmptyDOMElement();
    await userEvent.upload(picker(), csv());
    expect(status).toHaveTextContent('Subiendo…');
    await finish();
    expect(status).toHaveTextContent(/^9 pesajes nuevos/);
  });

  it('sends one upload when the file arrives twice before the screen changes', async () => {
    const { fetchMock, finish } = slowUpload();
    render(<SourcesSettings />);
    await screen.findByText('Báscula');
    const input = picker();
    Object.defineProperty(input, 'files', { value: [csv()] });
    // Both in one act: React has not drawn the disabled button between them.
    act(() => {
      fireEvent.change(input);
      fireEvent.change(input);
    });
    expect(uploads(fetchMock)).toBe(1);
    await finish();
  });

  it('after a good upload says what it did and loads the sources again', async () => {
    const fetchMock = await ready({
      '/sources': [list(), list({ renpho: { lastDataAt: '2026-01-15T18:00:00.000Z' } })],
      '/renpho/csv': { status: 200, body: uploaded },
    });
    await userEvent.upload(picker(), csv());
    const summary = await screen.findByText('9 pesajes nuevos, 3 ya estaban. Del 5 ene 2026 al 15 ene 2026.');
    expect(summary).toHaveAttribute('role', 'status');
    expect(await screen.findByText('Subido hace un momento')).toBeInTheDocument();
    expect(fetchMock.mock.calls.filter(([url]) => url === '/sources')).toHaveLength(2);
    expect(uploads(fetchMock)).toBe(1);
  });

  it('keeps the rows and the summary when the sources cannot be loaded again', async () => {
    await ready({ '/sources': [list(), new Error('offline')], '/renpho/csv': { status: 200, body: uploaded } });
    await userEvent.upload(picker(), csv());
    expect(await screen.findByText(/^9 pesajes nuevos/)).toBeInTheDocument();
    expect(rows()).toHaveLength(3);
  });

  it.each([
    [413, { error: 'PAYLOAD_TOO_LARGE' }, 'El archivo pesa más de 2 MB.'],
    [422, { error: 'INVALID_PAYLOAD', details: ['Fecha', 'Hora'] }, 'No es el CSV de tu báscula: le faltan las columnas Fecha y Hora. No se guardó nada.'],
    [422, { error: 'INVALID_PAYLOAD' }, 'No reconocemos el archivo. Exporta el CSV de la báscula en español.'],
    [500, { error: 'INTERNAL' }, 'No se pudo subir. Intenta de nuevo.'],
  ])('puts a %i under the scale row, which then has an error', async (status, body, text) => {
    await ready({
      '/sources': [list(), list({ renpho: { state: 'error' } })],
      '/renpho/csv': { status, body: { message: '', ...body } },
    });
    await userEvent.upload(picker(), csv());
    const alert = await within(rows()[2]).findByRole('alert');
    expect(alert).toHaveTextContent(text);
    expect(await within(rows()[2]).findByText('Con error')).toBeInTheDocument();
    expect(button()).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('uploads the same file again, and drops the answer before', async () => {
    const fetchMock = await ready({
      '/sources': list(),
      '/renpho/csv': [
        { status: 500, body: { error: 'INTERNAL', message: '' } },
        { status: 200, body: { ...uploaded, duplicateFile: true } },
      ],
    });
    const file = csv();
    await userEvent.upload(picker(), file);
    await screen.findByRole('alert');
    // The field is left empty, or the browser would not report the same file as a change.
    expect(picker().value).toBe('');
    expect(picker().files).toHaveLength(0);
    await userEvent.upload(picker(), file);
    expect(await screen.findByText('Ese archivo ya estaba subido. No se guardó nada nuevo.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(uploads(fetchMock)).toBe(2);
  });

  it('does nothing when the picker is closed without a file', async () => {
    const fetchMock = await ready({ '/sources': list() });
    fireEvent.change(picker(), { target: { files: [] } });
    expect(uploads(fetchMock)).toBe(0);
    expect(button()).toBeEnabled();
  });
});
