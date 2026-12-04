import { useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Camera, CameraOff, Eye, EyeOff, Mic, MicOff, Monitor, Activity } from 'lucide-react';
import { ProctoringState } from '@/hooks/useWebcamProctoring';

interface WebcamMonitorProps {
  videoRef: React.RefObject<HTMLVideoElement>;
  canvasRef: React.RefObject<HTMLCanvasElement>;
  state: ProctoringState;
  compact?: boolean;
}

const WebcamMonitor = ({ videoRef, canvasRef, state, compact = false }: WebcamMonitorProps) => {
  useEffect(() => {
    if (videoRef.current && state.stream && videoRef.current.srcObject !== state.stream) {
      videoRef.current.srcObject = state.stream;
      videoRef.current.play().catch(console.error);
    }
  }, [videoRef, state.stream]);

  if (compact) {
    return (
      <div className="flex items-center gap-3 bg-card border rounded-xl p-2.5">
        <div className="relative flex-shrink-0">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-28 h-20 rounded-lg object-cover bg-black"
          />
          <canvas ref={canvasRef} className="hidden" />
          <div className="absolute bottom-1 left-1 flex gap-1">
            <Badge variant={state.cameraEnabled ? 'default' : 'destructive'} className={`text-[10px] py-0 px-1 ${state.cameraEnabled ? 'bg-green-600' : ''}`}>
              {state.cameraEnabled ? <Camera className="h-2.5 w-2.5" /> : <CameraOff className="h-2.5 w-2.5" />}
            </Badge>
            <Badge variant={state.micEnabled ? 'default' : 'destructive'} className={`text-[10px] py-0 px-1 ${state.micEnabled ? 'bg-green-600' : ''}`}>
              {state.micEnabled ? <Mic className="h-2.5 w-2.5" /> : <MicOff className="h-2.5 w-2.5" />}
            </Badge>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-foreground">AI Proctoring Active</span>
            <Badge variant={state.violations > 0 ? 'destructive' : 'outline'} className="text-[10px]">
              Warnings: {state.violations}/{state.maxWarnings}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mic className="h-3 w-3 flex-shrink-0" />
            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${state.audioLevel > 25 ? 'bg-destructive' : 'bg-green-500'}`}
                style={{ width: `${Math.min(100, state.audioLevel)}%` }}
              />
            </div>
            <span className="w-7 text-right">{state.audioLevel}%</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Activity className="h-3 w-3 flex-shrink-0" />
            <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${state.motionLevel > 40 ? 'bg-destructive' : 'bg-primary'}`}
                style={{ width: `${Math.min(100, state.motionLevel)}%` }}
              />
            </div>
            <span className="w-7 text-right">{state.motionLevel}%</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="relative">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full aspect-video object-cover bg-black"
          />
          <canvas ref={canvasRef} className="hidden" />

          {!state.cameraEnabled && (
            <div className="absolute inset-0 bg-muted flex items-center justify-center">
              <div className="text-center text-muted-foreground">
                <CameraOff className="h-10 w-10 mx-auto mb-2" />
                <p className="text-sm">Camera not enabled</p>
              </div>
            </div>
          )}

          {state.cameraEnabled && !state.faceDetected && (
            <div className="absolute inset-0 bg-destructive/20 flex items-center justify-center">
              <div className="text-center text-destructive-foreground bg-destructive/85 p-3 rounded-lg mx-3">
                <AlertTriangle className="h-6 w-6 mx-auto mb-1" />
                <p className="font-semibold text-sm">Face not detected!</p>
                <p className="text-xs">Keep your face centered in the camera</p>
              </div>
            </div>
          )}

          {!state.tabFocused && (
            <div className="absolute inset-0 bg-destructive/20 flex items-center justify-center">
              <div className="text-center text-destructive-foreground bg-destructive/85 p-3 rounded-lg mx-3">
                <Monitor className="h-6 w-6 mx-auto mb-1" />
                <p className="font-semibold text-sm">Tab / window switch detected!</p>
              </div>
            </div>
          )}
        </div>

        {/* Status & live sensors */}
        <div className="p-3 bg-card border-t space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                {state.cameraEnabled ? <Camera className="h-3.5 w-3.5 text-green-500" /> : <CameraOff className="h-3.5 w-3.5 text-destructive" />}
                <span className="text-xs">{state.cameraEnabled ? 'Cam' : 'Off'}</span>
              </div>
              <div className="flex items-center gap-1">
                {state.micEnabled ? <Mic className="h-3.5 w-3.5 text-green-500" /> : <MicOff className="h-3.5 w-3.5 text-destructive" />}
                <span className="text-xs">{state.micEnabled ? 'Mic' : 'Off'}</span>
              </div>
              <div className="flex items-center gap-1">
                {state.faceDetected ? <Eye className="h-3.5 w-3.5 text-green-500" /> : <EyeOff className="h-3.5 w-3.5 text-destructive" />}
                <span className="text-xs">{state.faceDetected ? 'Face' : 'No Face'}</span>
              </div>
            </div>

            <Badge variant={state.violations >= state.maxWarnings - 1 ? 'destructive' : state.violations > 0 ? 'secondary' : 'outline'}>
              Warnings: {state.violations}/{state.maxWarnings}
            </Badge>
          </div>

          {/* Live Mic Noise & Motion Bars */}
          <div className="space-y-1.5 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-2">
              <span className="w-12">Noise</span>
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${state.audioLevel > 25 ? 'bg-destructive' : 'bg-green-500'}`}
                  style={{ width: `${Math.min(100, state.audioLevel)}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-12">Motion</span>
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${state.motionLevel > 40 ? 'bg-destructive' : 'bg-primary'}`}
                  style={{ width: `${Math.min(100, state.motionLevel)}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default WebcamMonitor;
