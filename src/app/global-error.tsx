"use client"; // Feilgrenser må være klientkomponenter.

import { useEffect } from "react";
import "./globals.css";
import { pageMain, primaryButton } from "./(innlogget)/emner/styles";
import { unavailableMessage } from "./(innlogget)/emner/formState";

/** Erstatter rotlayouten når selve layouten feiler, så den må ha egne `<html>` og `<body>`. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="nb" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>Studievenn</title>
        <main className={pageMain}>
          <h1 className="text-2xl font-bold sm:text-3xl">Studievenn kunne ikke vises</h1>
          <p role="alert" className="font-semibold text-error">
            {unavailableMessage}
          </p>
          <div>
            <button type="button" onClick={() => retry()} className={primaryButton}>
              Prøv igjen
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
