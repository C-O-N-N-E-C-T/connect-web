import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Notice, NOTICE_TIMEOUT_MS } from './Notice';

describe('Notice', () => {
  it('announces the text and closes with the button', () => {
    const onClose = vi.fn();
    render(<Notice text="Hesap oluşturuldu" onClose={onClose} />);
    expect(screen.getByRole('status')).toHaveTextContent('Hesap oluşturuldu');
    fireEvent.click(screen.getByRole('button', { name: 'Bildirimi kapat' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('closes itself after the timeout', () => {
    vi.useFakeTimers();
    try {
      const onClose = vi.fn();
      render(<Notice text="Cihaz iptal edildi" onClose={onClose} />);
      act(() => vi.advanceTimersByTime(NOTICE_TIMEOUT_MS - 1));
      expect(onClose).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(onClose).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
