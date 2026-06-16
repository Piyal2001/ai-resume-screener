const { PdfReader } = require('pdfreader');

/**
 * Extracts plain text from a PDF file buffer using an iterative buffer reader
 * @param {Buffer} fileBuffer 
 * @returns {Promise<string>}
 */
function extractTextFromPDF(fileBuffer) {
    return new Promise((resolve, reject) => {
        let extractedText = "";
        
        new PdfReader().parseBuffer(fileBuffer, (err, item) => {
            if (err) {
                return reject(new Error('Buffer parse execution failure: ' + err.message));
            }
            if (!item) {
                // When item is undefined, the file reading stream has fully completed
                return resolve(extractedText);
            }
            if (item.text) {
                // Append text fragments and add spaces to maintain readability
                extractedText += item.text + " ";
            }
        });
    });
}

module.exports = { extractTextFromPDF };