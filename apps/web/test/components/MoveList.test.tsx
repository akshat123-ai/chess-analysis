import React from 'react';
import { render } from '@testing-library/react';
import { MoveList } from '../../src/components/MoveList';
import { test, expect } from 'vitest';

test('renders MoveList without crashing', () => {
  const { container } = render(<MoveList />);
  expect(container).toBeTruthy();
});
