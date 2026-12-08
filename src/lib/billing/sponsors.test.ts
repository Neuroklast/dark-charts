import { describe, expect, it } from 'vitest';
import { sponsorInput, isSponsorActive } from './sponsors';
const campaign = { name:'Festival', category:'festival', url:'https://festival.example', description:'Festival partner',
  starts_at:'2026-12-01T00:00:00Z', ends_at:'2026-12-31T00:00:00Z', enabled:true };
describe('independent sponsor campaigns', () => {
  it('accepts HTTPS sponsors and rejects artist award categories and unsafe links', () => {
    expect(sponsorInput.safeParse(campaign).success).toBe(true);
    expect(sponsorInput.safeParse({...campaign, category:'band'}).success).toBe(false);
    expect(sponsorInput.safeParse({...campaign, url:'javascript:alert(1)'}).success).toBe(false);
  });
  it('only publishes approved campaigns within their dates', () => {
    expect(isSponsorActive(campaign, Date.parse('2026-12-15'))).toBe(true);
    expect(isSponsorActive({...campaign, enabled:false}, Date.parse('2026-12-15'))).toBe(false);
    expect(isSponsorActive(campaign, Date.parse('2027-01-01'))).toBe(false);
  });
});
