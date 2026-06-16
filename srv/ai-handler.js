const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function analyzeApplication(resumeText, jobDescription) {
    // UPDATE: Swap out the deprecated 1.5 string for the current 2.5 flash string
    const model = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash', 
        generationConfig: { responseMimeType: 'application/json' }
    });

    const prompt = `
        You are an expert technical recruiter evaluating a candidate application.
        Analyze the following Resume Text against the provided Job Description text.
        
        Resume Text:
        """${resumeText}"""
        
        Job Description:
        """${jobDescription}"""
        
        You must return a JSON object strictly matching this structural schema:
        {
            "matchPercentage": number (0-100),
            "matchingSkills": ["string"],
            "missingSkills": ["string"],
            "strengths": ["string"],
            "conciseFeedback": "string"
        }
    `;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    return JSON.parse(responseText);
}

module.exports = { analyzeApplication };