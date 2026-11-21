import { render, screen } from '@testing-library/react';
import { HomeScreen } from '../../src/app/HomeScreen';

describe('HomeScreen', () => {
  it('renders the Hungarian TV-first home content', () => {
    render(<HomeScreen />);

    expect(
      screen.getByRole('heading', { level: 1, name: /A Nagy Családi Vetélkedő/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Egy képernyőn')).toBeInTheDocument();
    expect(screen.getByText(/Telefonok nélkül/i)).toBeInTheDocument();
  });
});
