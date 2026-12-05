import { useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ApiRequestError, changePassword, loginWithEmail, requestPasswordReset, resetPassword, sendEmailVerification } from '../api';
import { Button, Card, Field, flow, Notice, Page, Txt } from '../components';
import { useDemo } from '../state';
import { colors } from '../theme';

const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const validResetCode = (value: string) => /^[A-Za-z0-9_-]{43}$/.test(value.trim());

function useSubmit() {
  const { t } = useDemo();
  const pending = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submit = async (action: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setLoading(true);
    setError('');
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        switch (err.code) {
          case 'INVALID_CREDENTIALS':
            setError(t('The email or password is incorrect, or this account cannot sign in.', 'Sayop ang email o password, o dili maka-log in kining account.'));
            break;
          case 'VALIDATION_ERROR':
            setError(t('Check the format of the values you entered.', 'Susiha ang porma sa imong gisulod.'));
            break;
          case 'EMAIL_DELIVERY_UNAVAILABLE':
            setError(t('Email delivery is unavailable. You can still sign in with a phone code.', 'Dili magamit ang email karon. Pwede gihapon mag-log in gamit ang phone code.'));
            break;
          case 'INVALID_RESET_CODE':
            setError(t('This reset code is incorrect or expired. Request a new code.', 'Sayop o expired ang reset code. Pangayo og bag-ong code.'));
            break;
          default:
            setError(err.message);
        }
      } else {
        setError(t('Could not finish this action. Try again.', 'Wala mahuman kini. Sulayi pag-usab.'));
      }
    } finally {
      pending.current = false;
      setLoading(false);
    }
  };
  return { submit, error, setError, loading };
}

function EmailField({ value, onChangeText, editable = true }: { value: string; onChangeText: (value: string) => void; editable?: boolean }) {
  const { t } = useDemo();
  return <Field label={t('Email address', 'Email address')} value={value} onChangeText={onChangeText}
    keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={150} editable={editable} />;
}

function NewPasswordFields({ password, setPassword, confirm, setConfirm, loading }: {
  password: string; setPassword: (value: string) => void; confirm: string; setConfirm: (value: string) => void; loading: boolean;
}) {
  const { t } = useDemo();
  return (
    <>
      <Field label={t('New password', 'Bag-ong password')} value={password} onChangeText={setPassword}
        secure autoCapitalize="none" autoComplete="new-password" maxLength={72} editable={!loading} />
      <Txt variant="small">{t('Use at least 15 characters. A few words can be easier to remember.', 'Gamita ang labing menos 15 ka karakter. Mas sayon hinumdoman ang pipila ka pulong.')}</Txt>
      <Field label={t('Confirm new password', 'Kumpirmaha ang bag-ong password')} value={confirm} onChangeText={setConfirm}
        secure autoCapitalize="none" autoComplete="new-password" maxLength={72} editable={!loading} />
    </>
  );
}

function useNewPassword() {
  const { t } = useDemo();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const validation = () => {
    if (password.length < 15) return t('Use at least 15 characters for your new password.', 'Gamita ang labing menos 15 ka karakter para sa bag-ong password.');
    if (password !== confirm) return t('The passwords do not match.', 'Dili parehas ang duha ka password.');
    return '';
  };
  return { password, setPassword, confirm, setConfirm, validation };
}

export function EmailLogin() {
  const { t, startSession } = useDemo();
  const { changed } = useLocalSearchParams<{ changed?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { submit, error, setError, loading } = useSubmit();
  return (
    <Page title={t('Log in', 'Log in')}>
      <Txt variant="title">{t('Log in with email', 'Log in gamit ang email')}</Txt>
      <Txt style={{ color: colors.muted }}>{t('Use the email and password you set up in GarantiyAid.', 'Gamita ang email ug password nga imong gi-set up sa GarantiyAid.')}</Txt>
      {changed === '1' && <Notice tone="success">{t('Password saved. Sign in with your new password.', 'Natipig ang password. Log in gamit ang bag-ong password.')}</Notice>}
      <Card>
        <EmailField value={email} onChangeText={setEmail} editable={!loading} />
        <Field label={t('Password', 'Password')} value={password} onChangeText={setPassword}
          secure autoCapitalize="none" autoComplete="current-password" maxLength={72} editable={!loading} />
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button loading={loading} onPress={() => {
          if (!validEmail(email) || !password) return setError(t('Enter your email address and password.', 'Isulod ang imong email address ug password.'));
          void submit(async () => {
            const result = await loginWithEmail(email.trim(), password);
            await startSession(result.accessToken, result.beneficiary);
            router.replace('/(tabs)/home');
          });
        }}>{t('Log in', 'Log in')}</Button>
      </Card>
      <Button variant="outline" disabled={loading} onPress={() => flow('email-reset')}>{t('Forgot password?', 'Nakalimot sa password?')}</Button>
      <Button variant="outline" disabled={loading} onPress={() => router.replace('/flow/login')}>{t('Use a phone code', 'Gamita ang phone code')}</Button>
    </Page>
  );
}

export function EmailSetup() {
  const { t, accessToken, enableEmailSignIn } = useDemo();
  const { signup } = useLocalSearchParams<{ signup?: string }>();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const fields = useNewPassword();
  const { submit, error, setError, loading } = useSubmit();
  const finish = () => router.replace(signup === '1' ? '/flow/consent' : '/(tabs)/profile');
  const send = () => {
    if (!validEmail(email)) return setError(t('Enter a valid email address.', 'Isulod ang hustong email address.'));
    void submit(async () => {
      await sendEmailVerification(accessToken, email.trim());
      setCode('');
      setSent(true);
    });
  };
  return (
    <Page title={t('Email sign-in', 'Email sign-in')}>
      <Txt variant="title">{t('Add email sign-in', 'Idugang ang email sign-in')}</Txt>
      <Txt style={{ color: colors.muted }}>{t('Verify your email and choose a password. You can still use a phone code.', 'I-verify ang email ug pagpili og password. Pwede gihapon mogamit og phone code.')}</Txt>
      {sent && <Notice>{t('Check your email for a six-digit code. It expires in five minutes.', 'Tan-awa ang email para sa unom ka numero. Ma-expire kini human sa lima ka minuto.')}</Notice>}
      <Card>
        <EmailField value={email} onChangeText={setEmail} editable={!sent && !loading} />
        {sent && <>
          <Field label={t('Email verification code', 'Email verification code')} value={code}
            onChangeText={value => setCode(value.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} editable={!loading} />
          <NewPasswordFields {...fields} loading={loading} />
        </>}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button loading={loading} onPress={sent ? () => {
          const validation = fields.validation() || (code.length !== 6 ? t('Enter the six-digit email code.', 'Isulod ang unom ka numero gikan sa email.') : '');
          if (validation) return setError(validation);
          void submit(async () => {
            if (await enableEmailSignIn(email.trim(), code, fields.password)) finish();
          });
        } : send}>{sent ? t('Verify and save', 'I-verify ug tipigi') : t('Send email code', 'Ipadala ang email code')}</Button>
      </Card>
      {sent && <>
        <Button variant="outline" disabled={loading} onPress={send}>{t('Resend email code', 'Ipadala pag-usab ang email code')}</Button>
        <Button variant="outline" disabled={loading} onPress={() => { setSent(false); setCode(''); setError(''); }}>{t('Use a different email', 'Gamita ang laing email')}</Button>
      </>}
      {signup === '1' && <Button variant="outline" disabled={loading} onPress={finish}>{t('Continue with phone only', 'Padayon gamit ang cellphone lang')}</Button>}
    </Page>
  );
}

export function EmailReset() {
  const { t } = useDemo();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [ready, setReady] = useState(false);
  const [requested, setRequested] = useState(false);
  const fields = useNewPassword();
  const { submit, error, setError, loading } = useSubmit();
  const send = () => {
    if (!validEmail(email)) return setError(t('Enter a valid email address.', 'Isulod ang hustong email address.'));
    void submit(async () => { await requestPasswordReset(email.trim()); setRequested(true); setReady(true); });
  };
  return (
    <Page title={t('Reset password', 'I-reset ang password')}>
      <Txt variant="title">{ready ? t('Choose a new password', 'Pagpili og bag-ong password') : t('Forgot your password?', 'Nakalimot sa imong password?')}</Txt>
      <Txt style={{ color: colors.muted }}>{requested
        ? t('If this address is set up for email sign-in, a reset code will arrive by email. Copy it here within 15 minutes.', 'Kon gigamit kini nga email sa pag-log in, makadawat ka og reset code. Kopyaha kini dinhi sulod sa 15 minutos.')
        : t('Use the email address you set up for GarantiyAid sign-in.', 'Gamita ang email address nga imong gi-set up sa GarantiyAid.')}</Txt>
      <Card>
        <EmailField value={email} onChangeText={setEmail} editable={!loading} />
        {ready && <>
          <Field label={t('Reset code', 'Reset code')} value={code} onChangeText={setCode} autoCapitalize="none" maxLength={80} editable={!loading} />
          <NewPasswordFields {...fields} loading={loading} />
        </>}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button loading={loading} onPress={ready ? () => {
          if (!validEmail(email) || !validResetCode(code)) return setError(t('Enter your email and paste the full reset code.', 'Isulod ang email ug ang tibuok reset code.'));
          const validation = fields.validation();
          if (validation) return setError(validation);
          void submit(async () => {
            await resetPassword(email.trim(), code.trim(), fields.password);
            router.replace('/flow/email-login?changed=1');
          });
        } : send}>{ready ? t('Reset password', 'I-reset ang password') : t('Email a reset code', 'Ipadala ang reset code sa email')}</Button>
      </Card>
      <Button variant="outline" disabled={loading} onPress={ready ? send : () => { setReady(true); setError(''); }}>
        {ready ? t('Send a new reset code', 'Ipadala ang bag-ong reset code') : t('I already have a reset code', 'Aduna na koy reset code')}
      </Button>
    </Page>
  );
}

export function ChangePassword() {
  const { t, accessToken, reset } = useDemo();
  const [current, setCurrent] = useState('');
  const fields = useNewPassword();
  const { submit, error, setError, loading } = useSubmit();
  return (
    <>
      <Txt variant="title">{t('Change your password', 'Usba ang imong password')}</Txt>
      <Txt style={{ color: colors.muted }}>{t('Changing your password signs you out on all devices. You can sign back in with your new password.', 'Ma-log out ka sa tanang device kon usbon ang password. Maka-log in ka gamit ang bag-ong password.')}</Txt>
      <Card>
        <Field label={t('Current password', 'Kasamtangang password')} value={current} onChangeText={setCurrent}
          secure autoCapitalize="none" autoComplete="current-password" maxLength={72} editable={!loading} />
        <NewPasswordFields {...fields} loading={loading} />
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button loading={loading} onPress={() => {
          const validation = fields.validation() || (!current ? t('Enter your current password.', 'Isulod ang kasamtangang password.') : '');
          if (validation) return setError(validation);
          void submit(async () => {
            try {
              await changePassword(accessToken, current, fields.password);
            } catch (err) {
              if (err instanceof ApiRequestError && err.status === 401) await reset();
              throw err;
            }
            await reset();
            router.replace('/flow/email-login?changed=1');
          });
        }}>{t('Save new password', 'Tipigi ang bag-ong password')}</Button>
      </Card>
    </>
  );
}
