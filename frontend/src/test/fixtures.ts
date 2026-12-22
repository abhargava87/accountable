// Sample records for the component tests. They match the shapes the API returns (api/types.ts).
import type {
  Contact,
  Dashboard,
  Deal,
  FollowUp,
  Me,
  Organization,
  RecentEntry,
  StageInfo,
  TimelineEntry,
} from '../api/types';
import type { Session } from '../features/sign-in/session';

// The signed-in person and the team's day. Tests render as this person, on 16 December 2026 at 10:30 in the team's zone.
export const ME: Me = { name: 'Test User', today: '2026-12-16', now: '2026-12-16T10:30' };

// A session that is good for an hour, so the browser sends it without refreshing.
export const SESSION: Session = {
  accessToken: 'test-access-token',
  refreshToken: 'test-refresh-token',
  expiresAt: Date.now() + 60 * 60_000,
};

export const STAGES: StageInfo[] = [
  { key: 'new', label: 'New', open: true, probability: 10 },
  { key: 'qualified', label: 'Qualified', open: true, probability: 25 },
  { key: 'proposal', label: 'Proposal', open: true, probability: 50 },
  { key: 'negotiation', label: 'Negotiation', open: true, probability: 75 },
  { key: 'won', label: 'Won', open: false, probability: 100 },
  { key: 'lost', label: 'Lost', open: false, probability: 0 },
];

export const ACME: Organization = {
  id: 1,
  name: 'Acme Corp',
  website: null,
  industry: null,
  notes: null,
  contact_count: 1,
  deal_count: 1,
  added_by: null,
};

export const MAYA: Contact = {
  id: 1,
  name: 'Maya Chen',
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
  organization: { id: 1, name: 'Acme Corp' },
  deal_count: 1,
  activity_count: 0,
  added_by: null,
};

export const ORDER: Deal = {
  id: 7,
  name: 'Renewal',
  stage: 'proposal',
  value: 12500,
  probability: 50,
  close_date: '2026-12-30',
  position: 0,
  organization: { id: 1, name: 'Acme Corp' },
  main_contact: { id: 1, name: 'Maya Chen' },
  activity_count: 0,
  added_by: null,
};

export function entry(overrides: Partial<TimelineEntry> & { id: number }): TimelineEntry {
  return {
    kind: 'note',
    description: 'Called about the renewal',
    occurred_at: '2026-12-16T10:30:00',
    follow_up_date: null,
    done: false,
    contact_id: 1,
    deal_id: null,
    deal_name: null,
    added_by: null,
    ...overrides,
  };
}

// The figures of mockup C, so the test reads like the screenshot in docs/mockups.
const LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WON_BY_MONTH: [number, number][] = [
  [32000, 1],
  [0, 0],
  [66000, 2],
  [38000, 1],
  [16000, 1],
  [55000, 1],
  [0, 0],
  [82000, 2],
  [25000, 1],
  [36000, 1],
  [46000, 1],
  [28000, 1],
];

export const FOLLOW_UPS: FollowUp[] = [
  {
    id: 11,
    kind: 'call',
    description: 'Send the revised quote',
    record_type: 'deal',
    record_id: 3,
    record_name: 'Ferro line monitoring',
    follow_up_date: '2026-12-14',
    overdue: true,
  },
  {
    id: 12,
    kind: 'call',
    description: 'Call about budget sign-off',
    record_type: 'deal',
    record_id: 4,
    record_name: 'Juniper store analytics',
    follow_up_date: '2026-12-15',
    overdue: true,
  },
  {
    id: 13,
    kind: 'email',
    description: 'Email the contract draft',
    record_type: 'deal',
    record_id: 5,
    record_name: 'Calder records upgrade',
    follow_up_date: '2026-12-17',
    overdue: false,
  },
  {
    id: 14,
    kind: 'note',
    description: 'Follow-up call after the demo',
    record_type: 'deal',
    record_id: 6,
    record_name: 'Bluepeak annual license',
    follow_up_date: '2026-12-18',
    overdue: false,
  },
  {
    id: 15,
    kind: 'note',
    description: 'Check in after the trial',
    record_type: 'contact',
    record_id: 9,
    record_name: 'Juniper loyalty app',
    follow_up_date: '2026-12-21',
    overdue: false,
  },
  {
    id: 16,
    kind: 'call',
    description: 'Send the case study',
    record_type: 'contact',
    record_id: 10,
    record_name: 'Oakline site sensors',
    follow_up_date: '2026-12-22',
    overdue: false,
  },
];

const RECENT: RecentEntry[] = [
  {
    id: 21,
    kind: 'stage_change',
    description: 'Moved from Proposal to Negotiation',
    record_type: 'deal',
    record_id: 7,
    record_name: 'Calder records upgrade',
    occurred_at: '2026-12-16T10:42:00',
  },
  {
    id: 22,
    kind: 'email',
    description: 'Sent pricing for the three-year option.',
    record_type: 'contact',
    record_id: 3,
    record_name: 'Priya Shah',
    occurred_at: '2026-12-15T16:20:00',
  },
];

export const DASHBOARD: Dashboard = {
  today: '2026-12-16',
  open_pipeline: { count: 11, value: 381000 },
  expected_revenue: 175400,
  stage_strip: [
    { stage: 'new', label: 'New', count: 4, value: 51500 },
    { stage: 'qualified', label: 'Qualified', count: 4, value: 91000 },
    { stage: 'proposal', label: 'Proposal', count: 2, value: 125500 },
    { stage: 'negotiation', label: 'Negotiation', count: 1, value: 113000 },
  ],
  won_last_12_months: { count: 12, value: 424000 },
  won_this_month: { value: 28000 },
  follow_ups: { count: 6, overdue_count: 2, items: FOLLOW_UPS },
  monthly: WON_BY_MONTH.map(([revenue_won, deals_won], index) => ({
    month: `2026-${String(index + 1).padStart(2, '0')}`,
    label: LABELS[index],
    revenue_won,
    deals_won,
  })),
  funnel: [
    { stage: 'new', label: 'New', count: 23, value: 805000, share: 100 },
    { stage: 'qualified', label: 'Qualified', count: 20, value: 753500, share: 94 },
    { stage: 'proposal', label: 'Proposal', count: 17, value: 662500, share: 82 },
    { stage: 'negotiation', label: 'Negotiation', count: 14, value: 537000, share: 67 },
    { stage: 'won', label: 'Won', count: 12, value: 424000, share: 53 },
  ],
  recent_activity: RECENT,
};
