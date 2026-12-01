import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import DashboardProfile from '../DashboardProfile';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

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
  },
}));

describe('DashboardProfile', () => {
  const mockRefreshProfile = vi.fn();
  const mockUser = {
    id: 'student-uuid-123',
    email: 'student@example.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders personal and academic profile sections', () => {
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
        user_id: 'student-uuid-123',
        full_name: 'Rahul Verma',
        mobile: '+919876543210',
        qualification: 'B.Tech CSE',
        avatar_url: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      studentProfile: {
        user_id: 'student-uuid-123',
        student_code: 'STU-2026-0001',
        college: 'National Institute of Technology',
        degree: 'B.Tech',
        branch: 'Computer Science',
        academic_year: 3,
        graduation_year: 2026,
        skills: ['React', 'TypeScript', 'PostgreSQL'],
        resume_path: null,
        education_completed: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      authError: false,
      retryAuth: vi.fn(),
      signUp: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
      signOutEverywhere: vi.fn(),
      refreshProfile: mockRefreshProfile,
      resetPassword: vi.fn(),
      updatePassword: vi.fn(),
      resendVerification: vi.fn(),
    });

    render(
      <MemoryRouter>
        <DashboardProfile />
      </MemoryRouter>
    );

    // Header & Badges
    expect(screen.getByText('Profile Settings')).toBeDefined();
    expect(screen.getByText('ID: STU-2026-0001')).toBeDefined();
    expect(screen.getByText(/Education Verified/i)).toBeDefined();

    // Personal details inputs
    expect(screen.getByDisplayValue('Rahul Verma')).toBeDefined();
    expect(screen.getByDisplayValue('+919876543210')).toBeDefined();

    // Academic details inputs
    expect(screen.getByDisplayValue('National Institute of Technology')).toBeDefined();
    expect(screen.getByDisplayValue('B.Tech')).toBeDefined();
    expect(screen.getByDisplayValue('Computer Science')).toBeDefined();
    expect(screen.getByDisplayValue('2026')).toBeDefined();
    expect(screen.getByDisplayValue('React, TypeScript, PostgreSQL')).toBeDefined();
  });

  it('shows onboarding warning banner when ?onboarding=1 is present or profile is incomplete', () => {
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
        user_id: 'student-uuid-123',
        full_name: 'Rahul Verma',
        mobile: null,
        qualification: null,
        avatar_url: null,
        created_at: '',
        updated_at: '',
      },
      studentProfile: {
        user_id: 'student-uuid-123',
        student_code: 'STU-2026-0002',
        college: null,
        degree: null,
        branch: null,
        academic_year: null,
        graduation_year: null,
        skills: [],
        resume_path: null,
        education_completed: false,
        created_at: '',
        updated_at: '',
      },
      authError: false,
      retryAuth: vi.fn(),
      signUp: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
      signOutEverywhere: vi.fn(),
      refreshProfile: mockRefreshProfile,
      resetPassword: vi.fn(),
      updatePassword: vi.fn(),
      resendVerification: vi.fn(),
    });

    render(
      <MemoryRouter initialEntries={['/dashboard/profile?onboarding=1']}>
        <DashboardProfile />
      </MemoryRouter>
    );

    expect(screen.getByText(/Complete Your Onboarding Profile/i)).toBeDefined();
    expect(screen.getByText(/Incomplete Academic Profile/i)).toBeDefined();
  });

  it('updates student_profiles on academic form submission', async () => {
    const mockUpdate = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        select: vi.fn().mockResolvedValue({ data: [{ user_id: 'student-uuid-123' }], error: null }),
      }),
    });

    vi.mocked(supabase.from).mockReturnValue({
      update: mockUpdate,
    } as any);

    vi.mocked(useAuth).mockReturnValue({
      user: mockUser as any,
      session: null,
      loading: false,
      isStudent: true,
      isAdmin: false,
      isEmployer: false,
      roles: ['student'],
      userRole: 'student',
      profile: null,
      studentProfile: {
        user_id: 'student-uuid-123',
        student_code: 'STU-2026-0001',
        college: '',
        degree: '',
        branch: '',
        academic_year: 2,
        graduation_year: 2026,
        skills: [],
        resume_path: null,
        education_completed: false,
        created_at: '',
        updated_at: '',
      },
      authError: false,
      retryAuth: vi.fn(),
      signUp: vi.fn(),
      signIn: vi.fn(),
      signOut: vi.fn(),
      signOutEverywhere: vi.fn(),
      refreshProfile: mockRefreshProfile,
      resetPassword: vi.fn(),
      updatePassword: vi.fn(),
      resendVerification: vi.fn(),
    });

    render(
      <MemoryRouter>
        <DashboardProfile />
      </MemoryRouter>
    );

    const collegeInput = screen.getByLabelText(/College \/ University Name \*/i);
    const degreeInput = screen.getByLabelText(/Degree \/ Program \*/i);

    fireEvent.change(collegeInput, { target: { value: 'IIT Delhi' } });
    fireEvent.change(degreeInput, { target: { value: 'B.Tech' } });

    const submitBtn = screen.getByRole('button', { name: /Save Academic Details/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(supabase.from).toHaveBeenCalledWith('student_profiles');
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          college: 'IIT Delhi',
          degree: 'B.Tech',
          academic_year: 2,
        })
      );
      expect(mockRefreshProfile).toHaveBeenCalled();
    });
  });
});
