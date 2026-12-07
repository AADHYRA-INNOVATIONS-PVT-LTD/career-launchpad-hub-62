import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import JobPage from '../JobPage';
import CareerApplyPage from '../CareerApplyPage';
import ApplyDialog from '@/components/career/ApplyDialog';
import CareerHRScheduleCard from '@/components/career/CareerHRScheduleCard';
import {
  getRoundRetakeStatus,
  CAREER_RETAKE_COOLDOWN_DAYS,
  toDateTimeLocalInput,
} from '@/types/career';

const mockNavigate = vi.fn();
let mockUser: any = null;

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    profile: null,
    studentProfile: null,
    roles: mockUser ? ['student'] : [],
    loading: false,
    isAdmin: false,
    isStudent: Boolean(mockUser),
    isEmployer: false,
    userRole: mockUser ? 'student' : null,
    signOut: vi.fn(),
  }),
}));

let mockCareerRoleResult: { data: any; error: any } = { data: [], error: null };

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: async () => ({ data: [], error: null }),
          is: async () => ({ count: 0, error: null }),
          eq: () => ({
            maybeSingle: async () => mockCareerRoleResult,
          }),
        }),
      }),
    }),
  },
}));

describe('Career Page & ApplyDialog (Step 2 -> Step 6 Fee Move)', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    mockUser = null;
  });

  it('displays Registration Form at Step 2 and Pay Evaluation Fee at Step 6 on /career View Details', async () => {
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <JobPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    const viewButtons = await screen.findAllByRole('button', { name: /View Details/i });
    fireEvent.click(viewButtons[0]);

    expect(screen.getByText(/Registration Form/i)).toBeInTheDocument();
    expect(screen.getByText(/Pay Evaluation Fee/i)).toBeInTheDocument();
    expect(screen.getByText(/HR Interview Round/i)).toBeInTheDocument();

    // Clicking Apply Now opens ApplyDialog without Razorpay payment modal
    const applyBtn = screen.getByRole('button', { name: /Apply Now/i });
    fireEvent.click(applyBtn);

    expect(screen.getByText(/No Upfront Payment Required/i)).toBeInTheDocument();
    expect(screen.queryByText(/Pay Securely/i)).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login with returnTo when applying', () => {
    render(
      <MemoryRouter>
        <ApplyDialog
          open={true}
          onClose={vi.fn()}
          job={{
            slug: 'java-full-stack-developer',
            title: 'Java Full Stack Developer',
            company: 'AADHYRA INNOVATIONS',
            experience_display: '0-2 Years',
            salary_display: '₹4.5 - 12 LPA',
            requires_coding: true,
          }}
        />
      </MemoryRouter>,
    );

    const cta = screen.getByRole('button', { name: /Sign In & Apply/i });
    fireEvent.click(cta);

    expect(mockNavigate).toHaveBeenCalledWith(
      '/login?returnTo=%2Fcareer%2Fapply%2Fjava-full-stack-developer',
    );
  });

  it('navigates authenticated students straight to Step 2 registration without Razorpay', () => {
    mockUser = { id: 'user-123', email: 'student@example.com' };

    render(
      <MemoryRouter>
        <ApplyDialog
          open={true}
          onClose={vi.fn()}
          job={{
            slug: 'hr-training-coordinator',
            title: 'HR Training Coordinator',
            company: 'AADHYRA INNOVATIONS',
            experience_display: '0-2 Years',
            salary_display: '₹3-5 LPA',
            requires_coding: false,
          }}
        />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Skipped for Non-IT/i)).toBeInTheDocument();
    const cta = screen.getByRole('button', { name: /Proceed to Registration/i });
    fireEvent.click(cta);

    expect(mockNavigate).toHaveBeenCalledWith('/career/apply/hr-training-coordinator');
  });

  it('renders Step 2 Registration Form in preview mode when career_roles migration is not yet applied', async () => {
    mockUser = { id: 'user-123', email: 'student@example.com' };
    mockCareerRoleResult = {
      data: null,
      error: { message: 'relation "public.career_roles" does not exist' },
    };

    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/career/apply/java-full-stack-developer']}>
          <Routes>
            <Route path="/career/apply/:roleSlug" element={<CareerApplyPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Step 2: Candidate Registration Form/i)).toBeInTheDocument();
    expect(screen.getByText(/UI Preview Mode — Supabase Career Tables Not Found Yet/i)).toBeInTheDocument();
    expect(screen.getByText(/Java Full Stack Developer/i)).toBeInTheDocument();
  });

  it('renders Career Role Not Found when slug does not match any role', async () => {
    mockUser = { id: 'user-123', email: 'student@example.com' };
    mockCareerRoleResult = {
      data: null,
      error: { message: 'relation "public.career_roles" does not exist' },
    };

    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/career/apply/unknown-nonexistent-role']}>
          <Routes>
            <Route path="/career/apply/:roleSlug" element={<CareerApplyPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/Career Role Not Found/i)).toBeInTheDocument();
  });

  it('enforces 30-day retake cooldown after failing a round and unlocks once 30 days elapse', () => {
    const failedAt = '2026-06-01T10:00:00.000Z';
    const dayMs = 24 * 60 * 60 * 1000;

    // 10 days after failure -> 20 days remaining
    const beforeCooldown = getRoundRetakeStatus(failedAt, new Date(failedAt).getTime() + 10 * dayMs);
    expect(beforeCooldown.canRetake).toBe(false);
    expect(beforeCooldown.daysRemaining).toBe(CAREER_RETAKE_COOLDOWN_DAYS - 10);

    // Exactly 30 days after failure -> unlocked
    const afterCooldown = getRoundRetakeStatus(
      failedAt,
      new Date(failedAt).getTime() + CAREER_RETAKE_COOLDOWN_DAYS * dayMs,
    );
    expect(afterCooldown.canRetake).toBe(true);
    expect(afterCooldown.daysRemaining).toBe(0);
  });

  it('displays confirmed Zoom link and in-office address with HR remarks in CareerHRScheduleCard', () => {
    const { rerender } = render(
      <CareerHRScheduleCard
        hrInterview={{
          id: 'hr-1',
          application_id: 'app-1',
          user_id: 'user-1',
          interview_mode: 'zoom',
          preferred_slot_1: null,
          preferred_slot_2: null,
          candidate_notes: null,
          scheduled_at: '2026-12-10T04:30:00.000Z',
          meeting_url: 'https://zoom.us/j/123456789',
          office_address: 'AADHYRA INNOVATIONS PVT. LTD., Bengaluru',
          hr_notes: 'Join 5 mins early with resume.',
          status: 'scheduled',
          created_at: '2026-12-04T00:00:00.000Z',
          updated_at: '2026-12-04T00:00:00.000Z',
        }}
      />,
    );

    expect(screen.getByText(/Zoom Video Meeting/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirmed Slot:/i)).toBeInTheDocument();
    const zoomLink = screen.getByRole('link', { name: /zoom\.us\/j\/123456789/i });
    expect(zoomLink).toHaveAttribute('href', 'https://zoom.us/j/123456789');
    expect(screen.getByText(/Join 5 mins early with resume\./i)).toBeInTheDocument();

    rerender(
      <CareerHRScheduleCard
        hrInterview={{
          id: 'hr-2',
          application_id: 'app-2',
          user_id: 'user-1',
          interview_mode: 'in_office',
          preferred_slot_1: null,
          preferred_slot_2: null,
          candidate_notes: null,
          scheduled_at: '2026-12-11T05:00:00.000Z',
          meeting_url: null,
          office_address: 'AADHYRA INNOVATIONS PVT. LTD., J. P. Nagar 2nd Phase, Bengaluru',
          hr_notes: 'Ask for HR desk at reception.',
          status: 'scheduled',
          created_at: '2026-12-04T00:00:00.000Z',
          updated_at: '2026-12-04T00:00:00.000Z',
        }}
      />,
    );

    expect(screen.getByText(/Face-to-Face Office Interview/i)).toBeInTheDocument();
    expect(screen.getByText(/J\. P\. Nagar 2nd Phase, Bengaluru/i)).toBeInTheDocument();
    expect(screen.getByText(/Ask for HR desk at reception\./i)).toBeInTheDocument();
  });

  it('formats ISO timestamps in local time for datetime-local inputs without UTC drift', () => {
    const sample = new Date(2026, 11, 10, 9, 30); // Local Dec 10, 2026 09:30
    expect(toDateTimeLocalInput(sample.toISOString())).toBe('2026-12-10T09:30');
    expect(toDateTimeLocalInput(null)).toBe('');
    expect(toDateTimeLocalInput('invalid-date')).toBe('');
  });

  it('tracks 30-day re-apply cooldown for rejected applications from rejected_at', () => {
    const rejectedAt = '2026-12-04T05:50:00.000Z';
    const dayMs = 24 * 60 * 60 * 1000;

    const withinCooldown = getRoundRetakeStatus(rejectedAt, new Date(rejectedAt).getTime() + 5 * dayMs);
    expect(withinCooldown.canRetake).toBe(false);
    expect(withinCooldown.daysRemaining).toBe(25);

    const afterCooldown = getRoundRetakeStatus(rejectedAt, new Date(rejectedAt).getTime() + 31 * dayMs);
    expect(afterCooldown.canRetake).toBe(true);
    expect(afterCooldown.daysRemaining).toBe(0);
  });
});
