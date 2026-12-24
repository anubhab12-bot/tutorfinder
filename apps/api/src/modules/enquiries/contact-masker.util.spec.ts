import { maskContactInfo } from './contact-masker.util';

describe('maskContactInfo', () => {
  it('masks Indian mobile numbers, emails, and WhatsApp links before admission is confirmed', () => {
    const input =
      'Call me at +91 98765 43210 or email parent@gmail.com or wa.me/919876543210';
    const res = maskContactInfo(input, false);

    expect(res.wasMasked).toBe(true);
    expect(res.text).not.toContain('98765');
    expect(res.text).not.toContain('parent@gmail.com');
    expect(res.text).not.toContain('wa.me');
    expect(res.text).toContain('[hidden until admission confirmed]');
  });

  it('preserves tuition fees, class numbers, and timings', () => {
    const input = 'Looking for Class 10 Maths around ₹4000/month at 5 PM.';
    const res = maskContactInfo(input, false);

    expect(res.wasMasked).toBe(false);
    expect(res.text).toBe(input);
  });

  it('allows contact details once admission is confirmed', () => {
    const input = 'Confirmed! Reach me at 9876543210 or parent@gmail.com';
    const res = maskContactInfo(input, true);

    expect(res.wasMasked).toBe(false);
    expect(res.text).toBe(input);
  });
});
