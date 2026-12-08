import { z } from 'zod';
export const sponsorInput = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum(['festival','venue','equipment','studio','publication','other']),
  url: z.string().url().max(500).refine(value => {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  }, 'HTTPS URL required'),
  description: z.string().trim().min(5).max(400),
  starts_at: z.iso.datetime({ offset: true }),
  ends_at: z.iso.datetime({ offset: true }),
  enabled: z.boolean().default(false),
}).refine(value => Date.parse(value.ends_at) > Date.parse(value.starts_at), {message:'End must follow start'});
export function isSponsorActive(sponsor: { enabled: boolean; starts_at: string; ends_at: string }, now: number): boolean {
  return sponsor.enabled && Date.parse(sponsor.starts_at) <= now && now < Date.parse(sponsor.ends_at);
}
