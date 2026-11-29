const fs = require('fs');
const content = fs.readFileSync('Frontend/src/components/Exit/exitData.js', 'utf8');

function extractArray(name) {
  const match = content.match(new RegExp(`export const ${name} = (\\[[\\s\\S]*?\\n\\]);`));
  if (match) {
    try {
      const arr = eval(match[1]);
      return arr;
    } catch (e) {
      return 'eval failed: ' + e.message;
    }
  }
  return 'not found';
}

['SAMPLE_RESIGNATIONS', 'SAMPLE_NOTICES', 'SAMPLE_NO_DUES', 'SAMPLE_FNF', 'SAMPLE_DOCUMENTS', 'SAMPLE_TERMINATIONS'].forEach(k => {
  const arr = extractArray(k);
  console.log(k, Array.isArray(arr) ? arr.length : arr);
  if (Array.isArray(arr) && arr[0]) {
    console.log(' ', k, 'first:', arr[0].employee || arr[0].id);
  }
});
