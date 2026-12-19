import { render, screen } from '@testing-library/react';
import { HealthStatus } from './HealthStatus';

function mockFetch(response: { status: number; body: unknown } | Error) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      if (response instanceof Error) throw response;
      return new Response(JSON.stringify(response.body), {
        status: response.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
}

describe('HealthStatus', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows API and database online', async () => {
    mockFetch({ status: 200, body: { status: 'ok', db: 'up' } });
    render(<HealthStatus />);
    expect(await screen.findByText('API: en línea · Base de datos: en línea')).toBeInTheDocument();
  });

  it('shows database down on 503', async () => {
    mockFetch({ status: 503, body: { status: 'error', db: 'down' } });
    render(<HealthStatus />);
    expect(await screen.findByText('Base de datos: caída')).toBeInTheDocument();
  });

  it('shows API unavailable when fetch fails', async () => {
    mockFetch(new TypeError('Failed to fetch'));
    render(<HealthStatus />);
    expect(await screen.findByText('API no disponible')).toBeInTheDocument();
  });

  it('shows API unavailable on an undocumented status', async () => {
    mockFetch({ status: 500, body: { message: 'boom' } });
    render(<HealthStatus />);
    expect(await screen.findByText('API no disponible')).toBeInTheDocument();
  });
});
