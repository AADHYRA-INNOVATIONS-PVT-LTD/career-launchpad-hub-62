import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { CareerApplication, CareerHRInterview } from '@/types/career';

export interface CareerApplicationWithDetails extends CareerApplication {
  hr_interview?: CareerHRInterview | null;
}

export function useCareerApplications() {
  const { user } = useAuth();
  const [applications, setApplications] = useState<CareerApplicationWithDetails[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchApplications = useCallback(async () => {
    if (!user) {
      setApplications([]);
      setLoading(false);
      return;
    }

    try {
      const { data: apps, error } = await (supabase as any)
        .from('career_applications')
        .select('*, career_roles(*)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        setApplications([]);
        return;
      }

      const appIds = (apps || []).map((a: any) => a.id);
      let hrMap: Record<string, CareerHRInterview> = {};

      if (appIds.length > 0) {
        const { data: hrs } = await (supabase as any)
          .from('career_hr_interviews')
          .select('*')
          .in('application_id', appIds);

        (hrs || []).forEach((h: CareerHRInterview) => {
          hrMap[h.application_id] = h;
        });
      }

      setApplications(
        (apps || []).map((a: any) => ({
          ...a,
          hr_interview: hrMap[a.id] || null,
        })),
      );
    } catch (err) {
      console.warn('Error fetching career applications:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  // Simultaneous live updates via Supabase Realtime
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`career-dashboard-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'career_applications', filter: `user_id=eq.${user.id}` },
        () => fetchApplications(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'career_round_attempts', filter: `user_id=eq.${user.id}` },
        () => fetchApplications(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'career_hr_interviews', filter: `user_id=eq.${user.id}` },
        () => fetchApplications(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'career_fee_payments', filter: `user_id=eq.${user.id}` },
        () => fetchApplications(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, fetchApplications]);

  return { applications, loading, refresh: fetchApplications };
}
