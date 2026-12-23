'use client';

import { useEffect, useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/Button';

const RELOADED = 'sss-update-reload';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [reloading, setReloading] = useState(false);
  useEffect(() => {
    console.error(error);
    // The site was updated while this tab was open, so a page file it wants is gone. A fresh load gets the new one; try once a minute at most.
    if (error.name !== 'ChunkLoadError' && !/failed to load chunk|loading chunk/i.test(error.message)) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) < 60_000) return;
      sessionStorage.setItem(RELOADED, String(Date.now()));
    } catch {
      return; // no way to remember, so never risk a reload loop
    }
    setReloading(true);
    window.location.reload();
  }, [error]);
  if (reloading) return <div className="min-h-[70vh]" aria-busy="true" />;
  return (
    <section className="container-x grid min-h-[70vh] place-items-center py-24 text-center">
      <div className="grid max-w-xl justify-items-center gap-6">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="display-lg">We couldn’t load this page.</h1>
        <p className="text-ink-soft">It’s on our side, not yours. Please try again in a moment. Your cart and wishlist are safe.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>Try again</Button>
          <ButtonLink href="/" variant="secondary">
            Go to the homepage
          </ButtonLink>
        </div>
        {error.digest && <p className="text-[0.75rem] text-muted">Reference: {error.digest}</p>}
      </div>
    </section>
  );
}
