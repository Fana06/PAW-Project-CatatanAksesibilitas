import { describe, expect, it } from "vitest";
import ejs from "ejs";

describe("EJS escaping security", () => {
  it("escapes untrusted markup with <%= %> and demonstrates raw output with <%- %>", () => {
    const input = "<b>tes</b>";
    const escaped = ejs.render("<%= input %>", { input });
    const raw = ejs.render("<%- input %>", { input });

    expect(escaped).toBe("&lt;b&gt;tes&lt;/b&gt;");
    expect(raw).toBe("<b>tes</b>");
  });
});
