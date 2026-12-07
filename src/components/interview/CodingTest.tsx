import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Clock,
  Play,
  CheckCircle,
  Code,
  Terminal,
  AlertTriangle,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import WebcamMonitor from './WebcamMonitor';
import CodeEditor from './CodeEditor';
import { useWebcamProctoring, ProctoringViolationType } from '@/hooks/useWebcamProctoring';
import { useToast } from '@/hooks/use-toast';

export interface CodingProblemItem {
  id: string;
  title: string;
  description: string;
  examples: { input: string; output: string; explanation?: string }[];
  constraints: string[];
  difficulty: string;
  starter_code?: Record<string, string>;
  testCases?: { input: string; expected: string }[];
  sampleCases?: { id: string; stdin: string; expected_stdout: string }[];
}

export interface CodeRunResult {
  passed: boolean;
  caseNumber?: number;
  input?: string;
  expected?: string;
  actual?: string;
  stderr?: string;
  compileOutput?: string;
  timeMs?: number;
  status?: string;
  output?: string;
}

interface CodingTestProps {
  problems: CodingProblemItem[];
  timeLimit: number; // minutes
  expiresAt?: string;
  onRunCode?: (problemId: string, language: string, code: string) => Promise<{
    passedCases: number;
    totalCases: number;
    results: CodeRunResult[];
  }>;
  onComplete: (solutions: Record<string, { code: string; language: string; passed: boolean }>) => void;
  onDisqualify: (reason?: ProctoringViolationType) => void;
  onProctoringWarning?: (type: ProctoringViolationType, warningNumber: number, details?: Record<string, unknown>) => void;
}

const LANGUAGES = [
  { id: 'python', name: 'Python 3', template: '# Write your solution reading from stdin\nimport sys\n\ndata = sys.stdin.read().strip()\n' },
  { id: 'javascript', name: 'JavaScript (Node)', template: 'const fs = require("fs");\nconst input = fs.readFileSync(0, "utf8").trim();\n' },
  { id: 'java', name: 'Java', template: 'import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n    }\n}\n' },
  { id: 'cpp', name: 'C++17', template: '#include <iostream>\nusing namespace std;\n\nint main() {\n    return 0;\n}\n' },
];

const CodingTest = ({
  problems,
  timeLimit,
  expiresAt,
  onRunCode,
  onComplete,
  onDisqualify,
  onProctoringWarning,
}: CodingTestProps) => {
  const { toast } = useToast();
  const [currentProblem, setCurrentProblem] = useState(0);
  const [solutions, setSolutions] = useState<Record<string, { code: string; language: string }>>({});
  const [testResults, setTestResults] = useState<Record<string, CodeRunResult[]>>({});
  const [activeTab, setActiveTab] = useState<'code' | 'output'>('code');

  const computeInitialSeconds = () => {
    if (expiresAt) {
      return Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
    }
    return timeLimit * 60;
  };

  const [timeRemaining, setTimeRemaining] = useState(computeInitialSeconds);
  const [testStarted, setTestStarted] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittedRef = useRef(false);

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

  const problem = problems[currentProblem];

  const getStarter = useCallback((prob: CodingProblemItem | undefined, lang: string) => {
    if (prob?.starter_code && prob.starter_code[lang]) {
      return prob.starter_code[lang];
    }
    return LANGUAGES.find((l) => l.id === lang)?.template || '';
  }, []);

  const currentSolution = problem
    ? solutions[problem.id] || { code: getStarter(problem, 'python'), language: 'python' }
    : { code: '', language: 'python' };

  const handleSubmitAll = useCallback(async () => {
    if (submittedRef.current || state.isDisqualified) return;
    submittedRef.current = true;
    setIsSubmitting(true);
    stopCamera();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    const finalSolutions: Record<string, { code: string; language: string; passed: boolean }> = {};
    problems.forEach((p) => {
      const sol = solutions[p.id];
      const results = testResults[p.id] || [];
      const passed = results.length > 0 && results.every((r) => r.passed);
      finalSolutions[p.id] = {
        code: sol?.code || '',
        language: sol?.language || 'python',
        passed,
      };
    });

    onComplete(finalSolutions);
  }, [problems, solutions, testResults, stopCamera, onComplete, state.isDisqualified]);

  useEffect(() => {
    if (!testStarted || state.isDisqualified) return;
    if (timeRemaining <= 0) {
      handleSubmitAll();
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
  }, [testStarted, timeRemaining, state.isDisqualified, handleSubmitAll]);

  useEffect(() => {
    if (testStarted && timeRemaining === 0 && !submittedRef.current) {
      handleSubmitAll();
    }
  }, [testStarted, timeRemaining, handleSubmitAll]);

  // Disable copy/paste
  useEffect(() => {
    if (!testStarted) return;
    const preventCopy = (e: Event) => {
      e.preventDefault();
      toast({
        title: 'Action Blocked',
        description: 'Copy/paste is not allowed during the coding test.',
        variant: 'destructive',
      });
    };
    document.addEventListener('copy', preventCopy);
    document.addEventListener('paste', preventCopy);
    return () => {
      document.removeEventListener('copy', preventCopy);
      document.removeEventListener('paste', preventCopy);
    };
  }, [testStarted, toast]);

  const handleStartTest = async () => {
    const cameraStarted = await startCamera();
    if (cameraStarted) {
      const initial: Record<string, { code: string; language: string }> = {};
      problems.forEach((p) => {
        initial[p.id] = { code: getStarter(p, 'python'), language: 'python' };
      });
      setSolutions(initial);
      setTestStarted(true);
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } else {
      toast({
        title: 'Camera & Microphone Required',
        description: 'Please allow camera and microphone access to start the coding round.',
        variant: 'destructive',
      });
    }
  };

  const updateSolution = (code: string) => {
    if (!problem) return;
    setSolutions((prev) => ({
      ...prev,
      [problem.id]: { ...currentSolution, code },
    }));
  };

  const updateLanguage = (language: string) => {
    if (!problem) return;
    setSolutions((prev) => ({
      ...prev,
      [problem.id]: { code: getStarter(problem, language), language },
    }));
  };

  const runCode = async () => {
    if (!problem) return;
    setIsRunning(true);
    setActiveTab('output');
    setOutput('Executing code in sandbox...\n');

    try {
      if (onRunCode) {
        const res = await onRunCode(problem.id, currentSolution.language, currentSolution.code);
        setTestResults((prev) => ({ ...prev, [problem.id]: res.results }));

        const formatted = res.results
          .map((r, idx) => {
            const num = r.caseNumber ?? idx + 1;
            const statusText = r.passed ? 'PASSED' : `FAILED (${r.status || 'Mismatch'})`;
            const lines = [
              `Sample Case #${num}: ${statusText}${r.timeMs ? ` • ${r.timeMs}ms` : ''}`,
              `  Input:\n${r.input || ''}`,
              `  Expected: ${r.expected ?? ''}`,
              `  Actual:   ${r.actual ?? ''}`,
            ];
            if (r.compileOutput) lines.push(`  Compiler Output:\n${r.compileOutput}`);
            if (r.stderr) lines.push(`  Stderr:\n${r.stderr}`);
            return lines.join('\n');
          })
          .join('\n\n────────────────────────\n\n');

        setOutput(`Passed ${res.passedCases}/${res.totalCases} sample cases\n\n${formatted}`);
      } else {
        setOutput('No code execution handler configured.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Execution failed';
      setOutput(`Execution Error:\n${msg}`);
      toast({
        title: 'Execution Error',
        description: msg,
        variant: 'destructive',
      });
    } finally {
      setIsRunning(false);
    }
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
          <ShieldAlert className="h-16 w-16 mx-auto text-destructive mb-4" />
          <h2 className="text-2xl font-bold text-destructive mb-2">Assessment Terminated</h2>
          <p className="text-muted-foreground">
            Reason: <span className="font-semibold text-foreground capitalize">{(state.disqualificationReason || 'proctoring_violation').replace(/_/g, ' ')}</span>
          </p>
        </CardContent>
      </Card>
    );
  }

  if (!testStarted) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code className="h-6 w-6" />
            Coding Round Instructions
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">Round Overview</p>
                <p className="text-sm text-muted-foreground">
                  {problems.length} coding problems • {timeLimit} minutes • Real sandboxed execution
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Code className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">Languages Supported</p>
                <p className="text-sm text-muted-foreground">
                  Python 3, JavaScript (Node), Java, C++17 (read from stdin, write to stdout)
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5" />
              <div>
                <p className="font-medium">AI Proctoring Rules</p>
                <ul className="text-sm text-muted-foreground list-disc list-inside space-y-1">
                  <li><strong>Tab / Window Switch:</strong> Immediate termination (0 tolerance)</li>
                  <li><strong>Camera &amp; Mic:</strong> Noise &amp; motion monitored (max 3 warnings)</li>
                  <li><strong>Copy/Paste:</strong> Disabled</li>
                </ul>
              </div>
            </div>
          </div>

          <Button onClick={handleStartTest} className="w-full" size="lg">
            <Play className="h-5 w-5 mr-2" />
            Enable Camera &amp; Mic and Start Coding Round
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!problem) return null;

  return (
    <div className="grid lg:grid-cols-4 gap-4">
      {/* Left: Problem Statement */}
      <div className="lg:col-span-2 space-y-4">
        <Card>
          <CardHeader className="py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className={`h-5 w-5 ${timeRemaining < 300 ? 'text-destructive' : 'text-muted-foreground'}`} />
                <span className={`font-mono font-bold ${timeRemaining < 300 ? 'text-destructive' : ''}`}>
                  {formatTime(timeRemaining)}
                </span>
              </div>
              <Button onClick={handleSubmitAll} disabled={isSubmitting}>
                {isSubmitting ? 'Submitting & Grading...' : 'Submit All Solutions'}
              </Button>
            </div>
          </CardHeader>
        </Card>

        <Card className="min-h-[460px] max-h-[calc(100vh-240px)] overflow-auto">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">{problem.title}</CardTitle>
              <Badge variant={problem.difficulty === 'hard' ? 'destructive' : problem.difficulty === 'medium' ? 'secondary' : 'default'}>
                {problem.difficulty}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <p className="whitespace-pre-line">{problem.description}</p>

              <h4>Examples:</h4>
              {problem.examples.map((ex, i) => (
                <div key={i} className="bg-muted p-3 rounded-lg text-xs font-mono space-y-1">
                  <div><strong>Input:</strong><pre className="mt-0.5 whitespace-pre-wrap">{ex.input}</pre></div>
                  <div><strong>Output:</strong><pre className="mt-0.5 whitespace-pre-wrap">{ex.output}</pre></div>
                  {ex.explanation && <p className="text-muted-foreground m-0">{ex.explanation}</p>}
                </div>
              ))}

              <h4>Constraints:</h4>
              <ul>
                {problem.constraints.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>

            <div className="flex gap-2 pt-4 border-t flex-wrap">
              {problems.map((p, i) => (
                <Button
                  key={p.id}
                  variant={i === currentProblem ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setCurrentProblem(i)}
                  className="relative"
                >
                  Problem {i + 1}
                  {testResults[p.id] && (
                    <span
                      className={`absolute -top-1 -right-1 w-3 h-3 rounded-full ${
                        testResults[p.id].every((r) => r.passed) ? 'bg-green-500' : 'bg-red-500'
                      }`}
                    />
                  )}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right: Proctoring + Editor + Output */}
      <div className="lg:col-span-2 space-y-4">
        <WebcamMonitor videoRef={videoRef} canvasRef={canvasRef} state={state} compact />

        <Card className="min-h-[420px] flex flex-col">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'code' | 'output')} className="h-full flex flex-col">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <TabsList>
                  <TabsTrigger value="code">Code</TabsTrigger>
                  <TabsTrigger value="output">Output</TabsTrigger>
                </TabsList>
                <Select value={currentSolution.language} onValueChange={updateLanguage}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map((lang) => (
                      <SelectItem key={lang.id} value={lang.id}>{lang.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-3">
              <TabsContent value="code" className="flex-1 mt-0">
                <CodeEditor
                  value={currentSolution.code}
                  onChange={updateSolution}
                  language={currentSolution.language}
                  onRunShortcut={runCode}
                  disabled={isRunning || isSubmitting}
                />
              </TabsContent>
              <TabsContent value="output" className="flex-1 mt-0">
                <div className="h-full min-h-[340px] max-h-[380px] bg-slate-950 text-emerald-400 p-4 rounded-lg font-mono text-xs overflow-auto whitespace-pre-wrap border border-slate-800">
                  {output || 'Click "Run Code" (or Ctrl+Enter) to execute against sample test cases...'}
                </div>
              </TabsContent>

              <div className="flex items-center justify-between gap-2">
                <Button onClick={runCode} disabled={isRunning || isSubmitting} className="gap-2">
                  {isRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Terminal className="h-4 w-4" />}
                  {isRunning ? 'Running...' : 'Run Code'}
                </Button>
                <span className="text-xs text-muted-foreground">Tip: Ctrl/Cmd + Enter to run</span>
              </div>
            </CardContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
};

export default CodingTest;
