import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import * as service from '../../services/legalizationService.js';
import ReviewPage from './ReviewPage.jsx';

vi.mock('../../services/legalizationService.js');
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const ABOUT = { customerName: 'Ravi Kumar', service: 'Degree', country: 'UAE', isSent: false };
const show = (hash = '#secret') =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/review${hash}`]}>
        <ReviewPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

it('sends a review with the secret of the link', async () => {
  service.openReview.mockResolvedValue(ABOUT);
  show();
  expect(await screen.findByText('How was our help with Degree for UAE?')).toBeTruthy();
  expect(screen.getByLabelText('Your name').value).toBe('Ravi Kumar');

  service.sendReview.mockRejectedValueOnce(
    Object.assign(new Error('Validation failed'), {
      details: [{ field: 'body.rating', message: 'Choose a rating' }],
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Send review' }));
  expect(await screen.findByText('Choose a rating')).toBeTruthy();

  fireEvent.click(screen.getByLabelText('4 out of 5, Good'));
  fireEvent.change(screen.getByLabelText('Your review'), { target: { value: 'Quick' } });
  fireEvent.click(screen.getByLabelText(/my own experience/));
  fireEvent.click(screen.getByRole('button', { name: 'Send review' }));
  expect(await screen.findByText(/Thank you for your review/)).toBeTruthy();
  expect(service.sendReview).toHaveBeenLastCalledWith({
    token: 'secret',
    customerName: 'Ravi Kumar',
    rating: 4,
    text: 'Quick',
    image: null,
    hasConsent: true,
  });
});

it('explains links that do not work, or were used', async () => {
  show('');
  expect(screen.getByRole('alert').textContent).toContain('This link does not work');
  expect(service.openReview).not.toHaveBeenCalled();
  cleanup();

  service.openReview.mockRejectedValue(Object.assign(new Error('Old'), { code: 'LINK_ENDED' }));
  show();
  await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
  cleanup();

  service.openReview.mockResolvedValue({ ...ABOUT, isSent: true });
  show();
  expect(await screen.findByText(/You already sent a review/)).toBeTruthy();
});
