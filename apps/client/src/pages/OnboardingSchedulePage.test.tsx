import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OnboardingSchedulePage } from './OnboardingSchedulePage';
import { userApi } from '../lib/api';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../lib/api', () => ({
  userApi: {
    updateProfile: vi.fn(),
  },
}));

describe('OnboardingSchedulePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('saves delivery hour, selected news outlets, and interest keywords', async () => {
    const user = userEvent.setup();
    (userApi.updateProfile as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      email: 'ada@example.com',
      digestTime: 8,
      newsSources: ['premium-times'],
      interestKeywords: ['Fintech'],
    });

    render(
      <MemoryRouter>
        <OnboardingSchedulePage />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /08:00 UTC/i }));
    await user.click(screen.getByRole('button', { name: /Premium Times/i }));
    await user.type(screen.getByLabelText('Interest keyword'), 'Fintech{Enter}');
    await user.click(screen.getByRole('button', { name: /Save & continue/i }));

    await waitFor(() => {
      expect(userApi.updateProfile).toHaveBeenCalledWith({
        digestTime: 8,
        newsSources: ['premium-times'],
        interestKeywords: ['Fintech'],
        isActive: true,
      });
    });
    expect(mockNavigate).toHaveBeenCalledWith('/digest/today', { replace: true });
  });
});
