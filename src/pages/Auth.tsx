import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, LogIn, UserPlus } from 'lucide-react';
import { Button, Field, Input, Notice, Select } from '../components/ui';
import { COUNTRIES, DEFAULT_COUNTRY } from '../lib/countries';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';

function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <Link to="/bienvenue" className="btn btn-ghost btn-sm" style={{ marginBottom: 14 }}>
          <ArrowLeft size={14} /> Retour
        </Link>
        <div className="auth-head">
          <div className="brand-mark">S</div>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-sub">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    const identifier = phone.trim();
    if (!/^[A-Za-z]/.test(identifier) && identifier.replace(/\D/g, '').length < 8) {
      setError('Saisissez un numéro de téléphone valide.');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setBusy(true);
    try {
      await login({ phone, password });
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title="Connexion" subtitle="Accédez à votre tableau de bord SMG.">
      <form className="form-grid" onSubmit={onSubmit}>
        <Field label="Numéro de téléphone ou identifiant">
          <Input
            type="text"
            autoComplete="username"
            placeholder="Ex. 70 12 34 56 ou SMG123456"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
          />
        </Field>
        <Field label="Mot de passe">
          <Input
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </Field>
        {error && <div className="form-error">{error}</div>}
        <Button type="submit" variant="cyan" block loading={busy} icon={<LogIn size={16} />}>
          Se connecter
        </Button>
      </form>
      <div className="auth-foot">
        Pas encore de compte ?{' '}
        <Link to="/inscription" style={{ fontWeight: 600 }}>
          Créer un compte
        </Link>
      </div>
    </AuthFrame>
  );
}

export function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    fullName: '',
    country: DEFAULT_COUNTRY,
    phone: '',
    password: '',
    confirmPassword: '',
    referralCode: params.get('ref') || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (form.fullName.trim().length < 3) {
      setError('Indiquez votre nom complet (3 caractères minimum).');
      return;
    }
    if (form.phone.replace(/\D/g, '').length < 8) {
      setError('Numéro de téléphone invalide.');
      return;
    }
    if (form.password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setBusy(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        country: form.country,
        phone: form.phone,
        password: form.password,
        confirmPassword: form.confirmPassword,
        referralCode: form.referralCode.trim().toUpperCase() || undefined,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame title="Créer un compte" subtitle="Rejoignez la plateforme et activez votre première machine.">
      <form className="form-grid" onSubmit={onSubmit}>
        <Field label="Nom complet">
          <Input
            autoComplete="name"
            placeholder="Ex. Awa Ouédraogo"
            value={form.fullName}
            onChange={(event) => update('fullName', event.target.value)}
            required
          />
        </Field>
        <Field label="Pays" hint="Le pays détermine les réseaux mobile money disponibles.">
          <Select value={form.country} onChange={(event) => update('country', event.target.value)} required>
            {COUNTRIES.map((country) => (
              <option key={country.code} value={country.code}>
                {country.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Numéro de téléphone">
          <Input
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="Ex. 70 12 34 56"
            value={form.phone}
            onChange={(event) => update('phone', event.target.value)}
            required
          />
        </Field>
        <Field label="Mot de passe" hint="6 caractères minimum.">
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={form.password}
            onChange={(event) => update('password', event.target.value)}
            required
          />
        </Field>
        <Field label="Confirmation du mot de passe">
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            value={form.confirmPassword}
            onChange={(event) => update('confirmPassword', event.target.value)}
            required
          />
        </Field>
        <Field label="Code de parrainage (facultatif)">
          <Input
            placeholder="Ex. SMG-A1B2"
            value={form.referralCode}
            onChange={(event) => update('referralCode', event.target.value.toUpperCase())}
          />
        </Field>
        {error && <div className="form-error">{error}</div>}
        <Button type="submit" variant="cyan" block loading={busy} icon={<UserPlus size={16} />}>
          Créer mon compte
        </Button>
        <Notice tone="info">
          En créant un compte, vous acceptez que les revenus affichés soient des simulations pédagogiques et non des
          promesses de gain.
        </Notice>
      </form>
      <div className="auth-foot">
        Déjà inscrit ?{' '}
        <Link to="/connexion" style={{ fontWeight: 600 }}>
          Se connecter
        </Link>
      </div>
    </AuthFrame>
  );
}
