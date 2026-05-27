const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

// Load .env manually
try {
  const envFile = fs.readFileSync(path.join(__dirname, ".env"), "utf8");
  envFile.split("\n").forEach(function(line) {
    line = line.trim();
    if (!line || line.startsWith("#")) return;
    const idx = line.indexOf("=");
    if (idx === -1) return;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !process.env[key]) process.env[key] = val;
  });
  console.log(".env loaded OK");
} catch (e) {
  console.log(".env not found, using system env");
}

const PORT = process.env.PORT || 3000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
console.log("GROQ KEY:", GROQ_API_KEY ? "LOADED" : "MISSING");

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json"
};

const server = http.createServer(function(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/api/parse") {
    console.log("[API] /api/parse called");

    let body = "";
    req.on("data", function(chunk) { body += chunk; });
    req.on("end", function() {
      var payload;
      try {
        payload = JSON.parse(body);
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Invalid JSON" }));
        return;
      }

      if (!GROQ_API_KEY) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "GROQ_API_KEY missing in .env file" }));
        return;
      }

      var userContent = payload.messages && payload.messages[0] && payload.messages[0].content;
      var userText = typeof userContent === "string" ? userContent : JSON.stringify(userContent);

      var postData = JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: payload.system || "You are a helpful assistant." },
          { role: "user", content: userText }
        ],
        temperature: 0.2,
        max_tokens: 1500
      });

      var options = {
        hostname: "api.groq.com",
        path: "/openai/v1/chat/completions",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + GROQ_API_KEY,
          "Content-Length": Buffer.byteLength(postData)
        }
      };

      var apiReq = https.request(options, function(apiRes) {
        var data = "";
        apiRes.on("data", function(chunk) { data += chunk; });
        apiRes.on("end", function() {
          console.log("[API] Groq status:", apiRes.statusCode);
          try {
            var parsed = JSON.parse(data);
            var text = parsed.choices && parsed.choices[0] && parsed.choices[0].message && parsed.choices[0].message.content || "No response";
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ content: [{ type: "text", text: text }] }));
          } catch (e) {
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Groq parse failed: " + data.slice(0, 300) }));
          }
        });
      });

      apiReq.on("error", function(err) {
        console.error("[API] Error:", err.message);
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      });

      apiReq.write(postData);
      apiReq.end();
    });
    return;
  }

  var filePath = req.url === "/" ? "/index.html" : req.url;
  filePath = path.join(__dirname, filePath);

  fs.readFile(filePath, function(err, content) {
    if (err) {
      res.writeHead(404);
      res.end("Not found: " + req.url);
      return;
    }
    var ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": MIME[ext] || "text/plain" });
    res.end(content);
  });
});

server.on("error", function(err) {
  if (err.code === "EADDRINUSE") {
    console.log("ERROR: Port " + PORT + " already in use! Kill it and retry.");
  } else {
    console.log("Server error: " + err.message);
  }
  process.exit(1);
});

server.listen(PORT, "0.0.0.0", function() {
  console.log("================================");
  console.log("SERVER RUNNING");
  console.log("http://localhost:" + PORT);
  console.log("================================");
});