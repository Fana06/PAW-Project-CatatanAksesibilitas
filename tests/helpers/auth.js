function extractCsrfToken(html) {
  const match = html.match(/<meta name="csrf-token" content="([^"]+)">/);
  if (!match) throw new Error("CSRF token was not rendered.");
  return match[1];
}

async function getCsrfToken(agent, path = "/") {
  const response = await agent.get(path).expect(200);
  return extractCsrfToken(response.text);
}

async function loginAsAdmin(agent) {
  const csrfToken = await getCsrfToken(agent, "/admin/login");
  await agent.post("/admin/login")
    .type("form")
    .send({
      username: process.env.ADMIN_USERNAME,
      password: "week12-test-password-only",
      _csrf: csrfToken
    })
    .expect(302);
  return agent;
}

module.exports = { extractCsrfToken, getCsrfToken, loginAsAdmin };
