import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { ContactForm } from '../components/ContactForm';
import { site } from '../data/site';

export function Contact() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Contact</span>
          <h1>Nous contacter</h1>
          <p>
            Une question sur un produit, un projet d’installation ou un besoin de maintenance ?
            Écrivez-nous : un conseiller revient vers vous avec les informations utiles.
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container contact">
          <div className="contact__info">
            <h2>Coordonnées</h2>
            <ul className="contact__list">
              <li>
                <Mail size={18} aria-hidden="true" />
                <div>
                  <span>Email</span>
                  <a href={`mailto:${site.email}`}>{site.email}</a>
                </div>
              </li>
              <li>
                <Phone size={18} aria-hidden="true" />
                <div>
                  <span>Téléphone</span>
                  <strong>{site.phoneDisplay}</strong>
                </div>
              </li>
              <li>
                <MapPin size={18} aria-hidden="true" />
                <div>
                  <span>Adresse</span>
                  <strong>{site.address}</strong>
                </div>
              </li>
              <li>
                <Clock size={18} aria-hidden="true" />
                <div>
                  <span>Horaires</span>
                  <strong>{site.hours}</strong>
                </div>
              </li>
            </ul>
            <div className="contact__zones">
              <h3>Zones d’intervention</h3>
              <p>{site.zones.join(' · ')}</p>
            </div>
          </div>

          <div className="contact__card">
            <h2>Envoyer un message</h2>
            <p className="muted">
              Les champs marqués sont vérifiés avant l’envoi. Votre message est enregistré dans ce
              navigateur, puis transmis par email.
            </p>
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
