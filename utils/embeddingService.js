const axios = require("axios");

/**
 * Embedding Service
 * Handles text embedding generation using Gemini or Hugging Face
 */

// Gemini API configuration
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_EMBEDDING_MODEL = "models/text-embedding-004";
const GEMINI_EMBEDDING_URL = `https://generativelanguage.googleapis.com/v1beta/${GEMINI_EMBEDDING_MODEL}:embedContent`;

const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || "text-embedding-004";
const EMBEDDING_DIMENSIONS = parseInt(process.env.EMBEDDING_DIMENSIONS) || 768;
const USE_HUGGINGFACE = process.env.USE_HUGGINGFACE === "true";
const HUGGINGFACE_API_KEY = process.env.HUGGINGFACE_API_KEY;

/**
 * Generate embedding for text using Gemini
 * @param {String} text - Text to embed
 * @returns {Promise<Array>} Embedding vector
 */
async function generateGeminiEmbedding(text) {
  try {
    const response = await axios.post(
      `${GEMINI_EMBEDDING_URL}?key=${GEMINI_API_KEY}`,
      {
        model: GEMINI_EMBEDDING_MODEL,
        content: {
          parts: [{
            text: text
          }]
        }
      },
      {
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    return response.data.embedding.values;
  } catch (error) {
    console.error("Gemini embedding error:", error);
    throw new Error(`Failed to generate Gemini embedding: ${error.message}`);
  }
}

/**
 * Generate embedding using Hugging Face API
 * @param {String} text - Text to embed
 * @returns {Promise<Array>} Embedding vector
 */
async function generateHuggingFaceEmbedding(text) {
  try {
    const response = await axios.post(
      "https://api-inference.huggingface.co/pipeline/feature-extraction/sentence-transformers/all-MiniLM-L6-v2",
      {
        inputs: text,
        options: { wait_for_model: true },
      },
      {
        headers: {
          Authorization: `Bearer ${HUGGINGFACE_API_KEY}`,
          "Content-Type": "application/json",
        },
      }
    );

    // Hugging Face returns a 2D array, flatten it
    return response.data.flat();
  } catch (error) {
    console.error("Hugging Face embedding error:", error);
    throw new Error(`Failed to generate Hugging Face embedding: ${error.message}`);
  }
}

/**
 * Generate embedding for text (uses configured provider)
 * @param {String} text - Text to embed
 * @returns {Promise<Array>} Embedding vector
 */
async function generateEmbedding(text) {
  if (!text || text.trim().length === 0) {
    throw new Error("Text cannot be empty for embedding generation");
  }

  // Truncate text if too long (to stay within API limits)
  const truncatedText = text.slice(0, 8000);

  if (USE_HUGGINGFACE) {
    console.log("📊 Generating embedding using Hugging Face...");
    return await generateHuggingFaceEmbedding(truncatedText);
  } else {
    console.log("📊 Generating embedding using Gemini...");
    return await generateGeminiEmbedding(truncatedText);
  }
}

/**
 * Generate embeddings for multiple texts in batch
 * @param {Array<String>} texts - Array of texts to embed
 * @returns {Promise<Array<Array>>} Array of embedding vectors
 */
async function generateBatchEmbeddings(texts) {
  try {
    if (USE_HUGGINGFACE) {
      // HuggingFace batch processing
      const embeddings = await Promise.all(
        texts.map((text) => generateHuggingFaceEmbedding(text))
      );
      return embeddings;
    } else {
      // Gemini batch processing (sequential for now)
      const embeddings = await Promise.all(
        texts.map((text) => generateGeminiEmbedding(text))
      );
      return embeddings;
    }
  } catch (error) {
    console.error("Batch embedding error:", error);
    throw new Error(`Failed to generate batch embeddings: ${error.message}`);
  }
}

/**
 * Calculate cosine similarity between two vectors
 * @param {Array} vecA - First vector
 * @param {Array} vecB - Second vector
 * @returns {Number} Similarity score (0-1)
 */
function cosineSimilarity(vecA, vecB) {
  if (vecA.length !== vecB.length) {
    throw new Error("Vectors must have the same length");
  }

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  normA = Math.sqrt(normA);
  normB = Math.sqrt(normB);

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dotProduct / (normA * normB);
}

/**
 * Generate embedding for a receipt object
 * @param {Object} receipt - Receipt document from MongoDB
 * @returns {Promise<Array>} Embedding vector
 */
async function generateReceiptEmbedding(receipt) {
  const searchableText = receipt.searchableText || receipt.generateSearchableText();
  return await generateEmbedding(searchableText);
}

/**
 * Test embedding service configuration
 * @returns {Promise<Boolean>} True if service is working
 */
async function testEmbeddingService() {
  try {
    const testText = "Test receipt from Starbucks for coffee, total $5.50";
    const embedding = await generateEmbedding(testText);

    if (!embedding || embedding.length === 0) {
      throw new Error("Generated embedding is empty");
    }

    console.log(`✅ Embedding service working (${USE_HUGGINGFACE ? "Hugging Face" : "Gemini"})`);
    console.log(`📊 Embedding dimensions: ${embedding.length}`);
    
    return true;
  } catch (error) {
    console.error("❌ Embedding service test failed:", error.message);
    return false;
  }
}

module.exports = {
  generateEmbedding,
  generateBatchEmbeddings,
  generateReceiptEmbedding,
  cosineSimilarity,
  testEmbeddingService,
};