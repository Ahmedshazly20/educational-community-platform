import {
  egyptPhoneSchema,
  isValidEgyptPhone,
  loginSchema,
  normalizeDigits,
  optionalEgyptPhoneSchema,
  phoneToDerivedEmail,
  signupSchema,
} from '../../src/api/client';

describe('Validators & Egyptian Phone Utilities', () => {
  it('normalizes Arabic-Indic and Eastern-Indic digits to ASCII', () => {
    expect(normalizeDigits('٠١٠١٢٣٤٥٦٧٨')).toBe('01012345678');
    expect(normalizeDigits('۰۱۲۳۴۵۶۷۸۹')).toBe('0123456789');
    expect(normalizeDigits('010 1234-5678')).toBe('01012345678');
  });

  it('validates 11-digit Egyptian phone numbers starting with 010, 011, 012, 015', () => {
    expect(isValidEgyptPhone('01012345678')).toBe(true);
    expect(isValidEgyptPhone('01112345678')).toBe(true);
    expect(isValidEgyptPhone('01212345678')).toBe(true);
    expect(isValidEgyptPhone('01512345678')).toBe(true);

    expect(isValidEgyptPhone('01312345678')).toBe(false);
    expect(isValidEgyptPhone('0101234567')).toBe(false); // 10 digits
    expect(isValidEgyptPhone('010123456789')).toBe(false); // 12 digits
    expect(isValidEgyptPhone('12345678901')).toBe(false);
  });

  it('generates derived email format', () => {
    expect(phoneToDerivedEmail('01012345678')).toBe('01012345678@students.local');
  });

  it('signupSchema validates valid student input', () => {
    const valid = {
      full_name: 'أحمد محمود علي',
      phone: '01012345678',
      password: 'Password123',
      confirm_password: 'Password123',
      governorate_id: 'gov-cairo',
      administration_id: 'adm-nasr',
      track_id: 'track-sci',
      guardian_phone: '01098765432',
      accept_terms: true,
    };
    const res = signupSchema.safeParse(valid);
    expect(res.success).toBe(true);
  });

  it('signupSchema rejects mismatched passwords', () => {
    const invalid = {
      full_name: 'أحمد محمود علي',
      phone: '01012345678',
      password: 'Password123',
      confirm_password: 'DifferentPassword123',
      governorate_id: 'gov-cairo',
      administration_id: '',
      track_id: 'track-sci',
      guardian_phone: '',
      accept_terms: true,
    };
    const res = signupSchema.safeParse(invalid);
    expect(res.success).toBe(false);
  });
});
