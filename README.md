# AI Resume Parser

Claude-powered resume parser — extracts structured data, scores candidates against a job description, and generates summaries.

## Setup

### 1. Get your Anthropic API Key
- Go to https://console.anthropic.com
- Create an API key

### 2. Install & Run

No npm install needed — uses only Node.js built-ins.

```bash
# Set your API key
export ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxx

# Start the server
node server.js
```

### 3. Open in browser
```
http://localhost:3000
```

## Files
- `server.js` — Node.js backend (proxies API calls, avoids CORS)
- `index.html` — Frontend UI

## Features
- Upload PDF, DOCX, or TXT resumes
- Paste resume text directly
- Extract: name, email, phone, location, title, skills, experience, education
- Score candidate fit against a job description (0–100)
- Generate a professional summary

## Requirements
- Node.js 14+
- Anthropic API key
