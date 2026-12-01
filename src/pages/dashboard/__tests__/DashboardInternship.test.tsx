import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import DashboardInternship from '../DashboardInternship';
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
    rpc: vi.fn(),
  },
}));

describe('DashboardInternship', () => {
  const mockUser = { id: 'student-456' };

  beforeEach(() => {
    vi.clearAllMocks();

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
      studentProfile: null,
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
  });

  it('renders empty state when there are no applications', async () => {
    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'internship_applications') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: [], error: null }),
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
        }),
      } as any;
    });

    render(
      <MemoryRouter>
        <DashboardInternship />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/No Internship Applications Yet/i)).toBeDefined();
    });
  });

  it('renders applications list and displays application code, status and duration', async () => {
    const mockApplications = [
      {
        id: 'app-uuid-1',
        application_code: 'APP-2026-000001',
        duration_months: 3,
        price_inr_snapshot: 14999,
        currency: 'INR',
        mode: 'online',
        status: 'submitted',
        start_preference: '2026-07-01',
        statement: 'Excited to learn cloud computing and DevOps.',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        internship_programs: {
          title: 'Cloud Computing & DevOps (AWS)',
          vertical: 'IT',
          slug: 'aws-cloud',
        },
      },
    ];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'internship_applications') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: mockApplications, error: null }),
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
        }),
      } as any;
    });

    render(
      <MemoryRouter>
        <DashboardInternship />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Cloud Computing & DevOps (AWS)')).toBeDefined();
      expect(screen.getByText('APP-2026-000001')).toBeDefined();
      expect(screen.getByText(/Submitted \(Under Review\)/i)).toBeDefined();
      expect(screen.getByText(/3 Months/i)).toBeDefined();
      expect(screen.getByText(/₹14,999 INR/i)).toBeDefined();
      expect(screen.getByRole('button', { name: /Cancel Application/i })).toBeDefined();
    });
  });

  it('cancels application via cancel_internship_application RPC when confirmed', async () => {
    const mockApplications = [
      {
        id: 'app-uuid-1',
        application_code: 'APP-2026-000001',
        duration_months: 3,
        price_inr_snapshot: 14999,
        currency: 'INR',
        mode: 'online',
        status: 'submitted',
        start_preference: '2026-07-01',
        statement: 'Looking forward to the program.',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        internship_programs: {
          title: 'Java Full Stack Developer',
          vertical: 'IT',
          slug: 'java-fullstack',
        },
      },
    ];

    vi.mocked(supabase.from).mockImplementation((table: string) => {
      if (table === 'internship_applications') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: mockApplications, error: null }),
            }),
          }),
        } as any;
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({ data: [], error: null }),
          }),
        }),
      } as any;
    });

    vi.mocked(supabase.rpc).mockResolvedValue({ data: null, error: null } as any);

    render(
      <MemoryRouter>
        <DashboardInternship />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Cancel Application/i })).toBeDefined();
    });

    // Open confirmation dialog
    fireEvent.click(screen.getByRole('button', { name: /Cancel Application/i }));

    // Confirm cancellation
    const confirmButton = screen.getByRole('button', { name: /Confirm Cancellation/i });
    expect(confirmButton).toBeDefined();
    fireEvent.click(confirmButton);

    await waitFor(() => {
      expect(supabase.rpc).toHaveBeenCalledWith('cancel_internship_application', {
        p_application_id: 'app-uuid-1',
      });
    });
  });
});
