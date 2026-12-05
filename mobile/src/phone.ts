
export const IS_TEST_PHONE_PREVIEW = process.env.EXPO_PUBLIC_PREVIEW_TEST_PHONE === '1';

export function phoneFieldError(value: string, t: (en: string, bs: string) => string) {
  if (IS_TEST_PHONE_PREVIEW) {
    return /^900000\d{4}$/.test(value) ? '' : t(
      'Enter 900000 followed by four digits, like 9000001234.',
      'Isulod ang 900000 ug upat pa ka numero, sama sa 9000001234.',
    );
  }
  return /^9\d{9}$/.test(value) ? '' : t(
    'Enter a 10-digit number starting with 9.',
    'Isulod ang 10 ka numero nga nagsugod sa 9.',
  );
}
