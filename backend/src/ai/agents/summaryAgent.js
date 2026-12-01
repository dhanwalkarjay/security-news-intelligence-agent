const { callGroq } = require("../crew");
const prompts = require("../prompts");

async function generateSummaries(content) {
  const [technical, beginner, advanced] = await Promise.all([
    callGroq(prompts.technicalPrompt(content)),
    callGroq(prompts.beginnerPrompt(content)),
    callGroq(prompts.advancedPrompt(content)),
  ]);

  return { technical, beginner, advanced };
}

module.exports = generateSummaries;
