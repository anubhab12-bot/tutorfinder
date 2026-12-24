import { maskContactInfo } from './contact-masker.util';

describe('maskContactInfo', () => {
  it('masks Indian mobile numbers, emails, and WhatsApp links', () => {
    const input =
      'Call me at +91 98765 43210 or email parent@gmail.com or wa.me/919876543210';
    const res = maskContactInfo(input, false);

    expect(res.wasMasked).toBe(true);
    expect(res.text).not.toContain('98765');
    expect(res.text).not.toContain('parent@gmail.com');
    expect(res.text).not.toContain('wa.me');
    expect(res.text).toContain('[protected — use TutorFinder platform]');
  });

  it('masks personal addresses, flat numbers, and 6-digit pincodes', () => {
    const input =
      'My address: Flat No 4B, Sector 5, Salt Lake, 700091';
    const res = maskContactInfo(input, true);

    expect(res.wasMasked).toBe(true);
    expect(res.text).not.toContain('Flat No 4B');
    expect(res.text).not.toContain('Sector 5');
    expect(res.text).not.toContain('700091');
  });

  it('keeps contact details and addresses masked even after admission is confirmed', () => {
    const input = 'Confirmed! Reach me at 9876543210 or parent@gmail.com';
    const res = maskContactInfo(input, true);

    expect(res.wasMasked).toBe(true);
    expect(res.text).not.toContain('9876543210');
    expect(res.text).not.toContain('parent@gmail.com');
  });

  it('preserves tuition fees, class numbers, and timings', () => {
    const input = 'Looking for Class 12 Computer Science around ₹4000/month at 5 PM.';
    const res = maskContactInfo(input, false);

    expect(res.wasMasked).toBe(false);
    expect(res.text).toBe(input);
  });
});
