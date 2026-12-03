import { act, fireEvent, render, screen } from '@testing-library/react';
import SearchBar from './SearchBar';

describe('SearchBar', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('debounces: only searches once the user stops typing', () => {
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} delay={300} />);
    const input = screen.getByRole('searchbox', { name: /search items/i });

    fireEvent.change(input, { target: { value: 'dri' } });
    act(() => vi.advanceTimersByTime(100));
    fireEvent.change(input, { target: { value: 'drill' } });
    act(() => vi.advanceTimersByTime(299));
    expect(onSearch).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('drill');
  });
});
