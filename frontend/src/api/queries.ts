// TanStack Query hooks for every record. A save refreshes every query it can change (spec 3.4).
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api } from './client';
import type {
  Activity,
  ActivityKind,
  Contact,
  ContactDetail,
  ContactStatus,
  Dashboard,
  Deal,
  DealDetail,
  Me,
  Organization,
  OrganizationDetail,
  SearchResults,
  StageInfo,
  StageKey,
} from './types';

export const keys = {
  me: ['me'] as const,
  stages: ['stages'] as const,
  dashboard: ['dashboard'] as const,
  organizations: ['organizations'] as const,
  organization: (id: number) => ['organizations', id] as const,
  contacts: ['contacts'] as const,
  contact: (id: number) => ['contacts', id] as const,
  deals: ['deals'] as const,
  deal: (id: number) => ['deals', id] as const,
  search: ['search'] as const,
};

// Form values, as the forms hold them. Blank strings become null on the server.
export interface OrganizationInput {
  name: string;
  website?: string;
  industry?: string;
  notes?: string;
}

export interface ContactInput {
  name: string;
  email?: string;
  phone?: string;
  job_title?: string;
  organization_id?: number | null;
  status?: ContactStatus;
}

export interface DealInput {
  name: string;
  organization_id: number | null;
  main_contact_id: number | null;
  stage?: StageKey;
  value: number | null;
  probability?: number | null;
  close_date?: string | null;
}

export interface ActivityInput {
  kind: ActivityKind;
  contact_id?: number | null;
  deal_id?: number | null;
  description: string;
  occurred_at?: string | null;
  follow_up_date?: string | null;
  done?: boolean;
}

// The signed-in person and the team's today and now (spec 3.3). It is asked for again every minute, so a page left open
// keeps the right day, and the sign-in gate waits for it before any page shows.
export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => api.get<Me>('/me'),
    refetchInterval: 60_000,
  });
}

// The team's today and now, in the team's zone (spec 2.6). Pages take their dates from here, not from the browser's clock.
export function useTeamTime(): { today: string; now: string } {
  const { data } = useMe();
  if (!data) throw new Error('The sign-in gate loads the team time before any page renders.');
  return { today: data.today, now: data.now };
}

export function useStages() {
  return useQuery({ queryKey: keys.stages, queryFn: () => api.get<StageInfo[]>('/stages'), staleTime: Infinity });
}

export function useDashboard() {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api.get<Dashboard>('/dashboard') });
}

export function useOrganizations() {
  return useQuery({ queryKey: keys.organizations, queryFn: () => api.get<Organization[]>('/organizations') });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: keys.organization(id),
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });
}

export function useContacts() {
  return useQuery({ queryKey: keys.contacts, queryFn: () => api.get<Contact[]>('/contacts') });
}

export function useContact(id: number) {
  return useQuery({ queryKey: keys.contact(id), queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });
}

export function useDeals() {
  return useQuery({ queryKey: keys.deals, queryFn: () => api.get<Deal[]>('/deals') });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: keys.deal(id), queryFn: () => api.get<DealDetail>(`/deals/${id}`) });
}

// The top bar's search (spec 2.10). The text is already trimmed, and nothing is asked for until there is some.
export function useSearch(text: string) {
  return useQuery({
    queryKey: [...keys.search, text],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(text)}`),
    enabled: text !== '',
  });
}

// Every save can change the figures on other pages, so refresh them all. Cheap for a single-user app.
// A save also changes the names that search finds, so the search results are refreshed too.
export function refreshAll(queryClient: QueryClient): Promise<void> {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: keys.organizations }),
    queryClient.invalidateQueries({ queryKey: keys.contacts }),
    queryClient.invalidateQueries({ queryKey: keys.deals }),
    queryClient.invalidateQueries({ queryKey: keys.dashboard }),
    queryClient.invalidateQueries({ queryKey: keys.search }),
  ]).then(() => undefined);
}

function useSave<TVariables, TResult>(run: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSettled: () => refreshAll(queryClient),
  });
}

export function useCreateOrganization() {
  return useSave((input: OrganizationInput) => api.post<Organization>('/organizations', input));
}

export function useUpdateOrganization(id: number) {
  return useSave((input: Partial<OrganizationInput>) => api.patch<Organization>(`/organizations/${id}`, input));
}

export function useDeleteOrganization() {
  return useSave((id: number) => api.delete(`/organizations/${id}`));
}

export function useCreateContact() {
  return useSave((input: ContactInput) => api.post<Contact>('/contacts', input));
}

export function useUpdateContact(id: number) {
  return useSave((input: Partial<ContactInput>) => api.patch<Contact>(`/contacts/${id}`, input));
}

export function useDeleteContact() {
  return useSave((id: number) => api.delete(`/contacts/${id}`));
}

export function useCreateDeal() {
  return useSave((input: DealInput) => api.post<DealDetail>('/deals', input));
}

export function useUpdateDeal(id: number) {
  return useSave((input: Partial<DealInput>) => api.patch<DealDetail>(`/deals/${id}`, input));
}

// A drag on the pipeline: the stage and the position in it (0 is the top; null is the bottom). The server applies R1 to R6.
export function useMoveDeal() {
  return useSave((input: { id: number; stage: StageKey; position: number }) =>
    api.post<DealDetail>(`/deals/${input.id}/move`, { stage: input.stage, position: input.position }),
  );
}

export function useDeleteDeal() {
  return useSave((id: number) => api.delete(`/deals/${id}`));
}

export function useCreateActivity() {
  return useSave((input: ActivityInput) => api.post<Activity>('/activities', input));
}

export function useUpdateActivity(id: number) {
  return useSave((input: Partial<ActivityInput>) => api.patch<Activity>(`/activities/${id}`, input));
}

export function useDeleteActivity() {
  return useSave((id: number) => api.delete(`/activities/${id}`));
}
