import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NewsPreferencesFields } from './NewsPreferencesFields';

describe('NewsPreferencesFields', () => {
  it('renders Nigeria and Global outlets including Premium Times and Channels TV', async () => {
    const user = userEvent.setup();
    const onSourcesChange = vi.fn();
    const onKeywordsChange = vi.fn();

    render(
      <NewsPreferencesFields
        selectedSources={['punch']}
        onSourcesChange={onSourcesChange}
        keywords={['AI']}
        onKeywordsChange={onKeywordsChange}
      />,
    );

    expect(screen.getByText('Nigeria')).toBeInTheDocument();
    expect(screen.getByText('Global')).toBeInTheDocument();
    expect(screen.getByText('Premium Times')).toBeInTheDocument();
    expect(screen.getByText('Channels TV')).toBeInTheDocument();
    expect(screen.getByText('1 selected')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Channels TV/i }));
    expect(onSourcesChange).toHaveBeenCalledWith(['punch', 'channels-tv']);
  });

  it('validates, adds on Enter, and removes interest keywords', async () => {
    const user = userEvent.setup();
    const onKeywordsChange = vi.fn();

    render(
      <NewsPreferencesFields
        selectedSources={[]}
        onSourcesChange={vi.fn()}
        keywords={['AI']}
        onKeywordsChange={onKeywordsChange}
      />,
    );

    const input = screen.getByLabelText('Interest keyword');
    await user.type(input, 'x{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('at least 2 characters');

    await user.clear(input);
    await user.type(input, 'Fintech{Enter}');
    expect(onKeywordsChange).toHaveBeenCalledWith(['AI', 'Fintech']);

    await user.click(screen.getByRole('button', { name: 'Remove AI' }));
    expect(onKeywordsChange).toHaveBeenCalledWith([]);
  });
});
