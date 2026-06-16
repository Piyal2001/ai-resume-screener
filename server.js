require('dotenv').config();
const express = require('express');
const multer = require('multer');
const { extractTextFromPDF } = require('./srv/pdf-parser');
const { analyzeApplication } = require('./srv/ai-handler');

const app = express();
const port = process.env.PORT || 5000;

const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 } 
});

app.use(express.json());

// --- NEW CODE: Serve the Visual Interface on the Root URL (/) ---
app.get('/', (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <title>AI Resume Screener</title>
            <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 40px; background: #f4f6f9; color: #333; }
                .container { max-width: 650px; background: white; padding: 30px; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 0 auto; }
                h2 { color: #0A85EA; margin-top: 0; }
                label { font-weight: bold; display: block; margin-bottom: 8px; }
                input, textarea { width: 100%; padding: 10px; margin-bottom: 20px; border: 1px solid #ccc; border-radius: 4px; box-sizing: border-box; }
                button { background: #0A85EA; color: white; padding: 12px 20px; border: none; border-radius: 4px; cursor: pointer; font-size: 16px; font-weight: bold; width: 100%; }
                button:hover { background: #026bca; }
                #result { margin-top: 25px; padding: 15px; background: #eef7ff; border-left: 5px solid #0A85EA; border-radius: 4px; display: none; white-space: pre-wrap; }
            </style>
        </head>
        <body>
            <div class="container">
                <h2>📄 Smart AI Resumé Screener & Matcher</h2>
                <p>Upload a candidate resume and paste target requirements to run an instant AI capability check.</p>
                <hr style="border: 0; border-top: 1px solid #eee; margin-bottom: 20px;">
                
                <form id="screenerForm">
                    <label>1. Upload Resume (PDF Only):</label>
                    <input type="file" id="resumeFile" accept=".pdf" required />
                    
                    <label>2. Target Job Description Requirements:</label>
                    <textarea id="jobDescText" rows="6" placeholder="Looking for a consultant with experience in Node.js, enterprise architecture, or core data structures..." required></textarea>
                    
                    <button type="submit" id="submitBtn">Run AI Match Audit</button>
                </form>
                
                <div id="result"></div>
            </div>

            <script>
                document.getElementById('screenerForm').addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const btn = document.getElementById('submitBtn');
                    const resultDiv = document.getElementById('result');
                    
                    btn.innerText = "Analyzing Application Logs...";
                    btn.disabled = true;
                    resultDiv.style.display = "none";

                    const formData = new FormData();
                    formData.append('resume', document.getElementById('resumeFile').files[0]);
                    formData.append('jobDescription', document.getElementById('jobDescText').value);

                    try {
                        const response = await fetch('/api/analyze', {
                            method: 'POST',
                            body: formData
                        });
                        const data = await response.json();
                        
                        resultDiv.innerText = JSON.stringify(data, null, 2);
                        resultDiv.style.display = "block";
                        resultDiv.style.background = "#eef7ff";
                        resultDiv.style.borderLeftColor = "#0A85EA";
                    } catch (err) {
                        resultDiv.innerText = "Network transmission or processing failure.";
                        resultDiv.style.display = "block";
                        resultDiv.style.background = "#fff0f0";
                        resultDiv.style.borderLeftColor = "#ff4d4d";
                    } finally {
                        btn.innerText = "Run AI Match Audit";
                        btn.disabled = false;
                    }
                });
            </script>
        </body>
        </html>
    `);
});

// --- Existing API Analysis Logic Endpoint ---
app.post('/api/analyze', upload.single('resume'), async (req, res) => {
    try {
        const jobDescription = req.body.jobDescription;
        const file = req.file;

        if (!file) return res.status(400).json({ error: 'Please upload a resume PDF file.' });
        if (!jobDescription) return res.status(400).json({ error: 'Job description text field is required.' });

        const parsedResumeText = await extractTextFromPDF(file.buffer);
        const structuredAnalysis = await analyzeApplication(parsedResumeText, jobDescription);

        return res.status(200).json(structuredAnalysis);
    } catch (error) {
        console.error('Screener Engine Error:', error);
        return res.status(500).json({ error: 'Internal processing failure', details: error.message });
    }
});

app.listen(port, () => {
    console.log(`🚀 AI Screener Core running on http://localhost:${port}`);
});