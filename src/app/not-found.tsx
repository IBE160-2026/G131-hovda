import Link from "next/link";
import { pageMain, primaryButton, secondaryButton } from "./(innlogget)/emner/styles";

/** Vises for adresser som ikke finnes, i stedet for den engelske 404-siden til Next. */
export default function NotFound() {
  return (
    <main className={pageMain}>
      <h1 className="text-2xl font-bold sm:text-3xl">Siden finnes ikke</h1>
      <p className="text-muted">Adressen kan være feilskrevet, eller siden kan være flyttet.</p>
      <div className="flex flex-wrap gap-4">
        <Link href="/" className={primaryButton}>
          Til forsiden
        </Link>
        <Link href="/demo" className={secondaryButton}>
          Prøv demoen
        </Link>
      </div>
    </main>
  );
}
