import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { NoData } from './NoData';

describe('NoData', () => {
  it('says when the data arrives, and the link to Ajustes keeps the period', () => {
    render(<MemoryRouter initialEntries={['/cuerpo?periodo=30d']}><NoData description="Aparece aquí cuando llega." /></MemoryRouter>);
    expect(screen.getByText('Aparece aquí cuando llega.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Ajustes' })).toHaveAttribute('href', '/ajustes?periodo=30d');
  });
});
