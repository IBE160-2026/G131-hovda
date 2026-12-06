import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMain } from "../../../../../(innlogget)/emner/styles";
import { Loading } from "../../../../Loading";
import { DemoExplanationPractice } from "./DemoExplanationPractice";

export const metadata: Metadata = {
  title: "Tren på forklaring i demoen – Studievenn",
};

/**
 * Trening på forklaring i demoen (FR-26, FR-18, FR-19, 5.6). `ovingId` er øvingen, som startes fra
 * emnet (hele emnet) eller fra et delkapittel. Øvingen kjører i nettleseren av
 * `DemoExplanationPractice`, og svarene ligger bare i fanen (`sessionStorage`).
 */
export default function DemoExplanationPracticePage({ params }: PageProps<"/demo/emner/[id]/forklaring/[ovingId]">) {
  return (
    <main className={pageMain}>
      <Suspense fallback={<Loading />}>
        <DemoExplanationPractice params={params} />
      </Suspense>
    </main>
  );
}
