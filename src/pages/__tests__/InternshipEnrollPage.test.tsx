import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import InternshipEnrollPage from '../InternshipEnrollPage';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({
    toast: vi.fn(),
  }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

describe('InternshipEnrollPage', () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  const mockUser = { id: 'student-789', email: 'applicant@example.com' };

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'internship_programs') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: 'prog-1',
                    slug: 'java-fullstack',
                    title: 'Java Full Stack Developer',
                    vertical: 'IT',
                    mode: 'online',
                    description: 'Java enterprise course',
                    sort_order: 1,
                  },
                ],
                error: null,
              }),
            }),
          }),
        } as any;
      }
      if (table === 'internship_durations') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({
                  data: [
                    { months: 3, price_inr: 14999 },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      } as any;
    });
  });

  it('renders track selection and proceeds when user clicks Continue', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: mockUser as any,
      session: null,
      loading: false,
      isStudent: true,
      isAdmin: false,
      isEmployer: false,
      roles: ['student'],
      userRole: 'student',
      profile: {
        id: 'p1',
        user_id: 'student-789',
        full_name: 'Ananya Sharma',
        mobile: null,
        qualification: null,
        avatar_url: null,
        created_at: '',
        updated_at: '',
      },
      studentProfile: {
        user_id: 'student-789',
        student_code: 'STU-2026-0005',
        college: 'BITS Pilani',
        degree: 'B.E. Computer Science',
        branch: 'CSE',
        academic_year: 4,
        graduation_year: 2026,
        skills: ['Java', 'Spring Boot'],
        resume_path: null,
        education_completed: true,
        created_at: '',
        updated_at: '',
      },
      authError: false,
      retryAuth: vi.fn(),
      signUp: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
      signOutEverywhere: vi.fn(),
      refreshProfile: vi.fn(),
      resetPassword: vi.fn(),
      updatePassword: vi.fn(),
      resendVerification: vi.fn(),
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/internships/enroll']}>
          <InternshipEnrollPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Java Full Stack Developer').length).toBeGreaterThanOrEqual(1);
    });

    const continueBtn = screen.getByRole('button', { name: /Continue to Academic Details/i });
    fireEvent.click(continueBtn);

    await waitFor(() => {
      expect(screen.getByText('Academic Verification & Preferences')).toBeDefined();
      expect(screen.getByText(/Academic Profile Verified/i)).toBeDefined();
      expect(screen.getByText('BITS Pilani')).toBeDefined();
    });
  });

  it('submits application using submit_internship_application RPC on step 3', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: mockUser as any,
      session: null,
      loading: false,
      isStudent: true,
      isAdmin: false,
      isEmployer: false,
      roles: ['student'],
      userRole: 'student',
      profile: {
        id: 'p1',
        user_id: 'student-789',
        full_name: 'Ananya Sharma',
        mobile: null,
        qualification: null,
        avatar_url: null,
        created_at: '',
        updated_at: '',
      },
      studentProfile: {
        user_id: 'student-789',
        student_code: 'STU-2026-0005',
        college: 'BITS Pilani',
        degree: 'B.E. Computer Science',
        branch: 'CSE',
        academic_year: 4,
        graduation_year: 2026,
        skills: ['Java', 'Spring Boot'],
        resume_path: null,
        education_completed: true,
        created_at: '',
        updated_at: '',
      },
      authError: false,
      retryAuth: vi.fn(),
      signUp: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
      signOutEverywhere: vi.fn(),
      refreshProfile: vi.fn(),
      resetPassword: vi.fn(),
      updatePassword: vi.fn(),
      resendVerification: vi.fn(),
    });

    vi.mocked(supabase.rpc).mockResolvedValue({
      data: {
        id: 'app-new-1',
        application_code: 'APP-2026-000042',
        duration_months: 3,
        price_inr_snapshot: 14999,
        status: 'submitted',
      },
      error: null,
    } as any);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/internships/enroll']}>
          <InternshipEnrollPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Step 1 -> Step 2
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Continue to Academic Details/i })).toBeDefined();
    });
    fireEvent.click(screen.getByRole('button', { name: /Continue to Academic Details/i }));

    // Step 2 -> Step 3
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Review Application/i })).toBeDefined();
    });
    fireEvent.click(screen.getByRole('button', { name: /Review Application/i }));

    // Step 3: Click Submit Application
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Submit Application/i })).toBeDefined();
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Application/i }));

    await waitFor(() => {
      expect(supabase.rpc).toHaveBeenCalledWith('submit_internship_application', {
        p_program_slug: 'java-fullstack',
        p_months: 3,
        p_start_preference: expect.any(String),
        p_statement: null,
      });
      expect(screen.getByText('Application Submitted! 🎉')).toBeDefined();
      expect(screen.getByText('APP-2026-000042')).toBeDefined();
    });
  });
});
