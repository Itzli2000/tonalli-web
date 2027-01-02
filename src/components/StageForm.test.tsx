import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Stage } from '@/api/stages';
import { Dialog, DialogContent } from '@/components/ui/dialog';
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

function renderForm(stage?: Stage) {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  const onRemoved = vi.fn();
  render(
    <Dialog open>
      <DialogContent aria-describedby={undefined}>
        <StageForm stage={stage} onSaved={onSaved} onClose={onClose} onRemoved={onRemoved} />
      </DialogContent>
    </Dialog>,
  );
  return { onSaved, onClose, onRemoved };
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
    const fetchMock = mockFetch({ status: 201, body: makeStage() });
    const { onSaved } = renderForm();
    await fillIn();
    await save();
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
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

const sent = (fetchMock: ReturnType<typeof vi.fn>, index = -1) => {
  const [url, init] = (fetchMock.mock.calls as unknown as [string, RequestInit][]).at(index)!;
  return { url, method: init.method, body: init.body === undefined ? undefined : JSON.parse(String(init.body)) };
};
const overlap = (startsOn: string, endsOn: string | null) => ({
  status: 409,
  body: { error: 'STAGE_OVERLAP', message: '', stage: { id: 'a', name: 'Etapa A', startsOn, endsOn } },
});
const SAVED = makeStage({ id: 's2', name: 'Déficit', kind: 'deficit', startsOn: '2026-05-11', endsOn: '2026-10-25', note: 'Una nota.' });

describe('StageForm, overlaps', () => {
  beforeAll(allowSelect);
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T18:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ['an open stage before it', overlap('2026-11-02', null), 'Inicio', 'Etapa A sigue abierta desde el 2 de noviembre.'],
    ['a stage it starts inside', overlap('2026-11-02', '2026-12-10'), 'Inicio', 'Se encima con Etapa A, que termina el 10 de diciembre. Empieza el 11 o después.'],
    ['a stage that starts after it', overlap('2026-12-14', null), 'Fin (opcional)', 'Se encima con Etapa A, que empieza el 14 de diciembre. Termina el 13 o antes.'],
    ['an open stage of the same day', overlap('2026-12-07', null), 'Inicio', 'Etapa A empieza ese mismo día. Elige otro inicio.'],
  ])('says it overlaps %s, under its field', async (_, answer, name, text) => {
    mockFetch(answer);
    renderForm();
    await fillIn();
    await save();
    await vi.waitFor(() => expect(field(name)).toHaveAttribute('aria-invalid', 'true'));
    expect(errorOf(name)).toContain(text);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('"Terminarla el …" sends the form again with the open stage to end', async () => {
    const fetchMock = mockFetch(overlap('2026-11-02', null), { status: 201, body: makeStage() });
    const { onSaved } = renderForm();
    await fillIn();
    await save();
    await userEvent.click(await screen.findByRole('button', { name: 'Terminarla el 6 de diciembre' }));
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(sent(fetchMock)).toEqual({
      url: '/stages',
      method: 'POST',
      body: { name: 'Déficit', kind: 'deficit', startsOn: '2026-12-07', closeStageId: 'a' },
    });
  });

  it('offers no "Terminarla" for the other cases', async () => {
    mockFetch(overlap('2026-11-02', '2026-12-10'));
    renderForm();
    await fillIn();
    await save();
    await screen.findByText(/Se encima con Etapa A/);
    expect(screen.queryByRole('button', { name: /Terminarla/ })).not.toBeInTheDocument();
  });

  it('offers no "Terminarla" when editing', async () => {
    mockFetch(overlap('2026-04-01', null));
    renderForm(SAVED);
    await userEvent.clear(field('Nombre'));
    await userEvent.type(field('Nombre'), 'Déficit 2');
    await save();
    await screen.findByText('Etapa A sigue abierta desde el 1 de abril.');
    expect(screen.queryByRole('button', { name: /Terminarla/ })).not.toBeInTheDocument();
  });

  it.each(['Inicio', 'Fin (opcional)'])('changing %s removes the error', async (name) => {
    mockFetch(overlap('2026-11-02', null));
    renderForm();
    await fillIn();
    await save();
    await screen.findByText('Etapa A sigue abierta desde el 2 de noviembre.');
    setDay(name, '2026-12-20');
    expect(screen.queryByText(/Etapa A/)).not.toBeInTheDocument();
    expect(field('Inicio')).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('button', { name: /Terminarla/ })).not.toBeInTheDocument();
  });
});

describe('StageForm, editing', () => {
  beforeAll(allowSelect);
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T18:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('has the stage written in, and "Borrar etapa"', () => {
    mockFetch();
    renderForm(SAVED);
    expect(screen.getByRole('heading', { name: 'Editar etapa' })).toBeInTheDocument();
    expect(field('Nombre')).toHaveValue('Déficit');
    expect(screen.getByRole('combobox', { name: 'Tipo' })).toHaveTextContent('Déficit');
    expect(field('Inicio')).toHaveValue('2026-05-11');
    expect(field('Fin (opcional)')).toHaveValue('2026-10-25');
    expect(field('Nota (opcional)')).toHaveValue('Una nota.');
    expect(screen.getByRole('button', { name: 'Borrar etapa' })).toBeInTheDocument();
  });

  it('sends only what changed, and null for what was emptied', async () => {
    const fetchMock = mockFetch({ status: 200, body: SAVED });
    const { onSaved } = renderForm(SAVED);
    await userEvent.clear(field('Nombre'));
    await userEvent.type(field('Nombre'), ' Déficit largo ');
    setDay('Fin (opcional)', '');
    await userEvent.clear(field('Nota (opcional)'));
    await save();
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(sent(fetchMock)).toEqual({ url: '/stages/s2', method: 'PATCH', body: { name: 'Déficit largo', endsOn: null, note: null } });
  });

  it('with nothing changed, closes without asking the API', async () => {
    const fetchMock = mockFetch();
    const { onClose, onSaved } = renderForm(SAVED);
    await save();
    expect(onClose).toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('deleting asks first, with the focus on "Cancelar", and says what goes and what stays', async () => {
    const fetchMock = mockFetch();
    const { onRemoved } = renderForm(SAVED);
    await userEvent.click(screen.getByRole('button', { name: 'Borrar etapa' }));
    const ask = await screen.findByRole('alertdialog', { name: '¿Borrar la etapa Déficit?' });
    expect(ask).toHaveTextContent(
      'Se borran su nombre, sus fechas (11 de mayo al 25 de octubre) y su nota. Tus pesajes y entrenos de esos días se quedan.',
    );
    await vi.waitFor(() => expect(within(ask).getByRole('button', { name: 'Cancelar' })).toHaveFocus());
    await userEvent.click(within(ask).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onRemoved).not.toHaveBeenCalled();
  });

  it('a stage without a note does not mention one', async () => {
    mockFetch();
    renderForm({ ...SAVED, note: null });
    await userEvent.click(screen.getByRole('button', { name: 'Borrar etapa' }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Se borran su nombre y sus fechas (11 de mayo al 25 de octubre).');
  });

  it('"Sí, borrar" deletes it', async () => {
    const fetchMock = mockFetch({ status: 204 });
    const { onRemoved } = renderForm(SAVED);
    await userEvent.click(screen.getByRole('button', { name: 'Borrar etapa' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sí, borrar' }));
    await vi.waitFor(() => expect(onRemoved).toHaveBeenCalledWith());
    expect(sent(fetchMock)).toMatchObject({ url: '/stages/s2', method: 'DELETE' });
  });

  it('when deleting fails, says so and keeps the stage', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL', message: '' } });
    const { onRemoved } = renderForm(SAVED);
    await userEvent.click(screen.getByRole('button', { name: 'Borrar etapa' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sí, borrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo borrar. Intenta de nuevo.');
    expect(onRemoved).not.toHaveBeenCalled();
  });

  it.each([
    ['saving', async () => {
      await userEvent.type(field('Nombre'), ' 2');
      await save();
    }],
    ['deleting', async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Borrar etapa' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Sí, borrar' }));
    }],
  ])('a stage deleted in another tab, when %s, is gone', async (_, act) => {
    mockFetch({ status: 404, body: { error: 'NOT_FOUND', message: '' } });
    const { onRemoved, onSaved } = renderForm(SAVED);
    await act();
    await vi.waitFor(() => expect(onRemoved).toHaveBeenCalledWith('Esta etapa ya no existe'));
    expect(onSaved).not.toHaveBeenCalled();
  });
});
