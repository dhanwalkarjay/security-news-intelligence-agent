const { ChatGroq } = require("@langchain/groq");

const model = new ChatGroq({
  apiKey: process.env.GROQ_API_KEY,
  model: process.env.GROQ_MODEL || "llama-3.1-8b-instant",
  temperature: 0.2,
  maxTokens: 650,
});

async function callGroq(prompt) {
  try {
    console.log("Sending prompt to Groq via LangChain...");
    console.log("Prompt length:", prompt.length);

    const response = await model.invoke([
      {
        role: "system",
        content:
          "You are a cybersecurity news intelligence analyst.",
      },
      {
        role: "user",
        content: prompt,
      },
    ]);

    console.log("Groq response received");

    return response.content;
  } catch (error) {
    console.error("Groq API error:", error);
    throw error;
  }
}

module.exports = { callGroq };
