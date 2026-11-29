import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, X } from 'lucide-react';
import { useQuoteDialog } from '../lib/quote-dialog';
import { useAuth } from '../lib/auth';
import { GUEST_OWNER, saveQuote } from '../lib/quotes';
import { mailtoLink, site } from '../data/site';
import { formatPrice } from '../data/products';

type Errors = Partial<Record<'name' | 'email' | 'phone' | 'quantity', string>>;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function QuoteDialog() {
  const { isOpen, product, closeQuote } = useQuoteDialog();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saved, setSaved] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSaved(false);
    setErrors({});
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setPhone(user?.phone ?? '');
    setQuantity('1');
    setMessage('');
    const timer = window.setTimeout(() => firstField.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeQuote();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('no-scroll');
    };
  }, [isOpen, closeQuote]);

  if (!isOpen) return null;

  const productName = product?.name ?? 'Équipement solaire (à préciser)';

  const validate = (): boolean => {
    const next: Errors = {};
    if (name.trim().length < 2) next.name = 'Indiquez votre nom complet.';
    if (!emailPattern.test(email.trim())) next.email = 'Indiquez une adresse email valide.';
    const digits = phone.replace(/[^\d]/g, '');
    if (digits.length < 7 || digits.length > 15) next.phone = 'Indiquez un numéro joignable (7 à 15 chiffres).';
    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount < 1 || amount > 999) {
      next.quantity = 'Indiquez une quantité entre 1 et 999.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validate()) return;
    saveQuote({
      ownerId: user?.id ?? GUEST_OWNER,
      productSlug: product?.slug ?? null,
      productName,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      quantity: Number(quantity),
      message: message.trim(),
    });
    setSaved(true);
  };

  const mailto = mailtoLink(`Demande de devis — ${productName}`, [
    `Nom : ${name}`,
    `Email : ${email}`,
    `Téléphone : ${phone}`,
    `Produit : ${productName}`,
    `Quantité : ${quantity}`,
    product ? `Prix affiché : ${formatPrice(product.price)}` : '',
    '',
    message ? `Message : ${message}` : '',
  ]);

  return (
    <div className="modal-layer" role="dialog" aria-modal="true" aria-labelledby="quote-title">
      <button className="modal-backdrop" type="button" aria-label="Fermer" onClick={closeQuote} />
      <div className="modal">
        <button className="icon-button modal__close" type="button" aria-label="Fermer" onClick={closeQuote}>
          <X size={20} />
        </button>

        {saved ? (
          <div className="modal__success">
            <CheckCircle2 size={40} aria-hidden="true" />
            <h2 id="quote-title">Demande enregistrée</h2>
            <p>
              Votre demande concernant <strong>{productName}</strong> est enregistrée
              {user ? ' dans votre espace client' : ' dans ce navigateur'}. Aucun email n’est envoyé
              automatiquement : le site n’est pas relié à un serveur d’envoi.
            </p>
            <p className="muted">
              Pour transmettre votre demande dès maintenant, envoyez-la par email à {site.email}.
            </p>
            <div className="modal__actions">
              <a className="btn btn--primary" href={mailto}>
                <Mail size={17} aria-hidden="true" />
                Envoyer par email
              </a>
              <button className="btn btn--outline" type="button" onClick={closeQuote}>
                Fermer
              </button>
            </div>
            {!user && (
              <p className="muted small">
                Créez un compte pour retrouver l’historique de vos demandes.
              </p>
            )}
          </div>
        ) : (
          <>
            <span className="eyebrow">Devis gratuit</span>
            <h2 id="quote-title">Demander un devis</h2>
            <p className="modal__intro">
              Produit concerné : <strong>{productName}</strong>
            </p>

            <form className="form" onSubmit={handleSubmit} noValidate>
              <div className="form__grid">
                <label className="control">
                  <span>Nom complet</span>
                  <input
                    ref={firstField}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    aria-invalid={Boolean(errors.name)}
                    placeholder="Ex. Awa Koné"
                  />
                  {errors.name && <small className="error">{errors.name}</small>}
                </label>
                <label className="control">
                  <span>Email</span>
                  <input
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    type="email"
                    autoComplete="email"
                    aria-invalid={Boolean(errors.email)}
                    placeholder="vous@exemple.com"
                  />
                  {errors.email && <small className="error">{errors.email}</small>}
                </label>
                <label className="control">
                  <span>Téléphone</span>
                  <input
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    inputMode="tel"
                    autoComplete="tel"
                    aria-invalid={Boolean(errors.phone)}
                    placeholder="+225 ..."
                  />
                  {errors.phone && <small className="error">{errors.phone}</small>}
                </label>
                <label className="control">
                  <span>Quantité</span>
                  <input
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    inputMode="numeric"
                    aria-invalid={Boolean(errors.quantity)}
                  />
                  {errors.quantity && <small className="error">{errors.quantity}</small>}
                </label>
              </div>
              <label className="control">
                <span>Précisions (facultatif)</span>
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={3}
                  placeholder="Type de site, consommation, délai souhaité…"
                />
              </label>
              <button className="btn btn--primary" type="submit">
                Envoyer ma demande
              </button>
              <p className="muted small">
                Les champs sont vérifiés avant envoi. Vos informations restent sur cet appareil.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
