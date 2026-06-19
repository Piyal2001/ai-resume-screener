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
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>AI Resume Screener Dashboard</title>
            <style>
                body { 
                    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; 
                    margin: 0; 
                    padding: 40px 20px 80px 20px; /* Added bottom padding to prevent content from hitting the footer */
                    background: #f8fafc; 
                    color: #1e293b; 
                    min-height: 100vh;
                    box-sizing: border-box;
                }
                .container { max-width: 750px; background: white; padding: 35px; border-radius: 12px; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.05), 0 8px 10px -6px rgba(0,0,0,0.05); margin: 0 auto; }
                h2 { color: #0284c7; margin-top: 0; font-size: 24px; display: flex; align-items: center; gap: 10px; }
                p.subtitle { color: #64748b; margin-top: -5px; margin-bottom: 25px; font-size: 14px; }
                label { font-weight: 600; display: block; margin-bottom: 8px; font-size: 14px; color: #334155; }
                input[type="file"] { padding: 10px; background: #f1f5f9; border: 2px dashed #cbd5e1; border-radius: 8px; width: 100%; box-sizing: border-box; margin-bottom: 20px; cursor: pointer; }
                textarea { width: 100%; padding: 12px; margin-bottom: 25px; border: 1px solid #cbd5e1; border-radius: 8px; box-sizing: border-box; font-family: inherit; font-size: 14px; resize: vertical; }
                textarea:focus { outline: none; border-color: #0284c7; box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.15); }
                button { background: #0284c7; color: white; padding: 14px 20px; border: none; border-radius: 8px; cursor: pointer; font-size: 15px; font-weight: 600; width: 100%; transition: all 0.2s; }
                button:hover { background: #0369a1; }
                button:disabled { background: #94a3b8; cursor: not-allowed; }
                
                #result { margin-top: 35px; display: none; }
                .dashboard-card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 25px; background: #ffffff; }
                .score-row { display: flex; align-items: center; gap: 20px; margin-bottom: 25px; padding-bottom: 20px; border-bottom: 1px solid #f1f5f9; }
                .score-circle { width: 70px; height: 70px; border-radius: 50%; background: #f0fdf4; border: 3px solid #22c55e; display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 700; color: #166534; }
                .score-circle.low { background: #fef2f2; border-color: #ef4444; color: #991b1b; }
                .score-circle.med { background: #fffbeb; border-color: #f59e0b; color: #92400e; }
                .score-text h3 { margin: 0; font-size: 18px; color: #0f172a; }
                .score-text p { margin: 4px 0 0 0; font-size: 14px; color: #64748b; }
                
                .section-title { font-size: 14px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; margin: 20px 0 10px 0; }
                .badge-container { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
                .badge { padding: 6px 12px; border-radius: 20px; font-size: 13px; font-weight: 500; display: inline-flex; align-items: center; }
                .badge.match { background: #e6f4ea; color: #137333; border: 1px solid #ceead6; }
                .badge.missing { background: #fce8e6; color: #c5221f; border: 1px solid #fad2cf; }
                
                .text-box { background: #f8fafc; border-left: 4px solid #0284c7; padding: 15px; border-radius: 0 8px 8px 0; font-size: 14px; line-height: 1.5; color: #334155; }
                .feedback-list { margin: 0; padding-left: 20px; }
                .feedback-list li { margin-bottom: 6px; }

                /* --- NEW STYLE: Clean Semantic Sticky Footer --- */
                footer {
                    text-align: center;
                    padding: 20px 0;
                    font-size: 13px;
                    font-weight: 500;
                    color: #64748b;
                    background: #ffffff;
                    border-top: 1px solid #e2e8f0;
                    position: fixed;
                    bottom: 0;
                    left: 0;
                    width: 100%;
                    box-shadow: 0 -4px 6px -1px rgba(0, 0, 0, 0.03);
                }
            </style>
        </head>
        <body>
            <div class="container">
                <h2>📄 Smart AI Resumé Screener & Matcher</h2>
                <p class="subtitle">Upload a candidate resume PDF and paste target job specifications to evaluate algorithmic alignment analytics.</p>
                
                <form id="screenerForm">
                    <label>1. Upload Resume (PDF Format Only):</label>
                    <input type="file" id="resumeFile" accept=".pdf" required />
                    
                    <label>2. Target Job Description Requirements:</label>
                    <textarea id="jobDescText" rows="6" placeholder="Paste structural role competencies, tools, and technical experience markers here..." required></textarea>
                    
                    <button type="submit" id="submitBtn">Run AI Match Audit</button>
                </form>
                
                <div id="result">
                    <div class="dashboard-card">
                        <div class="score-row">
                            <div id="scoreMetric" class="score-circle">--%</div>
                            <div class="score-text">
                                <h3>Capability Alignment Index</h3>
                                <p id="verdictSummary">Processing systemic matching indicators...</p>
                            </div>
                        </div>
                        
                        <div class="section-title">✅ Core Skills Identified</div>
                        <div id="matchedBadges" class="badge-container"></div>
                        
                        <div class="section-title">⚠️ Identified Skill Gaps</div>
                        <div id="missingBadges" class="badge-container"></div>
                        
                        <div class="section-title">🌟 Key Application Strengths</div>
                        <div class="text-box">
                            <ul id="strengthsList" class="feedback-list"></ul>
                        </div>
                        
                        <div class="section-title">💡 Strategic Recruiter Feedback</div>
                        <div id="feedbackText" class="text-box" style="border-left-color: #f59e0b;"></div>
                    </div>
                </div>
            </div>

            <footer>
                Created with 🧠 & ❤️ By Piyal Bose
            </footer>

            <script>
                document.getElementById('screenerForm').addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const btn = document.getElementById('submitBtn');
                    const resultDiv = document.getElementById('result');
                    
                    btn.innerText = "Analyzing Application Streams...";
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
                        
                        const score = data.matchPercentage || 0;
                        const scoreMetric = document.getElementById('scoreMetric');
                        scoreMetric.innerText = score + "%";
                        
                        scoreMetric.className = "score-circle"; 
                        if(score < 40) scoreMetric.classList.add('low');
                        else if(score < 75) scoreMetric.classList.add('med');
                        
                        document.getElementById('verdictSummary').innerText = 
                            score >= 75 ? "Excellent fit profile matching target parameters." : 
                            score >= 40 ? "Moderate alignment. Candidate possesses baseline core functions." : 
                            "Low relevance profile index against operational schema.";

                        const matchContainer = document.getElementById('matchedBadges');
                        matchContainer.innerHTML = data.matchingSkills && data.matchingSkills.length ? '' : '<span style="color:#64748b; font-size:13px;">None mapped.</span>';
                        (data.matchingSkills || []).forEach(skill => {
                            matchContainer.innerHTML += \`<span class="badge match">✔️ \${skill}</span>\`;
                        });

                        const missingContainer = document.getElementById('missingBadges');
                        missingContainer.innerHTML = data.missingSkills && data.missingSkills.length ? '' : '<span style="color:#64748b; font-size:13px;">No critical gaps flagged.</span>';
                        (data.missingSkills || []).forEach(skill => {
                            missingContainer.innerHTML += \`<span class="badge missing">❌ \${skill}</span>\`;
                        });

                        const strengthsContainer = document.getElementById('strengthsList');
                        strengthsContainer.innerHTML = '';
                        (data.strengths || ["Demonstrated core execution capabilities"]).forEach(str => {
                            strengthsContainer.innerHTML += \`<li>\${str}</li>\`;
                        });

                        document.getElementById('feedbackText').innerText = data.conciseFeedback || "Evaluation parameters complete.";
                        
                        resultDiv.style.display = "block";
                        resultDiv.scrollIntoView({ behavior: 'smooth' });
                        
                    } catch (err) {
                        alert("Network transmission or runtime processing error encountered.");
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