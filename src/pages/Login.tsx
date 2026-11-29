import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { AuthShell } from '../components/AuthShell';
import { useAuth, DEMO_NOTE } from '../lib/auth';
import { href, navigate, useRoute } from '../lib/router';

export function Login() {
  const { login, user } = useAuth();
  const route = useRoute();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const next = route.query.get('next') || '/compte';

  useEffect(() => {
    if (user) navigate(next);
  }, [user, next]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Indiquez une adresse email valide.');
      return;
    }
    if (password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setBusy(true);
    const result = await login({ email, password });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    navigate(next);
  };

  return (
    <AuthShell
      title="Connexion"
      subtitle="Accédez à votre espace client pour suivre vos demandes et vos coordonnées."
      footer={
        <p>
          Pas encore de compte ? <a href={href('/inscription')}>Créer un compte</a>
        </p>
      }
    >
      <form className="form" onSubmit={handleSubmit} noValidate>
        <label className="control">
          <span>Adresse email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            placeholder="vous@exemple.com"
          />
        </label>
        <label className="control">
          <span>Mot de passe</span>
          <div className="password-field">
            <input
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="Votre mot de passe"
            />
            <button
              type="button"
              aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>

        {error && (
          <p className="alert alert--error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn--primary btn--full" type="submit" disabled={busy}>
          <LogIn size={18} aria-hidden="true" />
          {busy ? 'Connexion…' : 'Se connecter'}
        </button>
        <p className="form-note">{DEMO_NOTE}</p>
      </form>
    </AuthShell>
  );
}
