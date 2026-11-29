import { useEffect } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { QuoteDialog } from './components/QuoteDialog';
import { AuthProvider } from './lib/auth';
import { QuoteDialogProvider } from './lib/quote-dialog';
import { href, useRoute } from './lib/router';
import { Home } from './pages/Home';
import { Catalogue } from './pages/Catalogue';
import { ProductPage } from './pages/ProductPage';
import { Contact } from './pages/Contact';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { Account } from './pages/Account';
import { getProduct } from './data/products';

function NotFound() {
  return (
    <section className="section">
      <div className="container empty-state empty-state--panel">
        <h1>Page introuvable</h1>
        <p>Le lien que vous avez suivi n’existe pas ou a été déplacé.</p>
        <a className="btn btn--primary" href={href('/')}>
          Retour à l’accueil
        </a>
      </div>
    </section>
  );
}

function Routes() {
  const route = useRoute();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [route.path]);

  let page = <NotFound />;
  let title = 'SMG — Équipements solaires';

  if (route.path === '/') {
    page = <Home />;
    title = 'SMG — Équipements solaires | Panneaux, onduleurs et batteries';
  } else if (route.path === '/produits') {
    page = <Catalogue />;
    title = 'Catalogue — SMG Équipements solaires';
  } else if (route.path.startsWith('/produits/')) {
    const product = getProduct(route.path.replace('/produits/', ''));
    page = <ProductPage />;
    title = product ? `${product.name} — SMG` : 'Produit — SMG';
  } else if (route.path === '/contact') {
    page = <Contact />;
    title = 'Contact — SMG Équipements solaires';
  } else if (route.path === '/connexion') {
    page = <Login />;
    title = 'Connexion — SMG';
  } else if (route.path === '/inscription') {
    page = <Signup />;
    title = 'Créer un compte — SMG';
  } else if (route.path === '/compte' || route.path.startsWith('/compte/')) {
    page = <Account />;
    title = 'Mon espace client — SMG';
  }

  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <>
      <Header />
      <main id="contenu">{page}</main>
      <Footer />
      <QuoteDialog />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <QuoteDialogProvider>
        <Routes />
      </QuoteDialogProvider>
    </AuthProvider>
  );
}
