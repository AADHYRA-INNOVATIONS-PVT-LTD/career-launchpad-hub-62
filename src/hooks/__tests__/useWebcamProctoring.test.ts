import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWebcamProctoring } from '../useWebcamProctoring';

describe('useWebcamProctoring', () => {
  const originalGetUserMedia = navigator.mediaDevices?.getUserMedia;

  beforeEach(() => {
    const mockStream = {
      getVideoTracks: () => [{ kind: 'video', readyState: 'live', stop: vi.fn(), onended: null }],
      getAudioTracks: () => [{ kind: 'audio', readyState: 'live', stop: vi.fn(), onended: null }],
      getTracks: () => [
        { kind: 'video', readyState: 'live', stop: vi.fn(), onended: null },
        { kind: 'audio', readyState: 'live', stop: vi.fn(), onended: null },
      ],
    } as unknown as MediaStream;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue(mockStream),
      },
    });
  });

  afterEach(() => {
    if (originalGetUserMedia) {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: { getUserMedia: originalGetUserMedia },
      });
    }
    vi.restoreAllMocks();
  });

  it('terminates immediately on window blur (0 tolerance for tab/window switching)', async () => {
    const onDisqualify = vi.fn();
    const { result } = renderHook(() =>
      useWebcamProctoring({
        maxViolations: 3,
        instantTerminateOnTabSwitch: true,
        onDisqualify,
      }),
    );

    await act(async () => {
      const started = await result.current.startCamera();
      expect(started).toBe(true);
    });

    expect(result.current.state.cameraEnabled).toBe(true);
    expect(result.current.state.micEnabled).toBe(true);

    act(() => {
      window.dispatchEvent(new Event('blur'));
    });

    expect(onDisqualify).toHaveBeenCalledTimes(1);
    expect(onDisqualify).toHaveBeenCalledWith('window_blur', expect.any(Object));
    expect(result.current.state.isDisqualified).toBe(true);
    expect(result.current.state.disqualificationReason).toBe('window_blur');
  });
});
