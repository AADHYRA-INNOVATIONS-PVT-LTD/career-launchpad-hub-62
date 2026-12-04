-- ==============================================================================
-- Migration: 20260609000000_fix_two_sum_starter_code.sql
-- Description: Remove accidentally committed Python 3 reference solution from
--              starter_code for 'two-sum-indices' so candidates only see boilerplate.
-- ==============================================================================

UPDATE public.career_coding_problems
SET starter_code = jsonb_set(
  COALESCE(starter_code, '{}'::jsonb),
  '{python}',
  to_jsonb(
    E'import sys\n\ndef solve():\n    data = sys.stdin.read().strip().split()\n    n = int(data[0])\n    nums = list(map(int, data[1:1+n]))\n    target = int(data[1+n])\n    # Write your solution here and print i j\n\nsolve()\n'::text
  ),
  true
)
WHERE slug = 'two-sum-indices';
