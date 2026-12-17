// Shapes of what the backend sends (spec 3.3). Money is whole dollars; dates are "YYYY-MM-DD".

export type StageKey = 'new' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type ContactStatus = 'lead' | 'qualified' | 'customer';
export type ActivityKind = 'note' | 'call' | 'email' | 'stage_change';

export interface StageInfo {
  key: StageKey;
  label: string;
  open: boolean;
  probability: number;
}

export interface LinkRef {
  id: number;
  name: string;
}

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: ContactStatus;
  organization: LinkRef | null;
  deal_count: number;
  activity_count: number;
}

export interface ContactDetail extends Contact {
  deals: Deal[];
  timeline: TimelineEntry[];
}

export interface Deal {
  id: number;
  name: string;
  stage: StageKey;
  value: number;
  probability: number;
  close_date: string;
  position: number;
  organization: LinkRef | null;
  main_contact: LinkRef | null;
  activity_count: number;
}

export interface DealDetail extends Deal {
  timeline: TimelineEntry[];
}

export interface TimelineEntry {
  id: number;
  kind: ActivityKind;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  deal_id: number | null;
  deal_name: string | null;
}

export interface Activity {
  id: number;
  kind: ActivityKind;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  contact_id: number | null;
  deal_id: number | null;
}

export interface RecordEntry {
  id: number;
  kind: ActivityKind;
  description: string;
  record_type: 'contact' | 'deal';
  record_id: number | null;
  record_name: string | null;
}

export interface FollowUp extends RecordEntry {
  follow_up_date: string;
  overdue: boolean;
}

export interface RecentEntry extends RecordEntry {
  occurred_at: string;
}

export interface Dashboard {
  today: string;
  open_pipeline: { count: number; value: number };
  expected_revenue: number;
  stage_strip: { stage: StageKey; label: string; count: number; value: number }[];
  won_last_12_months: { count: number; value: number };
  won_this_month: { value: number };
  follow_ups: { count: number; overdue_count: number; items: FollowUp[] };
  monthly: { month: string; label: string; revenue_won: number; deals_won: number }[];
  funnel: { stage: StageKey; label: string; count: number; value: number; share: number }[];
  recent_activity: RecentEntry[];
}
