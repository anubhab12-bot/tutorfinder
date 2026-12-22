import { hashPassword, signJwt, verifyJwt, verifyPassword } from './crypto.util';

describe('crypto.util', () => {
  it('hashes and verifies passwords safely without plaintext', () => {
    const hash = hashPassword('StrongPass!23');
    expect(hash).not.toContain('StrongPass!23');
    expect(verifyPassword('StrongPass!23', hash)).toBe(true);
    expect(verifyPassword('WrongPass', hash)).toBe(false);
  });

  it('signs and verifies access JWTs and rejects wrong secrets', () => {
    const token = signJwt(
      { sub: 'u1', email: 'a@b.com', role: 'PARENT', type: 'access' },
      'secret-key',
      60,
    );
    const decoded = verifyJwt(token, 'secret-key');
    expect(decoded?.sub).toBe('u1');
    expect(decoded?.role).toBe('PARENT');
    expect(verifyJwt(token, 'other-secret')).toBeNull();
  });
});
