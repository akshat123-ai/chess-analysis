const fs = require('fs');
const readline = require('readline');

async function processLineByLine() {
  const fileStream = fs.createReadStream('C:\\Users\\Administrator\\.gemini\\antigravity-ide\\brain\\e1bd5e37-4a83-4a90-b626-206d0c076f45\\.system_generated\\logs\\transcript.jsonl');

  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      const obj = JSON.parse(line);
      if (obj.type === 'USER_INPUT' && obj.content && obj.content.includes('Prompt 3')) {
        console.log('--- USER MESSAGE ---');
        console.log(obj.content);
        console.log('--------------------');
      }
    } catch (e) {}
  }
}

processLineByLine();
