import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import '@testing-library/jest-dom/vitest';
import Page from '../../src/app/page';

describe('Footer Attribution', () => {
  it('renders Cburnett attribution', () => {
    render(<Page />);
    const footer = screen.getByTestId('attribution-footer');
    expect(footer).toBeInTheDocument();
    expect(footer).toHaveTextContent(/Cburnett/);
    expect(footer).toHaveTextContent(/CC BY-SA 3.0/);
  });
});
