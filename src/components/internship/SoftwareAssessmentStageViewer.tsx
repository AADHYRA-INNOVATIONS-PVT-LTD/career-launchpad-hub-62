import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  Code2,
  Database,
  FileCode2,
  FolderGit2,
  Server,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import type { SoftwareTask } from "@/types/internship";

const tierBadgeClass = (tier: "Beginner" | "Intermediate" | "Advanced") => {
  switch (tier) {
    case "Beginner":
      return "bg-emerald-500/10 text-emerald-700 border-emerald-500/30";
    case "Intermediate":
      return "bg-blue-500/10 text-blue-700 border-blue-500/30";
    case "Advanced":
      return "bg-rose-500/10 text-rose-700 border-rose-500/30";
  }
};

const bugBadgeClass = (cat: string) => {
  switch (cat) {
    case "Syntax Error":
      return "bg-rose-500/10 text-rose-700 border-rose-500/30";
    case "Runtime Error":
      return "bg-orange-500/10 text-orange-700 border-orange-500/30";
    case "Logical Error":
      return "bg-amber-500/10 text-amber-800 border-amber-500/30";
    case "Incorrect Output":
      return "bg-purple-500/10 text-purple-700 border-purple-500/30";
    default:
      return "bg-blue-500/10 text-blue-700 border-blue-500/30";
  }
};

interface SoftwareAssessmentStageViewerProps {
  task: SoftwareTask;
}

export const SoftwareAssessmentStageViewer = ({ task }: SoftwareAssessmentStageViewerProps) => {
  const payload = task.assessment_payload;
  const [tierFilter, setTierFilter] = useState<"All" | "Beginner" | "Intermediate" | "Advanced">("All");

  if (!payload) return null;

  return (
    <div className="space-y-6">
      {/* Stage 01: Logic Arena — 7 Original Programming Challenges */}
      {payload.challenges && payload.challenges.length > 0 && (
        <Card className="shadow-card border-primary/25">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Terminal className="h-5 w-5 text-primary" />
                  Programming Challenges ({payload.challenges.length} Problems)
                </CardTitle>
                <CardDescription className="text-xs mt-1">
                  Supported languages: {(payload.supported_languages || ["Python", "Java", "C++", "JavaScript"]).join(" · ")}. Hidden boundary cases are evaluated during review.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["All", "Beginner", "Intermediate", "Advanced"] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTierFilter(tier)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      tierFilter === tier
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-card text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {payload.challenges
              .filter((c) => tierFilter === "All" || c.tier === tierFilter)
              .map((ch) => (
                <div key={ch.id} className="rounded-xl border bg-muted/20 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-heading font-semibold text-base">
                      Challenge 0{ch.number}: {ch.title}
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="outline" className={`text-xs ${tierBadgeClass(ch.tier)}`}>
                        {ch.tier}
                      </Badge>
                      <Badge variant="secondary" className="text-xs font-mono">
                        Time: {ch.expected_time_complexity}
                      </Badge>
                      <Badge variant="secondary" className="text-xs font-mono">
                        Space: {ch.expected_space_complexity}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-sm text-foreground/90 leading-relaxed">{ch.problem_statement}</p>

                  <div className="grid md:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg border bg-card p-3 space-y-1">
                      <p className="font-semibold text-muted-foreground uppercase tracking-wider text-[10px]">
                        Input Specification
                      </p>
                      <p>{ch.input_spec}</p>
                      <p className="font-semibold text-muted-foreground uppercase tracking-wider text-[10px] pt-1.5">
                        Output Specification
                      </p>
                      <p>{ch.output_spec}</p>
                    </div>

                    <div className="rounded-lg border bg-card p-3 space-y-1">
                      <p className="font-semibold text-muted-foreground uppercase tracking-wider text-[10px]">
                        Constraints &amp; Evaluation Focus
                      </p>
                      <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                        {ch.constraints.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                      <p className="pt-1 text-primary font-medium">{ch.evaluation_focus}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Sample Test Cases
                    </p>
                    <div className="grid md:grid-cols-2 gap-2.5">
                      {ch.sample_cases.map((sc, idx) => (
                        <div key={idx} className="rounded-lg border bg-slate-950 text-slate-100 p-3 text-xs space-y-1.5 font-mono">
                          <div>
                            <span className="text-slate-400">Input:</span>
                            <pre className="whitespace-pre-wrap mt-0.5 text-emerald-300">{sc.input}</pre>
                          </div>
                          <div>
                            <span className="text-slate-400">Output:</span>
                            <pre className="whitespace-pre-wrap mt-0.5 text-amber-300">{sc.output}</pre>
                          </div>
                          <p className="font-sans text-[11px] text-slate-300 pt-0.5">{sc.explanation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
          </CardContent>
        </Card>
      )}

      {/* Stage 02: Bug Hunter — 5 Broken Source Exercises */}
      {payload.debugging_exercises && payload.debugging_exercises.length > 0 && (
        <Card className="shadow-card border-primary/25">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bug className="h-5 w-5 text-primary" />
              Debugging Exercises ({payload.debugging_exercises.length} Broken Modules)
            </CardTitle>
            <CardDescription className="text-xs">
              Fix all 5 exercises and include: 1. Original issue, 2. Root cause, 3. Corrected source code, and 4. Explanation of the fix.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {payload.debugging_exercises.map((bug) => (
              <div key={bug.id} className="rounded-xl border bg-muted/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-heading font-semibold text-base">
                    Exercise 0{bug.number}: {bug.title}
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline" className={`text-xs ${bugBadgeClass(bug.bug_category)}`}>
                      {bug.bug_category}
                    </Badge>
                    <Badge variant="secondary" className="text-xs font-mono">
                      {bug.language}
                    </Badge>
                  </div>
                </div>

                <div className="rounded-lg border border-amber-300/60 bg-amber-50/60 dark:bg-amber-950/20 p-3 text-xs">
                  <strong>Observed Failure Symptom:</strong> {bug.symptom}
                </div>

                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Broken Source Code:</p>
                  <pre className="rounded-lg bg-slate-950 text-slate-100 p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
                    <code>{bug.buggy_code}</code>
                  </pre>
                </div>

                <div className="grid md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border bg-card p-3">
                    <p className="font-semibold text-muted-foreground mb-1">Sample Trigger Input</p>
                    <code className="font-mono text-[11px] break-all">{bug.sample_input}</code>
                  </div>
                  <div className="rounded-lg border bg-card p-3">
                    <p className="font-semibold text-muted-foreground mb-1">Expected Fixed Behavior</p>
                    <p>{bug.expected_behavior}</p>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Stage 03: API & Database Investigator */}
      {payload.api_db_assessment && (
        <div className="space-y-6">
          <Card className="shadow-card border-primary/25">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Database className="h-5 w-5 text-primary" /> Sample PostgreSQL Tables &amp; Dataset
              </CardTitle>
              <CardDescription className="text-xs">
                Use these exact table and column names to execute SQL-01 through SQL-05 cleanly.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid lg:grid-cols-2 gap-4">
              {payload.api_db_assessment.sample_tables.map((tbl) => (
                <div key={tbl.table_name} className="rounded-xl border p-3 space-y-2 bg-card overflow-x-auto">
                  <p className="font-mono text-xs font-bold text-primary">{tbl.table_name}</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {tbl.columns.map((col) => (
                          <TableHead key={col} className="text-[11px] font-mono h-8 px-2">
                            {col}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tbl.sample_rows.map((row, rIdx) => (
                        <TableRow key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <TableCell key={cIdx} className="text-[11px] py-1.5 px-2">
                              {cell}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="shadow-card border-primary/25">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Server className="h-5 w-5 text-primary" /> REST API Incident Scenarios (GET / POST / PUT / DELETE)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {payload.api_db_assessment.api_scenarios.map((api) => (
                <div key={api.id} className="rounded-xl border bg-muted/20 p-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge className="font-mono">{api.method}</Badge>
                      <code className="font-mono font-semibold text-sm">{api.endpoint}</code>
                    </div>
                    <Badge variant="destructive" className="font-mono">
                      Observed HTTP {api.observed_status}
                    </Badge>
                  </div>
                  {api.request_payload && (
                    <div className="rounded bg-slate-950 text-sky-300 p-2.5 font-mono overflow-x-auto">
                      Request Body: {api.request_payload}
                    </div>
                  )}
                  <div className="rounded bg-slate-950 text-amber-300 p-2.5 font-mono overflow-x-auto">
                    Observed Response: {api.observed_response}
                  </div>
                  <p className="text-foreground">
                    <strong>Investigation Task:</strong> {api.investigation_prompt}
                  </p>
                  <p className="text-muted-foreground">
                    <strong>Target Contract:</strong> HTTP {api.expected_status} · {api.expected_behavior}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Database className="h-5 w-5 text-primary" /> SQL Query Assessment Tasks (SQL-01 to SQL-05)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {payload.api_db_assessment.sql_tasks.map((sq) => (
                <div key={sq.id} className="rounded-xl border p-3.5 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-sm">
                      {sq.id}: {sq.title}
                    </span>
                    <Badge variant="outline">{sq.topic}</Badge>
                  </div>
                  <p className="text-foreground/90">{sq.prompt}</p>
                  <p className="text-muted-foreground font-mono">
                    Expected Columns: {sq.expected_columns.join(", ")}
                  </p>
                  <p className="text-healthcare font-medium">Expected Output: {sq.expected_sample_output}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Stage 04: Code Detective — Existing Sample Codebase */}
      {payload.code_review && (
        <Card className="shadow-card border-primary/25">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileCode2 className="h-5 w-5 text-primary" />
              Code Review Target: {payload.code_review.codebase_title}
            </CardTitle>
            <CardDescription className="text-xs">
              Stack: {payload.code_review.stack}. Inspect both files thoroughly and submit a structured Code Review Report + refactored patches.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-3 text-xs space-y-1">
              <p className="font-semibold">Mandatory Review Dimensions:</p>
              <ul className="list-disc list-inside text-muted-foreground grid sm:grid-cols-2 gap-1">
                {payload.code_review.review_focus_areas.map((area, idx) => (
                  <li key={idx}>{area}</li>
                ))}
              </ul>
            </div>

            <Tabs defaultValue={payload.code_review.source_files[0]?.filename}>
              <TabsList className="flex flex-wrap h-auto gap-1">
                {payload.code_review.source_files.map((f) => (
                  <TabsTrigger key={f.filename} value={f.filename} className="font-mono text-xs gap-1.5">
                    <Code2 className="h-3.5 w-3.5" /> {f.filename}
                  </TabsTrigger>
                ))}
              </TabsList>
              {payload.code_review.source_files.map((f) => (
                <TabsContent key={f.filename} value={f.filename}>
                  <pre className="rounded-xl bg-slate-950 text-slate-100 p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                    <code>{f.code}</code>
                  </pre>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Stages 05 & 06: Approved Project Domains & Sprint Plan */}
      {payload.project_stage && (
        <Card className="shadow-card border-primary/25">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <FolderGit2 className="h-5 w-5 text-primary" />
                Approved Project Domains ({payload.project_stage.suggested_duration})
              </CardTitle>
              <Badge variant="outline">Choose 1 Domain to Build &amp; Deploy</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
              {payload.project_stage.project_domains.map((dom) => (
                <div key={dom.name} className="rounded-xl border bg-muted/20 p-3.5 space-y-2">
                  <p className="font-semibold text-sm text-primary">{dom.name}</p>
                  <p className="text-xs text-muted-foreground">{dom.summary}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {dom.key_modules.map((m) => (
                      <Badge key={m} variant="secondary" className="text-[10px]">
                        {m}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border bg-card p-3.5 space-y-2 text-xs">
              <p className="font-semibold">Recommended {payload.project_stage.suggested_duration} Execution Plan:</p>
              <ul className="space-y-1.5">
                {payload.project_stage.milestone_plan.map((m, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-healthcare shrink-0 mt-0.5" />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Common Mistakes & Plagiarism / Originality Guidelines */}
      {((task.common_mistakes && task.common_mistakes.length > 0) ||
        (task.plagiarism_guidelines && task.plagiarism_guidelines.length > 0)) && (
        <div className="grid lg:grid-cols-2 gap-6">
          {task.common_mistakes && task.common_mistakes.length > 0 && (
            <Card className="shadow-card border-amber-300/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4" /> Common Mistakes to Avoid
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground list-disc list-inside">
                  {task.common_mistakes.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {task.plagiarism_guidelines && task.plagiarism_guidelines.length > 0 && (
            <Card className="shadow-card border-destructive/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-destructive">
                  <ShieldAlert className="h-4 w-4" /> Plagiarism &amp; Originality Policy
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground list-disc list-inside">
                  {task.plagiarism_guidelines.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
