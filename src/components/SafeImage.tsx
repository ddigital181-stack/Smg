import { useState } from 'react';

type Props = {
  src: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
};

export function SafeImage({ src, alt, className, loading = 'lazy' }: Props) {
  const [failed, setFailed] = useState(false);
  const fallback = `${import.meta.env.BASE_URL}images/placeholder.svg`;

  return (
    <img
      className={className}
      src={failed ? fallback : src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
