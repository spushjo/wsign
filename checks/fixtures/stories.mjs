// node checks/fixtures/stories.mjs: writes checks/stories.json, the list of stories the build must have, from baseline/.
import fs from 'node:fs';
import path from 'node:path';
import { BASELINE, ROOT, SCREENS, TOKENS_STORY, WIDTHS, screenStoryId, storyId } from '../config.mjs';
import { allRecords, contexts, loadRecord, restingState } from '../lib/baseline.mjs';
import { sha256 } from '../lib/integrity.mjs';

const rows = allRecords().map((r) => {
  const rec = loadRecord(r.id);
  const rest = rec.action ? restingState(r.component, r.variant, r.state) : null;
  const click = contexts().states[r.id]?.click;
  return {
    story: storyId(r.component, r.variant, r.state), record: `baseline/components/${r.id}`,
    widths: WIDTHS.filter((w) => rec.captures.some((c) => c.width === w)),
    // What the page shows when it is opened, and what the checks then do to it.
    renders: rec.action ? (rest ? `baseline/components/${r.component}/${r.variant}/${rest}` : `baseline/components/${r.id}, before it has focus`) : `baseline/components/${r.id}`,
    ...(rec.action && { then: click ? 'click' : rec.action, on: rec.target ?? ':root' }),
  };
});
const stories = [
  { story: TOKENS_STORY, renders: 'anything visible' },
  ...SCREENS.map((s) => ({ story: screenStoryId(s), record: `baseline/screens/${s}-*`, widths: WIDTHS, renders: `checks/fixtures/screens/${s}-<width>.html` })),
  ...rows,
];
if (new Set(stories.map((s) => s.story)).size !== stories.length) throw new Error('two records share a story ID');
const manifestSha256 = sha256(fs.readFileSync(path.join(BASELINE, 'manifest.json')));
fs.writeFileSync(path.join(ROOT, 'checks', 'stories.json'), `{\n "manifestSha256": "${manifestSha256}",\n "stories": [\n${stories.map((s) => `  ${JSON.stringify(s)}`).join(',\n')}\n ]\n}\n`);
console.log(`${stories.length} stories`);
