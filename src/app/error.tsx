"use client"; // Feilgrenser må være klientkomponenter.

import Link from "next/link";
import { useEffect } from "react";
import { pageMain, primaryButton, secondaryButton } from "./(innlogget)/emner/styles";
import { unavailableMessage } from "./(innlogget)/emner/formState";

/** Vises når en side kaster en uventet feil, i stedet for standardsiden til Next. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className={pageMain}>
      <h1 className="text-2xl font-bold sm:text-3xl">Siden kunne ikke vises</h1>
      <p role="alert" className="font-semibold text-error">
        {unavailableMessage}
      </p>
      <div className="flex flex-wrap gap-4">
        <button type="button" onClick={() => retry()} className={primaryButton}>
          Prøv igjen
        </button>
        <Link href="/" className={secondaryButton}>
          Til forsiden
        </Link>
      </div>
    </main>
  );
}
