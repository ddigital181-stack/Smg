import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, Send } from 'lucide-react';
import { mailtoLink, site } from '../data/site';
import { useAuth } from '../lib/auth';
import { GUEST_OWNER, saveQuote } from '../lib/quotes';

const subjects = [
  'Demande de devis',
  'Information sur un produit',
  'Installation et mise en service',
  'Service après-vente',
  'Autre demande',
];

type Errors = Partial<Record<'name' | 'email' | 'message', string>>;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function ContactForm() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [subject, setSubject] = useState(subjects[0]);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next: Errors = {};
    if (name.trim().length < 2) next.name = 'Indiquez votre nom.';
    if (!emailPattern.test(email.trim())) next.email = 'Adresse email invalide.';
    if (message.trim().length < 10) next.message = 'Détaillez votre demande (10 caractères minimum).';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    saveQuote({
      ownerId: user?.id ?? GUEST_OWNER,
      productSlug: null,
      productName: `Contact — ${subject}`,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      quantity: 1,
      message: message.trim(),
    });
    setSent(true);
  };

  if (sent) {
    return (
      <div className="contact-success">
        <CheckCircle2 size={36} aria-hidden="true" />
        <h3>Message enregistré</h3>
        <p>
          Votre message a été conservé dans ce navigateur. Le site n’ayant pas de serveur d’envoi,
          transmettez-le par email pour qu’il nous parvienne.
        </p>
        <a
          className="btn btn--primary"
          href={mailtoLink(`${subject} — ${name}`, [
            `Nom : ${name}`,
            `Email : ${email}`,
            phone ? `Téléphone : ${phone}` : '',
            '',
            message,
          ])}
        >
          <Mail size={17} aria-hidden="true" />
          Envoyer à {site.email}
        </a>
        <button className="btn btn--outline" type="button" onClick={() => setSent(false)}>
          Écrire un autre message
        </button>
      </div>
    );
  }

  return (
    <form className="form contact-form" onSubmit={handleSubmit} noValidate>
      <div className="form__grid">
        <label className="control">
          <span>Nom complet</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
          />
          {errors.name && <small className="error">{errors.name}</small>}
        </label>
        <label className="control">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
          />
          {errors.email && <small className="error">{errors.email}</small>}
        </label>
        <label className="control">
          <span>Téléphone (facultatif)</span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            inputMode="tel"
            autoComplete="tel"
          />
        </label>
        <label className="control">
          <span>Sujet</span>
          <select value={subject} onChange={(event) => setSubject(event.target.value)}>
            {subjects.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="control">
        <span>Votre message</span>
        <textarea
          rows={5}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          aria-invalid={Boolean(errors.message)}
          placeholder="Décrivez votre projet, votre site ou votre besoin…"
        />
        {errors.message && <small className="error">{errors.message}</small>}
      </label>
      <button className="btn btn--primary" type="submit">
        <Send size={17} aria-hidden="true" />
        Envoyer le message
      </button>
    </form>
  );
}
