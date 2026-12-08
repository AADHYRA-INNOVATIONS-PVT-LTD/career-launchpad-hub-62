import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Flag,
  CheckCircle,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import WebcamMonitor from './WebcamMonitor';
import { useWebcamProctoring, ProctoringViolationType } from '@/hooks/useWebcamProctoring';
import { useToast } from '@/hooks/use-toast';

export interface MCQQuestionItem {
  id: string;
  question_text: string;
  options: string[];
  difficulty: string;
  points: number;
  topic?: string;
}

export interface MCQDetailedAnswer {
  selectedIndex: number;
  selectedText: string;
  timeSpent: number;
  flagged: boolean;
}

interface MCQTestProps {
  questions: MCQQuestionItem[];
  timeLimit: number; // in minutes
  expiresAt?: string; // ISO timestamp for server-synced timer
  onComplete: (
    answers: Record<string, string>,
    score: number,
    detailedAnswers?: Record<string, MCQDetailedAnswer>,
  ) => void;
  onDisqualify: (reason?: ProctoringViolationType) => void;
  onProctoringWarning?: (type: ProctoringViolationType, warningNumber: number, details?: Record<string, unknown>) => void;
}

const MCQTest = ({
  questions,
  timeLimit,
  expiresAt,
  onComplete,
  onDisqualify,
  onProctoringWarning,
}: MCQTestProps) => {
  const { toast } = useToast();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [answerIndices, setAnswerIndices] = useState<Record<string, number>>({});
  const [timeSpentMap, setTimeSpentMap] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Set<string>>(new Set());

  const computeInitialSeconds = () => {
    if (expiresAt) {
      const diff = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
      return Math.max(0, diff);
    }
    return timeLimit * 60;
  };

  const [timeRemaining, setTimeRemaining] = useState<number>(computeInitialSeconds);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testStarted, setTestStarted] = useState(false);

  const submittedRef = useRef(false);
  const questionEnteredAtRef = useRef<number>(Date.now());
  const currentQuestionIdRef = useRef<string | undefined>(questions[0]?.id);

  const { videoRef, canvasRef, state, startCamera, stopCamera } = useWebcamProctoring({
    maxViolations: 3,
    instantTerminateOnTabSwitch: true,
    onViolation: (type, warningNum, details) => {
      toast({
        title: `Proctoring Warning (${warningNum}/3)`,
        description: `${type.replace(/_/g, ' ')} detected. Repeated violations will terminate your test.`,
        variant: 'destructive',
      });
      onProctoringWarning?.(type, warningNum, details);
    },
    onDisqualify: (reason) => {
      stopCamera();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      onDisqualify(reason);
    },
  });

  // Track time spent per question when switching
  const flushTimeSpent = useCallback(() => {
    const qId = currentQuestionIdRef.current;
    if (!qId) return;
    const elapsed = Math.max(0, Math.round((Date.now() - questionEnteredAtRef.current) / 1000));
    questionEnteredAtRef.current = Date.now();
    if (elapsed > 0) {
      setTimeSpentMap((prev) => ({ ...prev, [qId]: (prev[qId] || 0) + elapsed }));
    }
  }, []);

  useEffect(() => {
    currentQuestionIdRef.current = questions[currentIndex]?.id;
    questionEnteredAtRef.current = Date.now();
  }, [currentIndex, questions]);

  const handleSubmit = useCallback(() => {
    if (submittedRef.current || state.isDisqualified) return;
    submittedRef.current = true;
    setIsSubmitting(true);

    const qId = currentQuestionIdRef.current;
    const lastElapsed = qId ? Math.max(0, Math.round((Date.now() - questionEnteredAtRef.current) / 1000)) : 0;

    stopCamera();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    const detailed: Record<string, MCQDetailedAnswer> = {};
    questions.forEach((q) => {
      const idx = answerIndices[q.id];
      const text = answers[q.id];
      if (typeof idx === 'number' && text !== undefined) {
        detailed[q.id] = {
          selectedIndex: idx,
          selectedText: text,
          timeSpent: (timeSpentMap[q.id] || 0) + (q.id === qId ? lastElapsed : 0),
          flagged: flagged.has(q.id),
        };
      }
    });

    const fallbackScore = Object.keys(answers).length * 10;
    onComplete(answers, fallbackScore, detailed);
  }, [answers, answerIndices, flagged, onComplete, questions, state.isDisqualified, stopCamera, timeSpentMap]);

  // Countdown timer
  useEffect(() => {
    if (!testStarted || state.isDisqualified) return;
    if (timeRemaining <= 0) {
      handleSubmit();
      return;
    }

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [testStarted, timeRemaining, state.isDisqualified, handleSubmit]);

  // Auto-submit when timer hits 0
  useEffect(() => {
    if (testStarted && timeRemaining === 0 && !submittedRef.current) {
      handleSubmit();
    }
  }, [testStarted, timeRemaining, handleSubmit]);

  // Block copy, paste, right-click, and keyboard shortcuts
  useEffect(() => {
    if (!testStarted) return;

    const preventCopy = (e: Event) => {
      e.preventDefault();
      toast({
        title: 'Action Blocked',
        description: 'Copy, paste, and context menu are disabled during the test.',
        variant: 'destructive',
      });
    };

    const preventKeys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'a', 'p', 'x'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        toast({
          title: 'Shortcut Blocked',
          description: 'Keyboard shortcuts are disabled during the test.',
          variant: 'destructive',
        });
      }
    };

    document.addEventListener('copy', preventCopy);
    document.addEventListener('paste', preventCopy);
    document.addEventListener('contextmenu', preventCopy);
    document.addEventListener('keydown', preventKeys);

    return () => {
      document.removeEventListener('copy', preventCopy);
      document.removeEventListener('paste', preventCopy);
      document.removeEventListener('contextmenu', preventCopy);
      document.removeEventListener('keydown', preventKeys);
    };
  }, [testStarted, toast]);

  const handleStartTest = async () => {
    const cameraStarted = await startCamera();
    if (cameraStarted) {
      questionEnteredAtRef.current = Date.now();
      setTestStarted(true);
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      toast({
        title: 'Camera & Microphone Required',
        description: 'Please allow both camera and microphone access to start the AI-proctored MCQ test.',
        variant: 'destructive',
      });
    }
  };

  const handleAnswerChange = (questionId: string, optionText: string, optionIndex: number) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionText }));
    setAnswerIndices((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const navigateToIndex = (nextIdx: number) => {
    flushTimeSpent();
    setCurrentIndex(nextIdx);
  };

  const toggleFlag = (questionId: string) => {
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (state.isDisqualified) {
    return (
      <Card className="max-w-2xl mx-auto border-destructive">
        <CardContent className="p-8 text-center">
          <div className="text-destructive mb-4">
            <ShieldAlert className="h-16 w-16 mx-auto" />
          </div>
          <h2 className="text-2xl font-bold text-destructive mb-2">Assessment Terminated</h2>
          <p className="text-muted-foreground mb-2">
            Reason: <span className="font-semibold text-foreground capitalize">{(state.disqualificationReason || 'proctoring_violation').replace(/_/g, ' ')}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            This termination has been recorded to your application record.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!testStarted) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle>MCQ Assessment Instructions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">Test Overview</p>
                <p className="text-sm text-muted-foreground">
                  {questions.length} randomized role-specific questions • {timeLimit} minutes • Server-graded
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5" />
              <div>
                <p className="font-medium">Strict AI Proctoring Rules</p>
                <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
                  <li><strong>Tab / Window Switch:</strong> Immediate termination (0 tolerance)</li>
                  <li><strong>Camera & Microphone:</strong> Must remain enabled with face centered</li>
                  <li><strong>Noise & Motion:</strong> Up to 3 warnings before automatic termination</li>
                  <li><strong>Copy/Paste:</strong> Disabled throughout the assessment</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="bg-muted/50 p-4 rounded-lg text-sm text-muted-foreground text-center">
            Grant Camera &amp; Microphone permission when prompted. Stay in a quiet, well-lit room and do not leave this tab.
          </div>

          <Button onClick={handleStartTest} className="w-full" size="lg">
            Enable Camera &amp; Mic and Start MCQ Test
          </Button>
        </CardContent>
      </Card>
    );
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  if (!currentQuestion) {
    return null;
  }

  return (
    <div className="grid lg:grid-cols-4 gap-6">
      {/* Main Question Area */}
      <div className="lg:col-span-3 space-y-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Clock className={`h-5 w-5 ${timeRemaining < 180 ? 'text-destructive' : 'text-muted-foreground'}`} />
                <span className={`font-mono text-lg font-bold ${timeRemaining < 180 ? 'text-destructive' : ''}`}>
                  {formatTime(timeRemaining)}
                </span>
              </div>
              <span className="text-sm text-muted-foreground">
                {answeredCount}/{questions.length} answered
              </span>
            </div>
            <Progress value={progress} className="h-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-lg">
                Question {currentIndex + 1} of {questions.length}
              </CardTitle>
              <div className="flex items-center gap-2">
                {currentQuestion.topic && <Badge variant="outline">{currentQuestion.topic}</Badge>}
                <Badge variant={currentQuestion.difficulty === 'hard' ? 'destructive' : currentQuestion.difficulty === 'medium' ? 'secondary' : 'default'}>
                  {currentQuestion.difficulty}
                </Badge>
                <Badge variant="outline">{currentQuestion.points} pts</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-lg leading-relaxed">{currentQuestion.question_text}</p>

            <RadioGroup
              value={typeof answerIndices[currentQuestion.id] === 'number' ? String(answerIndices[currentQuestion.id]) : ''}
              onValueChange={(val) => {
                const idx = Number(val);
                handleAnswerChange(currentQuestion.id, currentQuestion.options[idx], idx);
              }}
              className="space-y-3"
            >
              {currentQuestion.options.map((option, index) => (
                <div key={index} className="flex items-center space-x-3 p-3.5 rounded-lg border hover:bg-muted/50 transition-colors">
                  <RadioGroupItem value={String(index)} id={`option-${currentQuestion.id}-${index}`} />
                  <Label htmlFor={`option-${currentQuestion.id}-${index}`} className="flex-1 cursor-pointer">
                    {option}
                  </Label>
                </div>
              ))}
            </RadioGroup>

            <div className="flex items-center justify-between pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => navigateToIndex(Math.max(0, currentIndex - 1))}
                disabled={currentIndex === 0}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>

              <Button
                variant="ghost"
                onClick={() => toggleFlag(currentQuestion.id)}
                className={flagged.has(currentQuestion.id) ? 'text-amber-500' : ''}
              >
                <Flag className="h-4 w-4 mr-1" />
                {flagged.has(currentQuestion.id) ? 'Flagged' : 'Flag'}
              </Button>

              {currentIndex < questions.length - 1 ? (
                <Button onClick={() => navigateToIndex(currentIndex + 1)}>
                  Next
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              ) : (
                <Button onClick={handleSubmit} disabled={isSubmitting}>
                  {isSubmitting ? 'Submitting...' : 'Submit MCQ Test'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Proctoring & Navigator Sidebar */}
      <div className="space-y-4">
        <WebcamMonitor videoRef={videoRef} canvasRef={canvasRef} state={state} />

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Question Navigator</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, index) => (
                <Button
                  key={q.id}
                  variant="outline"
                  size="sm"
                  className={`p-0 h-8 w-8 ${
                    index === currentIndex ? 'ring-2 ring-primary' : ''
                  } ${
                    answers[q.id] !== undefined ? 'bg-primary text-primary-foreground' : ''
                  } ${
                    flagged.has(q.id) ? 'border-amber-500 border-2' : ''
                  }`}
                  onClick={() => navigateToIndex(index)}
                >
                  {index + 1}
                </Button>
              ))}
            </div>
            <div className="flex gap-4 mt-4 text-xs">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded bg-primary" />
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded border-2 border-amber-500" />
                <span>Flagged</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default MCQTest;
