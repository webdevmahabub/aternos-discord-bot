const { Client, GatewayIntentBits } = require("discord.js");
const puppeteer = require("puppeteer");

const TOKEN = process.env.DISCORD_TOKEN;
const ATERNOS_EMAIL = process.env.ATERNOS_EMAIL;
const ATERNOS_PASSWORD = process.env.ATERNOS_PASSWORD;
const ADMIN_ROLE = "SMP Admin";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

client.once("ready", () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;

  if (message.content === "!server start") {

    if (!message.member.roles.cache.some(r => r.name === ADMIN_ROLE)) {
      return message.reply("❌ You don’t have permission to do this.");
    }

    await message.reply("🟡 Sending start request to Aternos...");

    try {
      const browser = await puppeteer.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
          "--single-process"
        ]
      });

      const page = await browser.newPage();

      await page.goto("https://aternos.org/go/", {
        waitUntil: "networkidle2",
        timeout: 60000
      });

      // LOGIN
      await page.type("#user", ATERNOS_EMAIL, { delay: 40 });
      await page.type("#password", ATERNOS_PASSWORD, { delay: 40 });
      await page.click("#login");
      await page.waitForNavigation({ waitUntil: "networkidle2" });

      // WAIT FOR DASHBOARD
      await page.waitForSelector(".server-status", { timeout: 60000 });

      // CLICK START
      const startBtn = await page.$(".server-start");
      if (startBtn) await startBtn.click();

      await message.channel.send("🚀 Start command sent. Checking server status...");

      // WAIT A BIT FOR STATUS UPDATE
      await page.waitForTimeout(5000);

      // CHECK STATUS TEXT
      const statusText = await page.evaluate(() => {
        const status = document.querySelector(".server-status");
        return status ? status.innerText : "Unknown";
      });

      // CHECK QUEUE / WAIT TIME
      if (statusText.toLowerCase().includes("waiting")) {
        const waitTime = await page.evaluate(() => {
          const el = document.querySelector(".queue-time, .status-text");
          return el ? el.innerText : "Unknown time";
        });

        await message.channel.send(
          `⏳ **Server is in queue**\n🕒 Estimated wait time: **${waitTime}**`
        );
      } 
      else {
        await message.channel.send("✅ Server is starting normally!");
      }

      await browser.close();

    } catch (err) {
      console.error(err);
      await message.channel.send("❌ Error occurred. Check Render logs.");
    }
  }
});

client.login(TOKEN);
