import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog } from '@/components/ui/dialog';
import { mockFetch } from '@/test/mock-fetch';
import { allowSelect, makeStage } from '@/test/stages';
import { StageForm } from './StageForm';

const field = (name: string) => screen.getByLabelText(name);
const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
const setDay = (name: string, day: string) => fireEvent.change(field(name), { target: { value: day } });
async function chooseKind(kind: string) {
  await userEvent.click(screen.getByRole('combobox', { name: 'Tipo' }));
  await userEvent.click(await screen.findByRole('option', { name: kind }));
}
async function fillIn() {
  await userEvent.type(field('Nombre'), '  Déficit  ');
  await chooseKind('Déficit');
  setDay('Inicio', '2026-12-07');
}
const posts = (fetchMock: ReturnType<typeof vi.fn>) =>
  (fetchMock.mock.calls as unknown as [string, RequestInit][]).filter(([, init]) => init?.method === 'POST');
/** The error that a field points to with aria-describedby. */
const errorOf = (name: string) => {
  const ids = field(name).getAttribute('aria-describedby') ?? '';
  return ids.split(' ').map((id) => document.getElementById(id)?.textContent).join(' ');
};

function renderForm() {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  render(
    <Dialog open>
      <StageForm onSaved={onSaved} onClose={onClose} />
    </Dialog>,
  );
  return { onSaved, onClose };
}

describe('StageForm', () => {
  beforeAll(allowSelect);
  afterEach(() => vi.unstubAllGlobals());

  it('asks for Nombre, Tipo and Inicio, each next to its field, and sends nothing', async () => {
    const fetchMock = mockFetch();
    renderForm();
    await save();
    expect(field('Nombre')).toHaveAttribute('aria-invalid', 'true');
    expect(errorOf('Nombre')).toContain('Escribe un nombre');
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Elige un tipo')).toBeInTheDocument();
    expect(errorOf('Inicio')).toContain('Elige el día de inicio');
    expect(field('Fin (opcional)')).not.toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a name of only spaces is not a name', async () => {
    mockFetch();
    renderForm();
    await userEvent.type(field('Nombre'), '   ');
    await save();
    expect(errorOf('Nombre')).toContain('Escribe un nombre');
  });

  it('refuses an end before the start', async () => {
    const fetchMock = mockFetch();
    renderForm();
    await fillIn();
    setDay('Fin (opcional)', '2026-12-06');
    await save();
    expect(field('Fin (opcional)')).toHaveAttribute('aria-invalid', 'true');
    expect(errorOf('Fin (opcional)')).toContain('El fin no puede ser antes del inicio');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('says that without an end the stage stays open', () => {
    mockFetch();
    renderForm();
    expect(errorOf('Fin (opcional)')).toContain('Sin fin, la etapa sigue abierta.');
  });

  it('sends what was written, trimmed, without the empty optional fields', async () => {
    const stage = makeStage({ name: 'Déficit', kind: 'deficit', startsOn: '2026-12-07' });
    const fetchMock = mockFetch({ status: 201, body: stage });
    const { onSaved } = renderForm();
    await fillIn();
    await save();
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(stage));
    expect(JSON.parse(String(posts(fetchMock)[0][1].body))).toEqual({ name: 'Déficit', kind: 'deficit', startsOn: '2026-12-07' });
  });

  it('sends the end and the note when they are there', async () => {
    const fetchMock = mockFetch({ status: 201, body: makeStage() });
    const { onSaved } = renderForm();
    await fillIn();
    setDay('Fin (opcional)', '2026-12-07');
    await userEvent.type(field('Nota (opcional)'), 'Una nota.');
    await save();
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(JSON.parse(String(posts(fetchMock)[0][1].body))).toMatchObject({ endsOn: '2026-12-07', note: 'Una nota.' });
  });

  // Review Focus 3: a second request would be refused as an overlap with the stage the first one made.
  it('two quick taps on "Guardar" send one request', async () => {
    let answer!: (res: Response) => void;
    const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
    vi.stubGlobal('fetch', fetchMock);
    const { onSaved } = renderForm();
    await fillIn();
    const form = screen.getByRole('button', { name: 'Guardar' }).closest('form')!;
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
    answer(new Response(JSON.stringify(makeStage()), { status: 201 }));
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it('when the API fails, stays open with what was written', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL', message: '' } });
    const { onSaved, onClose } = renderForm();
    await fillIn();
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar. Intenta de nuevo.');
    expect(field('Nombre')).toHaveValue('  Déficit  ');
    expect(field('Inicio')).toHaveValue('2026-12-07');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('"Cancelar" closes it', async () => {
    mockFetch();
    const { onClose } = renderForm();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('offers the four kinds', async () => {
    mockFetch();
    renderForm();
    await userEvent.click(screen.getByRole('combobox', { name: 'Tipo' }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'Déficit',
      'Transición',
      'Mantenimiento',
      'Otra',
    ]);
  });
});
