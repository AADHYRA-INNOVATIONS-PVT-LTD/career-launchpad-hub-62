import { Badge } from '@/components/ui/badge';
import { CareerHRInterview } from '@/types/career';
import { Building2, Clock, ExternalLink, MapPin, MessageSquare, Video } from 'lucide-react';

interface CareerHRScheduleCardProps {
  hrInterview: CareerHRInterview;
  compact?: boolean;
}

function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

const CareerHRScheduleCard = ({ hrInterview, compact = false }: CareerHRScheduleCardProps) => {
  const isZoom = hrInterview.interview_mode === 'zoom';
  const hasSafeZoomUrl = isSafeHttpUrl(hrInterview.meeting_url);

  const badgeVariant =
    hrInterview.status === 'cancelled'
      ? 'destructive'
      : hrInterview.status === 'scheduled' || hrInterview.status === 'completed'
        ? 'default'
        : 'secondary';

  return (
    <div
      className={`rounded-xl border bg-primary/5 ${
        compact ? 'p-3 space-y-1.5 text-xs' : 'p-4 space-y-2 text-sm'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="font-semibold flex items-center gap-1.5 text-foreground">
          {isZoom ? (
            <Video className="h-4 w-4 text-primary flex-shrink-0" />
          ) : (
            <Building2 className="h-4 w-4 text-primary flex-shrink-0" />
          )}
          {isZoom ? 'Zoom Video Meeting' : 'Face-to-Face Office Interview'}
        </span>
        <Badge variant={badgeVariant} className="capitalize">
          {hrInterview.status.replace(/_/g, ' ')}
        </Badge>
      </div>

      {hrInterview.scheduled_at ? (
        <p className="text-foreground font-medium flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-primary flex-shrink-0" />
          <span>Confirmed Slot: {formatDateTime(hrInterview.scheduled_at)}</span>
        </p>
      ) : (
        (hrInterview.preferred_slot_1 || hrInterview.preferred_slot_2) && (
          <p className="text-muted-foreground flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 flex-shrink-0" />
            <span>
              Requested Slot:{' '}
              {hrInterview.preferred_slot_1
                ? formatDateTime(hrInterview.preferred_slot_1)
                : formatDateTime(hrInterview.preferred_slot_2!)}
              {hrInterview.status === 'requested' ? ' (Awaiting HR confirmation)' : ''}
            </span>
          </p>
        )
      )}

      {isZoom && hasSafeZoomUrl && (
        <p className="text-muted-foreground flex items-center gap-1.5 flex-wrap">
          <span className="font-medium text-foreground">Zoom Link:</span>
          <a
            href={hrInterview.meeting_url!}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline inline-flex items-center gap-1 break-all"
          >
            {hrInterview.meeting_url}
            <ExternalLink className="h-3 w-3 flex-shrink-0" />
          </a>
        </p>
      )}

      {!isZoom && hrInterview.office_address && (
        <p className="text-muted-foreground flex items-start gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-primary flex-shrink-0 mt-0.5" />
          <span>
            <strong className="text-foreground">Office Address:</strong> {hrInterview.office_address}
          </span>
        </p>
      )}

      {hrInterview.hr_notes && (
        <p className="text-muted-foreground flex items-start gap-1.5">
          <MessageSquare className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
          <span>
            <strong className="text-foreground">HR Notes:</strong> {hrInterview.hr_notes}
          </span>
        </p>
      )}
    </div>
  );
};

export default CareerHRScheduleCard;
