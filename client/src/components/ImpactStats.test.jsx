import { render, screen } from '@testing-library/react';
import ImpactStats from './ImpactStats';

describe('ImpactStats', () => {
  it('shows the three SDG 12 metrics with formatting', () => {
    render(<ImpactStats impact={{ loans: 16, co2SavedKg: 487, moneySavedKes: 262000 }} />);
    expect(screen.getByText('16')).toBeInTheDocument();
    expect(screen.getByText('487 kg')).toBeInTheDocument();
    expect(screen.getByText(/KES 262,000/)).toBeInTheDocument();
  });

  it('renders nothing while impact is loading', () => {
    const { container } = render(<ImpactStats impact={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
