import { useState, useEffect, useRef, useCallback } from 'react';

export type ProctoringViolationType =
  | 'tab_switch'
  | 'window_blur'
  | 'fullscreen_exit'
  | 'noise_detected'
  | 'motion_detected'
  | 'no_face'
  | 'camera_stopped';

export interface ProctoringState {
  cameraEnabled: boolean;
  micEnabled: boolean;
  faceDetected: boolean;
  multipleFaces: boolean;
  tabFocused: boolean;
  audioLevel: number; // 0-100 live mic level
  motionLevel: number; // 0-100 live camera motion score
  violations: number;
  maxWarnings: number;
  isDisqualified: boolean;
  disqualificationReason: ProctoringViolationType | null;
  error: string | null;
  stream: MediaStream | null;
}

interface UseWebcamProctoringOptions {
  maxViolations?: number;
  instantTerminateOnTabSwitch?: boolean;
  checkInterval?: number;
  onViolation?: (type: ProctoringViolationType, warningNumber: number, details?: Record<string, unknown>) => void;
  onDisqualify?: (reason?: ProctoringViolationType, details?: Record<string, unknown>) => void;
}

export const useWebcamProctoring = (options: UseWebcamProctoringOptions = {}) => {
  const {
    maxViolations = 3,
    instantTerminateOnTabSwitch = true,
    checkInterval = 500,
    onViolation,
    onDisqualify,
  } = options;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevFrameRef = useRef<Uint8ClampedArray | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const videoIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const activeRef = useRef(false);
  const disqualifiedRef = useRef(false);
  const warningsRef = useRef(0);
  const lastWarningAtRef = useRef<Record<string, number>>({});
  const noiseStreakRef = useRef(0);
  const motionStreakRef = useRef(0);
  const noFaceStreakRef = useRef(0);
  const baselineSamplesRef = useRef<number[]>([]);
  const baselineNoiseRef = useRef(10);

  const onViolationRef = useRef(onViolation);
  const onDisqualifyRef = useRef(onDisqualify);
  useEffect(() => {
    onViolationRef.current = onViolation;
    onDisqualifyRef.current = onDisqualify;
  }, [onViolation, onDisqualify]);

  const [state, setState] = useState<ProctoringState>({
    cameraEnabled: false,
    micEnabled: false,
    faceDetected: true,
    multipleFaces: false,
    tabFocused: true,
    audioLevel: 0,
    motionLevel: 0,
    violations: 0,
    maxWarnings: maxViolations,
    isDisqualified: false,
    disqualificationReason: null,
    error: null,
    stream: null,
  });

  const stopCamera = useCallback(() => {
    activeRef.current = false;

    if (videoIntervalRef.current) {
      clearInterval(videoIntervalRef.current);
      videoIntervalRef.current = null;
    }
    if (audioIntervalRef.current) {
      clearInterval(audioIntervalRef.current);
      audioIntervalRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      analyserRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    prevFrameRef.current = null;
    setState((prev) => ({
      ...prev,
      cameraEnabled: false,
      micEnabled: false,
      stream: null,
    }));
  }, []);

  const triggerDisqualify = useCallback(
    (reason: ProctoringViolationType, details?: Record<string, unknown>) => {
      if (disqualifiedRef.current) return;
      disqualifiedRef.current = true;
      activeRef.current = false;

      stopCamera();
      setState((prev) => ({
        ...prev,
        isDisqualified: true,
        disqualificationReason: reason,
      }));

      onDisqualifyRef.current?.(reason, details);
    },
    [stopCamera],
  );

  const addViolation = useCallback(
    (type: ProctoringViolationType, details?: Record<string, unknown>, forceImmediate = false) => {
      if (!activeRef.current || disqualifiedRef.current) return;

      if (forceImmediate) {
        triggerDisqualify(type, details);
        return;
      }

      // 4-second cooldown per violation type so one sustained noise/motion event isn't double-counted
      const now = Date.now();
      const last = lastWarningAtRef.current[type] || 0;
      if (now - last < 4000) return;
      lastWarningAtRef.current[type] = now;

      const nextWarnings = warningsRef.current + 1;
      warningsRef.current = nextWarnings;

      setState((prev) => ({ ...prev, violations: nextWarnings }));
      onViolationRef.current?.(type, nextWarnings, details);

      if (nextWarnings >= maxViolations) {
        triggerDisqualify(type, { ...details, warnings: nextWarnings });
      }
    },
    [maxViolations, triggerDisqualify],
  );

  // Tab switch & window blur monitoring
  useEffect(() => {
    const handleVisibilityChange = () => {
      const isHidden = document.hidden;
      setState((prev) => ({ ...prev, tabFocused: !isHidden }));
      if (isHidden && activeRef.current && !disqualifiedRef.current) {
        addViolation('tab_switch', { timestamp: new Date().toISOString() }, instantTerminateOnTabSwitch);
      }
    };

    const handleBlur = () => {
      setState((prev) => ({ ...prev, tabFocused: false }));
      if (activeRef.current && !disqualifiedRef.current) {
        addViolation('window_blur', { timestamp: new Date().toISOString() }, instantTerminateOnTabSwitch);
      }
    };

    const handleFocus = () => {
      setState((prev) => ({ ...prev, tabFocused: true }));
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [addViolation, instantTerminateOnTabSwitch]);

  // Video analysis: face presence + frame-to-frame motion detection
  const analyzeVideoFrame = useCallback(() => {
    if (!activeRef.current || disqualifiedRef.current) return;
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || video.videoWidth === 0 || video.videoHeight === 0) return;

    const w = 160;
    const h = 120;
    canvas.width = w;
    canvas.height = h;
    ctx.drawImage(video, 0, 0, w, h);

    try {
      const fullFrame = ctx.getImageData(0, 0, w, h).data;

      // 1. Frame-difference motion check
      let motionScore = 0;
      if (prevFrameRef.current && prevFrameRef.current.length === fullFrame.length) {
        let movedPixels = 0;
        const totalSamples = w * h;
        for (let i = 0; i < fullFrame.length; i += 4) {
          const lumNow = (fullFrame[i] + fullFrame[i + 1] + fullFrame[i + 2]) / 3;
          const lumPrev = (prevFrameRef.current[i] + prevFrameRef.current[i + 1] + prevFrameRef.current[i + 2]) / 3;
          if (Math.abs(lumNow - lumPrev) > 28) {
            movedPixels++;
          }
        }
        motionScore = Math.min(100, Math.round((movedPixels / totalSamples) * 100 * 2.5));
      }
      prevFrameRef.current = new Uint8ClampedArray(fullFrame);

      // 2. Center face presence check
      const centerX = Math.floor(w / 4);
      const centerY = Math.floor(h / 4);
      const regionW = Math.floor(w / 2);
      const regionH = Math.floor(h / 2);
      const centerData = ctx.getImageData(centerX, centerY, regionW, regionH).data;

      let totalBrightness = 0;
      let skinPixels = 0;
      const centerPixels = centerData.length / 4;

      for (let i = 0; i < centerData.length; i += 4) {
        const r = centerData[i];
        const g = centerData[i + 1];
        const b = centerData[i + 2];
        totalBrightness += (r + g + b) / 3;

        if (r > 55 && g > 35 && b > 18 && r > g && r > b && Math.abs(r - g) > 12 && r - b > 12) {
          skinPixels++;
        }
      }

      const avgBrightness = totalBrightness / centerPixels;
      const skinRatio = skinPixels / centerPixels;
      const faceDetected = skinRatio > 0.04 && avgBrightness > 25 && avgBrightness < 245;

      setState((prev) => ({
        ...prev,
        faceDetected,
        motionLevel: motionScore,
      }));

      // Sustained excessive motion (> 42 on 0-100 scale for 3 checks = ~1.5s)
      if (motionScore > 42) {
        motionStreakRef.current += 1;
        if (motionStreakRef.current >= 3) {
          motionStreakRef.current = 0;
          addViolation('motion_detected', { motionScore });
        }
      } else {
        motionStreakRef.current = 0;
      }

      // Sustained missing face (4 checks = ~2s)
      if (!faceDetected) {
        noFaceStreakRef.current += 1;
        if (noFaceStreakRef.current >= 4) {
          noFaceStreakRef.current = 0;
          addViolation('no_face', { avgBrightness: Math.round(avgBrightness) });
        }
      } else {
        noFaceStreakRef.current = 0;
      }
    } catch {
      // Ignore canvas security/read transient errors
    }
  }, [addViolation]);

  // Audio analysis: microphone noise monitoring via Web Audio API
  const analyzeAudio = useCallback(() => {
    if (!activeRef.current || disqualifiedRef.current || !analyserRef.current) return;

    const analyser = analyserRef.current;
    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteTimeDomainData(dataArray);

    let sumSq = 0;
    for (let i = 0; i < dataArray.length; i++) {
      const normalized = (dataArray[i] - 128) / 128;
      sumSq += normalized * normalized;
    }
    const rms = Math.sqrt(sumSq / dataArray.length);
    const level = Math.min(100, Math.round(rms * 280));

    setState((prev) => ({ ...prev, audioLevel: level }));

    // First 8 samples (~2 seconds): calibrate ambient baseline noise
    if (baselineSamplesRef.current.length < 8) {
      baselineSamplesRef.current.push(level);
      if (baselineSamplesRef.current.length === 8) {
        const avg = baselineSamplesRef.current.reduce((a, b) => a + b, 0) / 8;
        baselineNoiseRef.current = Math.min(30, Math.round(avg));
      }
      return;
    }

    const noiseThreshold = Math.max(24, baselineNoiseRef.current + 18);
    if (level > noiseThreshold) {
      noiseStreakRef.current += 1;
      // 5 consecutive 250ms checks (~1.25s) of sustained voice/noise triggers warning
      if (noiseStreakRef.current >= 5) {
        noiseStreakRef.current = 0;
        addViolation('noise_detected', { audioLevel: level, threshold: noiseThreshold });
      }
    } else {
      noiseStreakRef.current = Math.max(0, noiseStreakRef.current - 1);
    }
  }, [addViolation]);

  const startCamera = useCallback(async () => {
    try {
      disqualifiedRef.current = false;
      warningsRef.current = 0;
      baselineSamplesRef.current = [];
      noiseStreakRef.current = 0;
      motionStreakRef.current = 0;
      noFaceStreakRef.current = 0;

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      streamRef.current = stream;

      const hasVideo = stream.getVideoTracks().some((t) => t.readyState === 'live');
      const hasAudio = stream.getAudioTracks().some((t) => t.readyState === 'live');

      if (!hasVideo || !hasAudio) {
        stream.getTracks().forEach((t) => t.stop());
        setState((prev) => ({
          ...prev,
          error: 'Both Camera and Microphone permissions are required.',
          cameraEnabled: false,
          micEnabled: false,
        }));
        return false;
      }

      // Listen for user manually revoking/stopping camera or mic mid-test
      stream.getTracks().forEach((track) => {
        track.onended = () => {
          if (activeRef.current && !disqualifiedRef.current) {
            addViolation('camera_stopped', { trackKind: track.kind }, true);
          }
        };
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      // Initialize Web Audio analyser for microphone noise monitoring
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);
          audioCtxRef.current = ctx;
          analyserRef.current = analyser;
          audioIntervalRef.current = setInterval(analyzeAudio, 250);
        }
      } catch (audioErr) {
        console.warn('Web Audio API unavailable:', audioErr);
      }

      activeRef.current = true;

      setState((prev) => ({
        ...prev,
        cameraEnabled: true,
        micEnabled: hasAudio,
        violations: 0,
        isDisqualified: false,
        disqualificationReason: null,
        error: null,
        stream,
      }));

      videoIntervalRef.current = setInterval(analyzeVideoFrame, checkInterval);
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Camera and microphone access denied';
      setState((prev) => ({
        ...prev,
        error: errorMessage,
        cameraEnabled: false,
        micEnabled: false,
      }));
      return false;
    }
  }, [addViolation, analyzeAudio, analyzeVideoFrame, checkInterval]);

  const captureFrame = useCallback((): string | null => {
    if (!videoRef.current || !canvasRef.current) return null;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx || video.videoWidth === 0) return null;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    return canvas.toDataURL('image/jpeg', 0.8);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return {
    videoRef,
    canvasRef,
    state,
    startCamera,
    stopCamera,
    captureFrame,
    addViolation,
  };
};
