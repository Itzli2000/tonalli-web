import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockRoutes, type FakeAnswer } from '@/test/mock-fetch';
import { DeleteDataSettings } from './DeleteDataSettings';

const open = () => userEvent.click(screen.getByRole('button', { name: 'Borrar datos de salud' }));
const field = () => screen.getByLabelText('Escribe BORRAR TODO para confirmar');
const confirm = () => screen.getByRole('button', { name: /^(Borrar todo|Borrando…)$/ });
const cancel = () => screen.getByRole('button', { name: 'Cancelar' });
const dialog = () => screen.queryByRole('alertdialog');

async function ready(answer?: FakeAnswer | FakeAnswer[], onDeleted = vi.fn()) {
  const fetchMock = mockRoutes(answer ? { '/data': answer } : {});
  render(<DeleteDataSettings onDeleted={onDeleted} />);
  await open();
  return { fetchMock, onDeleted };
}

/** A deletion that answers when the test says so. */
async function slow() {
  let answer!: (response: Response) => void;
  const fetchMock = vi.fn(() => new Promise<Response>((resolve) => (answer = resolve)));
  vi.stubGlobal('fetch', fetchMock);
  const onDeleted = vi.fn();
  render(<DeleteDataSettings onDeleted={onDeleted} />);
  await open();
  await userEvent.type(field(), 'BORRAR TODO');
  return { fetchMock, onDeleted, finish: () => act(async () => answer(new Response(null, { status: 204 }))) };
}

describe('DeleteDataSettings', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('says in the card what goes and what stays, with the dialog closed', () => {
    render(<DeleteDataSettings />);
    expect(screen.getByRole('region', { name: 'Borrar datos de salud' })).toHaveTextContent(
      'Borra todo lo que Tonalli guardó de Salud, Hevy y tu báscula. Tu cuenta, tus metas y tus etapas se quedan.',
    );
    expect(dialog()).not.toBeInTheDocument();
  });

  it('lists in the dialog what is deleted, what is kept and what does not come back', async () => {
    await ready();
    expect(screen.getByRole('alertdialog', { name: '¿Borrar tus datos de salud?' })).toHaveAccessibleDescription(
      'Se borra: lo que llegó de Salud, Hevy y tu báscula, y los resúmenes por día. ' +
        'Se queda: tu cuenta, tus metas, tus etapas y la conexión con Hevy. ' +
        'El historial que importaste una sola vez (Salud y tus primeros pesajes) no vuelve solo: hay que correr esas importaciones otra vez, a mano. Lo nuevo sí sigue llegando. ' +
        'Si Hevy sigue conectado, tu historial de entrenos vuelve en la siguiente sincronización. Para que no vuelva, desconéctalo antes.',
    );
  });

  it('starts with the focus on "Cancelar"', async () => {
    await ready();
    expect(cancel()).toHaveFocus();
  });

  it.each(['', 'BORRAR', 'borrar todo', 'borrar todo ', 'Borrar Todo', 'BORRAR  TODO'])(
    'keeps "Borrar todo" disabled with %j, and sends nothing',
    async (text) => {
      const { fetchMock } = await ready();
      if (text) await userEvent.type(field(), text);
      expect(confirm()).toBeDisabled();
      fireEvent.click(confirm());
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('enables "Borrar todo" with the exact text', async () => {
    await ready();
    await userEvent.type(field(), 'BORRAR TODO');
    expect(confirm()).toBeEnabled();
    expect(confirm()).not.toHaveAttribute('aria-disabled', 'true');
  });

  // Phone keyboards add a space after the last word.
  it.each(['BORRAR TODO ', ' BORRAR TODO'])('takes %j, and sends exactly the confirmation', async (text) => {
    const { fetchMock, onDeleted } = await ready({ status: 204 });
    await userEvent.type(field(), text);
    await userEvent.click(confirm());
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)).toEqual({ confirm: 'BORRAR TODO' });
  });

  it.each<[string, FakeAnswer, number]>([
    ['the network fails', new Error('offline'), 1],
    ['the answer has no code of the API', { status: 502, body: {} }, 1],
    ['the API says it is busy', { status: 409, body: { error: 'SYNC_IN_PROGRESS', message: '' } }, 0],
    ['the API answers an error', { status: 500, body: { error: 'INTERNAL', message: '' } }, 0],
  ])('tells the screen that the data may be gone only when the answer was lost: %s', async (_, answer, times) => {
    const onUnconfirmed = vi.fn();
    mockRoutes({ '/data': answer });
    render(<DeleteDataSettings onUnconfirmed={onUnconfirmed} />);
    await open();
    await userEvent.type(field(), 'BORRAR TODO');
    await userEvent.click(confirm());
    await screen.findByRole('alert');
    expect(onUnconfirmed).toHaveBeenCalledTimes(times);
  });

  it('sends one request when tapped twice before the screen changes', async () => {
    const { fetchMock, finish } = await slow();
    // Both in one act: React has not drawn the busy button between them.
    act(() => {
      confirm().click();
      confirm().click();
    });
    await userEvent.click(confirm(), { pointerEventsCheck: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await finish();
  });

  it('while it runs says so, keeps the focus and lets neither button work', async () => {
    const { fetchMock, finish } = await slow();
    confirm().focus();
    await userEvent.keyboard('{Enter}');
    expect(confirm()).toHaveTextContent('Borrando…');
    expect(confirm()).toHaveAttribute('aria-disabled', 'true');
    expect(cancel()).toHaveAttribute('aria-disabled', 'true');
    expect(confirm()).toHaveFocus();
    expect(field()).toHaveAttribute('readonly');
    expect(screen.getByRole('status')).toHaveTextContent('Borrando…');
    await userEvent.keyboard('{Enter}');
    fireEvent.click(cancel());
    expect(dialog()).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await finish();
  });

  it('does not close by Escape or an outside tap while it runs', async () => {
    const { finish } = await slow();
    await userEvent.click(confirm());
    await userEvent.keyboard('{Escape}');
    await userEvent.click(document.querySelector('[data-slot="alert-dialog-overlay"]')!, { pointerEventsCheck: 0 });
    expect(dialog()).toBeInTheDocument();
    await finish();
    expect(dialog()).not.toBeInTheDocument();
  });

  it('once done closes the dialog, says it and tells the screen', async () => {
    const { fetchMock, onDeleted } = await ready({ status: 204 });
    await userEvent.type(field(), 'BORRAR TODO');
    await userEvent.click(confirm());
    expect(dialog()).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Tus datos de salud se borraron.');
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Borrar datos de salud' })).toHaveFocus();
  });

  it('opens empty again after a deletion, without the line of before', async () => {
    await ready({ status: 204 });
    await userEvent.type(field(), 'BORRAR TODO');
    await userEvent.click(confirm());
    await open();
    expect(field()).toHaveValue('');
    expect(confirm()).toBeDisabled();
    expect(screen.queryByText('Tus datos de salud se borraron.')).not.toBeInTheDocument();
  });

  it.each<[string, FakeAnswer, string]>([
    [
      'another operation running',
      { status: 409, body: { error: 'SYNC_IN_PROGRESS', message: '' } },
      'No se borró nada: hay otra operación en curso, por ejemplo una sincronización de Hevy. Espera unos minutos e inténtalo de nuevo.',
    ],
    ['a server error', { status: 500, body: { error: 'INTERNAL', message: '' } }, 'No se pudo confirmar el borrado. Inténtalo de nuevo.'],
    ['no network', new Error('offline'), 'No se pudo confirmar el borrado. Inténtalo de nuevo.'],
  ])('keeps the dialog and the text after %s, and says it in words', async (_, answer, text) => {
    const { onDeleted } = await ready(answer);
    await userEvent.type(field(), 'BORRAR TODO');
    await userEvent.click(confirm());
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(dialog()).toBeInTheDocument();
    expect(field()).toHaveValue('BORRAR TODO');
    expect(confirm()).not.toHaveAttribute('aria-disabled', 'true');
    expect(cancel()).not.toHaveAttribute('aria-disabled', 'true');
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('can try again after an error, and drops the error while it does', async () => {
    const { fetchMock, onDeleted } = await ready([
      { status: 409, body: { error: 'SYNC_IN_PROGRESS', message: '' } },
      { status: 204 },
    ]);
    await userEvent.type(field(), 'BORRAR TODO');
    await userEvent.click(confirm());
    await screen.findByRole('alert');
    await userEvent.click(confirm());
    expect(dialog()).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(onDeleted).toHaveBeenCalledTimes(1);
  });

  it('forgets the text and the error when it is cancelled', async () => {
    await ready({ status: 500, body: { error: 'INTERNAL', message: '' } });
    await userEvent.type(field(), 'BORRAR TODO');
    await userEvent.click(confirm());
    await screen.findByRole('alert');
    await userEvent.click(cancel());
    expect(dialog()).not.toBeInTheDocument();
    await open();
    expect(field()).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
