require("dotenv").config();

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

console.log("GROQ KEY:", GROQ_API_KEY ? "LOADED" : "MISSING");

const MIME_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
};

const server = http.createServer((req, res) => {

  // ================= CORS =================

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  // ================= API =================

  if (req.method === "POST" && req.url === "/api/parse") {

    let body = "";

    req.on("data", chunk => {
      body += chunk;
    });

    req.on("end", () => {

      try {

        const payload = JSON.parse(body);

        if (!GROQ_API_KEY) {
          res.writeHead(500, {
            "Content-Type": "application/json"
          });

          res.end(JSON.stringify({
            error: "Missing GROQ_API_KEY"
          }));

          return;
        }

        let userContent = "";

        if (
          payload.messages &&
          payload.messages[0] &&
          payload.messages[0].content
        ) {
          userContent =
            typeof payload.messages[0].content === "string"
              ? payload.messages[0].content
              : JSON.stringify(payload.messages[0].content);
        }

        const postData = JSON.stringify({
          model: "llama-3.3-70b-versatile",

          messages: [
            {
              role: "system",
              content:
                payload.system ||
                "You are an expert resume parser."
            },
            {
              role: "user",
              content: userContent
            }
          ],

          temperature: 0.2,
          max_tokens: 1500
        });

        const options = {
          hostname: "api.groq.com",
          path: "/openai/v1/chat/completions",
          method: "POST",

          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${GROQ_API_KEY}`,
            "Content-Length": Buffer.byteLength(postData)
          }
        };

        const apiReq = https.request(options, apiRes => {

          let data = "";

          apiRes.on("data", chunk => {
            data += chunk;
          });

          apiRes.on("end", () => {

            try {

              const parsed = JSON.parse(data);

              const text =
                parsed?.choices?.[0]?.message?.content ||
                "No response";

              const response = {
                content: [
                  {
                    type: "text",
                    text: text
                  }
                ]
              };

              res.writeHead(200, {
                "Content-Type": "application/json"
              });

              res.end(JSON.stringify(response));

            } catch (err) {

              res.writeHead(500, {
                "Content-Type": "application/json"
              });

              res.end(JSON.stringify({
                error: "Failed to parse Groq response",
                details: data
              }));

            }

          });

        });

        apiReq.on("error", err => {

          res.writeHead(500, {
            "Content-Type": "application/json"
          });

          res.end(JSON.stringify({
            error: err.message
          }));

        });

        apiReq.write(postData);
        apiReq.end();

      } catch (err) {

        res.writeHead(400, {
          "Content-Type": "application/json"
        });

        res.end(JSON.stringify({
          error: "Invalid request body",
          details: err.message
        }));

      }

    });

    return;
  }

  // ================= STATIC FILES =================

  const reqPath = req.url.split("?")[0];

  let filePath =
    reqPath === "/"
      ? "/index.html"
      : reqPath;

  filePath = path.join(__dirname, filePath);

  fs.readFile(filePath, (err, content) => {

    if (err) {

      res.writeHead(404, {
        "Content-Type": "text/plain"
      });

      res.end("404 File Not Found");

      return;
    }

    const ext = path.extname(filePath);

    res.writeHead(200, {
      "Content-Type":
        MIME_TYPES[ext] || "text/plain"
    });

    res.end(content);

  });

});

// ================= SERVER =================

server.on("error", err => {

  console.error("SERVER ERROR:", err.message);

  process.exit(1);

});

server.listen(PORT, "0.0.0.0", () => {

  console.log("================================");
  console.log("SERVER RUNNING");
  console.log("PORT:", PORT);
  console.log("================================");

});