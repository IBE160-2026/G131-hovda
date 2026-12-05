import type { Metadata } from "next";
import { Suspense } from "react";
import { pageMain } from "../../../../../../(innlogget)/emner/styles";
import { Loading } from "../../../../../Loading";
import { DemoChapterReview } from "./DemoChapterReview";

export const metadata: Metadata = {
  title: "Kapittelgjennomgang i demoen – Studievenn",
};

/**
 * Kapittelgjennomgangen i demoen (FR-26, FR-28, 4.6). `nummer` er kapittelnummeret. Gjennomgangen
 * kjører i nettleseren av `DemoChapterReview`, og svarene ligger bare i fanen (`sessionStorage`).
 */
export default function DemoChapterReviewPage({ params }: PageProps<"/demo/emner/[id]/kapitler/[nummer]/gjennomgang">) {
  return (
    <main className={pageMain}>
      <Suspense fallback={<Loading />}>
        <DemoChapterReview params={params} />
      </Suspense>
    </main>
  );
}
