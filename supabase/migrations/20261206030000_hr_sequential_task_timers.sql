-- HR task deadlines are fixed at 5/10/5/10 days, independent of the selected
-- 1–6 month internship term. Later timers are initialized by the dashboard
-- when the corresponding task unlocks.
UPDATE public.hr_task_submissions task
SET due_at = CASE task.task_number
  WHEN 1 THEN intern.start_date::TIMESTAMP + INTERVAL '5 days'
  WHEN 2 THEN NULL
  WHEN 3 THEN NULL
  WHEN 4 THEN NULL
END
FROM public.internships intern
WHERE task.internship_id = intern.id
  AND task.task_number BETWEEN 1 AND 4
  AND intern.program_type = 'hr'
  AND intern.start_date IS NOT NULL
  AND (task.task_number = 1 OR task.status <> 'approved');
