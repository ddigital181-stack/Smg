import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { AuthShell } from '../components/AuthShell';
import { DEMO_NOTE, useAuth } from '../lib/auth';
import { phoneCountries } from '../data/countries';
import { href, navigate, useRoute } from '../lib/router';

type Errors = Partial<Record<'name' | 'email' | 'phone' | 'password' | 'confirm', string>>;

export function Signup() {
  const { signup } = useAuth();
  const route = useRoute();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState<string>(phoneCountries[0].code);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [referral, setReferral] = useState(route.query.get('ref') ?? '');
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (name.trim().length < 2) next.name = 'Indiquez votre nom complet.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = 'Adresse email invalide.';
    const digits = phone.replace(/[^\d]/g, '');
    if (digits.length < 7 || digits.length > 13) next.phone = 'Numéro invalide (7 à 13 chiffres).';
    if (password.length < 6) next.password = '6 caractères minimum.';
    if (confirm !== password) next.confirm = 'Les mots de passe ne correspondent pas.';
    setErrors(next);
    setServerError('');
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    const result = await signup({
      name,
      email,
      phone: `${countryCode} ${phone.trim()}`,
      countryCode,
      password,
      referral,
    });
    setBusy(false);
    if (!result.ok) {
      setServerError(result.error);
      return;
    }
    navigate('/compte');
  };

  return (
    <AuthShell
      title="Créer un compte"
      subtitle="Un compte pour suivre vos demandes de devis et retrouver vos informations."
      footer={
        <p>
          Vous avez déjà un compte ? <a href={href('/connexion')}>Se connecter</a>
        </p>
      }
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <label className="control">
          <span>Nom complet</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            placeholder="Prénom et nom"
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name && <small className="error">{errors.name}</small>}
        </label>

        <label className="control">
          <span>Adresse email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            placeholder="vous@exemple.com"
            aria-invalid={Boolean(errors.email)}
          />
          {errors.email && <small className="error">{errors.email}</small>}
        </label>

        <div className="control">
          <span>Téléphone</span>
          <div className="phone-field">
            <select
              value={countryCode}
              onChange={(event) => setCountryCode(event.target.value)}
              aria-label="Indicatif pays"
            >
              {phoneCountries.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.code} · {country.name}
                </option>
              ))}
            </select>
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              aria-label="Numéro de téléphone"
              placeholder="00 00 00 00"
              aria-invalid={Boolean(errors.phone)}
            />
          </div>
          {errors.phone && <small className="error">{errors.phone}</small>}
        </div>

        <label className="control">
          <span>Mot de passe</span>
          <div className="password-field">
            <input
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              placeholder="6 caractères minimum"
              aria-invalid={Boolean(errors.password)}
            />
            <button
              type="button"
              aria-label={visible ? 'Masquer' : 'Afficher'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {errors.password && <small className="error">{errors.password}</small>}
        </label>

        <label className="control">
          <span>Confirmer le mot de passe</span>
          <input
            type={visible ? 'text' : 'password'}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            autoComplete="new-password"
            aria-invalid={Boolean(errors.confirm)}
          />
          {errors.confirm && <small className="error">{errors.confirm}</small>}
        </label>

        <label className="control">
          <span>Code de parrainage (facultatif)</span>
          <input
            value={referral}
            onChange={(event) => setReferral(event.target.value.toUpperCase())}
            placeholder="SMGXXXXX"
          />
        </label>

        {serverError && (
          <p className="alert alert--error" role="alert">
            {serverError}
          </p>
        )}

        <button className="btn btn--primary btn--full" type="submit" disabled={busy}>
          <UserPlus size={18} aria-hidden="true" />
          {busy ? 'Création…' : 'Créer mon compte'}
        </button>
        <p className="form-note">{DEMO_NOTE}</p>
      </form>
    </AuthShell>
  );
}
