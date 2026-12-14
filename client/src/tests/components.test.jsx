import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import EmptyChatState from '../components/chat/EmptyChatState.jsx';
import TiltCard from '../components/common/TiltCard.jsx';
import { useSettingsStore, DEFAULT_SETTINGS } from '../store/settingsStore.js';

describe('Pulse Client Components', () => {
  beforeEach(() => {
    useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS } });
  });

  it('renders NotFoundPage with 404 heading and Back to Pulse link', () => {
    render(
      <MemoryRouter>
        <NotFoundPage />
      </MemoryRouter>
    );
    expect(screen.getByText(/404/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to pulse/i })).toHaveAttribute('href', '/');
  });

  it('renders EmptyChatState and fires onStartNewChat when clicked', () => {
    const onStartNewChat = vi.fn();
    render(<EmptyChatState onStartNewChat={onStartNewChat} />);
    expect(screen.getByText(/Pulse for Web/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /start a conversation/i }));
    expect(onStartNewChat).toHaveBeenCalledTimes(1);
  });

  it('disables 3D tilt on TiltCard when enable3DEffects is false', () => {
    useSettingsStore.setState({
      settings: { ...DEFAULT_SETTINGS, enable3DEffects: false },
    });
    const { container } = render(
      <TiltCard glare>
        <span>Card Body</span>
      </TiltCard>
    );
    expect(screen.getByText('Card Body')).toBeInTheDocument();
    expect(container.firstChild).toHaveClass('tilt-container-disabled');
  });
});
