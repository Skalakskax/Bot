require("dotenv").config();
const express = require("express");
const session = require("express-session");
const axios = require("axios");
const fs = require("fs-extra");

const {
  DISCORD_CLIENT_ID,
  DISCORD_CLIENT_SECRET,
  REDIRECT_URI,
  SESSION_SECRET,
  PORT = 3000
} = process.env;

const app = express();
app.use(session({ secret: SESSION_SECRET, resave: false, saveUninitialized: false }));

function saveUser(userId, accessToken, refreshToken) {
  let db = [];
  try { db = JSON.parse(fs.readFileSync("users.json", "utf8")); } catch {}
  const existing = db.find(u => u.id === userId);
  if (existing) {
    existing.access_token = accessToken;
    existing.refresh_token = refreshToken;
  } else {
    db.push({ id: userId, access_token: accessToken, refresh_token: refreshToken });
  }
  fs.writeFileSync("users.json", JSON.stringify(db, null, 2));
}

app.get("/login", (req, res) => {
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: "code",
    scope: "identify guilds.join"
  });
  res.redirect(`https://discord.com/api/oauth2/authorize?${params.toString()}`);
});

app.get("/callback", async (req, res) => {
  const code = req.query.code;
  if (!code) return res.send("❌ Faltando code");

  try {
    const params = new URLSearchParams({
      client_id: DISCORD_CLIENT_ID,
      client_secret: DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI
    });

    const tokenResp = await axios.post("https://discord.com/api/oauth2/token", params.toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" }
    });

    const { access_token, refresh_token } = tokenResp.data;

    const userResp = await axios.get("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${access_token}` }
    });

    const user = userResp.data;
    saveUser(user.id, access_token, refresh_token);

    res.send(`✅ Logado como ${user.username}. Dados salvos.`);
  } catch (err) {
    console.error(err.response?.data || err.message);
    res.send("❌ Erro no login.");
  }
});

app.listen(PORT, () => console.log(`🌍 Rodando em http://localhost:${PORT}`));