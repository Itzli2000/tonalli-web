import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockFetch } from '@/test/mock-fetch';
import { STAGES, allowSelect, makeStage } from '@/test/stages';
import { StagesSettings } from './StagesSettings';

const card = () => screen.getByRole('region', { name: 'Etapas' });
const rows = () => within(card()).getAllByRole('listitem');

describe('StagesSettings', () => {
  beforeAll(allowSelect);
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-21T18:00:00Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('says it is loading', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<StagesSettings />);
    expect(screen.getByRole('status', { name: 'Cargando etapas' })).toBeInTheDocument();
  });

  it('after an error, "Reintentar" loads them again', async () => {
    mockFetch({ status: 500, body: { error: 'INTERNAL', message: '' } }, { status: 200, body: { stages: STAGES } });
    render(<StagesSettings />);
    expect(await screen.findByText('No se pudieron cargar tus etapas')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Mantenimiento')).toBeInTheDocument();
  });

  it('without stages, says what they are for and offers to add one', async () => {
    mockFetch({ status: 200, body: { stages: [] } });
    render(<StagesSettings />);
    expect(await screen.findByText('Aún no tienes etapas')).toBeInTheDocument();
    expect(within(card()).getByText(/para verlo en Cuerpo y compararlo con otro/)).toBeInTheDocument();
    expect(within(card()).getByRole('button', { name: 'Agregar etapa' })).toBeInTheDocument();
    expect(within(card()).queryByRole('list')).not.toBeInTheDocument();
  });

  it('lists them newest first, with their dates', async () => {
    mockFetch({ status: 200, body: { stages: STAGES } });
    render(<StagesSettings />);
    await screen.findByText('Mantenimiento');
    expect(within(card()).getByText('Una a la vez. Puede haber días sin etapa.')).toBeInTheDocument();
    expect(rows().map((row) => row.textContent)).toEqual([
      'MantenimientoDesde el 2 de noviembreEditar',
      'Déficit11 de mayo al 25 de octubreEditar',
      'Transición2 de febrero al 3 de mayoEditar',
    ]);
    expect(within(rows()[1]).getByRole('button', { name: 'Editar Déficit' })).toBeInTheDocument();
    expect(within(card()).getByRole('button', { name: 'Agregar etapa' })).toBeInTheDocument();
  });

  // Review Focus 4: jsdom has no layout, so this checks what lets the name break; the browser check is at 320 px.
  it('a long name without spaces can break inside the row', async () => {
    const name = 'A'.repeat(60);
    mockFetch({ status: 200, body: { stages: [makeStage({ name })] } });
    render(<StagesSettings />);
    const text = await screen.findByText(name);
    expect(text).toHaveClass('wrap-anywhere');
    expect(text.parentElement).toHaveClass('min-w-0');
  });

  it('once saved, closes the form, has the new stage, and gives the focus back to "Agregar etapa"', async () => {
    const created = makeStage({ id: 's4', name: 'Déficit de invierno', kind: 'deficit', startsOn: '2026-12-07' });
    const fetchMock = mockFetch(
      { status: 200, body: { stages: STAGES } },
      { status: 201, body: created },
      { status: 200, body: { stages: [created, ...STAGES] } },
    );
    render(<StagesSettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Agregar etapa' }));
    const dialog = screen.getByRole('dialog', { name: 'Agregar etapa' });
    await userEvent.type(within(dialog).getByLabelText('Nombre'), 'Déficit de invierno');
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Tipo' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Déficit' }));
    fireEvent.change(within(dialog).getByLabelText('Inicio'), { target: { value: '2026-12-07' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));

    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await within(card()).findByText('Déficit de invierno')).toBeInTheDocument();
    expect(rows()[0]).toHaveTextContent('Desde el 7 de diciembre');
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Agregar etapa' })).toHaveFocus());
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('from the empty card, the first stage replaces the empty text', async () => {
    const created = makeStage({ name: 'Mantenimiento', kind: 'maintenance' });
    mockFetch({ status: 200, body: { stages: [] } }, { status: 201, body: created }, { status: 200, body: { stages: [created] } });
    render(<StagesSettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Agregar etapa' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nombre'), 'Mantenimiento');
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Tipo' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Mantenimiento' }));
    fireEvent.change(within(dialog).getByLabelText('Inicio'), { target: { value: '2026-12-01' } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await within(card()).findByRole('list')).toBeInTheDocument();
    expect(screen.queryByText('Aún no tienes etapas')).not.toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Agregar etapa' })).toHaveFocus());
  });

  it('"Cancelar" closes the form and sends nothing', async () => {
    const fetchMock = mockFetch({ status: 200, body: { stages: STAGES } });
    render(<StagesSettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Agregar etapa' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('edits a stage, and gives the focus back to its "Editar"', async () => {
    const changed = { ...STAGES[1], name: 'Déficit largo' };
    const fetchMock = mockFetch(
      { status: 200, body: { stages: STAGES } },
      { status: 200, body: changed },
      { status: 200, body: { stages: [STAGES[0], changed, STAGES[2]] } },
    );
    render(<StagesSettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Déficit' }));
    const dialog = screen.getByRole('dialog', { name: 'Editar etapa' });
    expect(within(dialog).getByLabelText('Nombre')).toHaveValue('Déficit');
    await userEvent.type(within(dialog).getByLabelText('Nombre'), ' largo');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }));
    expect(await within(card()).findByText('Déficit largo')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Editar Déficit largo' })).toHaveFocus());
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('after deleting, the list loads again and the focus goes to "Agregar etapa"', async () => {
    mockFetch({ status: 200, body: { stages: STAGES } }, { status: 204 }, { status: 200, body: { stages: [STAGES[0], STAGES[2]] } });
    render(<StagesSettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Déficit' }));
    await userEvent.click(screen.getByRole('button', { name: 'Borrar etapa' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Sí, borrar' }));
    await vi.waitFor(() => expect(rows()).toHaveLength(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Agregar etapa' })).toHaveFocus());
  });

  it('a stage deleted in another tab: says it no longer exists and loads the list again', async () => {
    const fetchMock = mockFetch(
      { status: 200, body: { stages: STAGES } },
      { status: 404, body: { error: 'NOT_FOUND', message: '' } },
      { status: 200, body: { stages: [STAGES[0], STAGES[2]] } },
    );
    render(<StagesSettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Déficit' }));
    await userEvent.type(screen.getByLabelText('Nombre'), ' largo');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await within(card()).findByRole('status')).toHaveTextContent('Esta etapa ya no existe');
    await vi.waitFor(() => expect(rows()).toHaveLength(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Agregar etapa' })).toHaveFocus());
  });

  it('the notice goes away with the next change', async () => {
    mockFetch(
      { status: 200, body: { stages: STAGES } },
      { status: 404, body: { error: 'NOT_FOUND', message: '' } },
      { status: 200, body: { stages: STAGES } },
    );
    render(<StagesSettings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Editar Déficit' }));
    await userEvent.type(screen.getByLabelText('Nombre'), ' 2');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    await within(card()).findByText('Esta etapa ya no existe');
    await userEvent.click(screen.getByRole('button', { name: 'Agregar etapa' }));
    expect(screen.queryByText('Esta etapa ya no existe')).not.toBeInTheDocument();
  });
});
