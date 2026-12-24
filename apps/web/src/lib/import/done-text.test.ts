import { describe, expect, it } from "vitest";
import { doneEmail } from "./done-text";

const URL = "https://stubs.tv/app/import/7";

describe("the email about a finished import", () => {
  it("says what waits", () => {
    const email = doneEmail("Netflix", { added: 0, ready: 1200, open: 1 }, URL);
    expect(email.subject).toBe("Your import from Netflix is ready for you");
    expect(email.text).toContain("1,200 titles are ready to add.");
    expect(email.text).toContain("1 title needs an answer from you.");
    expect(email.text).not.toContain("in your library");
    expect(email.text).toContain(URL);
    expect(email.html).toContain(`href="${URL}"`);
  });

  it("says when nothing does", () => {
    const added = doneEmail("My list", { added: 1, ready: 0, open: 0 }, URL);
    expect(added.subject).toBe("Your import from My list is done");
    expect(added.text).toContain("1 title is in your library.");
    const none = doneEmail("My list", { added: 0, ready: 0, open: 0 }, URL);
    expect(none.text).toContain("There was nothing new in it.");
  });

  it("keeps what the user called the source from being HTML", () => {
    const { html } = doneEmail(
      `<a href="x">&`,
      { added: 1, ready: 0, open: 0 },
      URL
    );
    expect(html).toContain("&lt;a href=&quot;x&quot;&gt;&amp;");
    expect(html).not.toContain(`<a href="x">`);
  });
});
