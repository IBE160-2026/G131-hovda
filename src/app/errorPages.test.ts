import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ErrorPage from "./error";
import GlobalError from "./global-error";
import NotFound from "./not-found";
import { unavailableMessage } from "./(innlogget)/emner/formState";

const props = { error: new Error("test"), retry: () => {} };

describe("feilsidene", () => {
  it("error viser den norske feilmeldingen, «Prøv igjen» og lenke til forsiden", () => {
    const html = renderToStaticMarkup(createElement(ErrorPage, props));
    expect(html).toContain(unavailableMessage);
    expect(html).toContain("Prøv igjen");
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Til forsiden<\/a>/);
    expect(html).not.toContain("test");
  });

  it("global-error har eget dokument på norsk med feilmeldingen", () => {
    const html = renderToStaticMarkup(createElement(GlobalError, props));
    expect(html).toMatch(/^<html lang="nb"/);
    expect(html).toContain(unavailableMessage);
    expect(html).toContain("Prøv igjen");
  });

  it("not-found sier at siden ikke finnes og lenker til forsiden og demoen", () => {
    const html = renderToStaticMarkup(NotFound());
    expect(html).toContain("Siden finnes ikke");
    expect(html).toMatch(/<a [^>]*href="\/"[^>]*>Til forsiden<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/demo"[^>]*>Prøv demoen<\/a>/);
  });
});
