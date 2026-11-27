const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '../..');
const browserSource = file => fs.readFileSync(path.join(root, file), 'utf8');

function setup() {
  const contents = new Map();
  let blocked = false;
  const localStorage = {
    getItem(key) { return contents.get(key) ?? null; },
    setItem(key, value) {
      if (blocked) throw new Error('storage blocked');
      contents.set(key, value);
    }
  };
  const window = {};
  const context = vm.createContext({ window, localStorage, setTimeout() {}, console });
  for (const file of ['js/tws-writing.js', 'js/tws-data.js']) {
    vm.runInContext(browserSource(file), context, { filename: file });
  }
  return {
    writing: window.TWSWriting, data: window.TWS.data, localStorage,
    blockStorage(value) { blocked = value; }
  };
}

const body = text => '<<<TO_BODY>>>\n' + text + '\n<<<END_TO_BODY>>>';

test('writing modes distinguish drafting from critique and allow a manual override', () => {
  const { writing } = setup();
  assert.equal(writing.intent('auto', '续写一小段，保持她的视角'), 'draft');
  assert.equal(writing.intent('auto', '先别写，点评下怎么续写'), 'discussion');
  assert.equal(writing.intent('auto', '帮我分析这一段怎么改写'), 'discussion');
  assert.equal(writing.intent('discussion', '帮我续写'), 'discussion');
  assert.equal(writing.intent('draft', '短一点'), 'draft');
});

test('short narrative and real dialogue remain valid and notes outside the body stay separate', () => {
  const { writing } = setup();
  const prose = '「好的，我来开门。」\n她站了起来。';
  const response = writing.complete('draft', '开场提示\n' + body(prose) + '\n如果你愿意，我可以解释。');
  assert.equal(response.kind, 'candidate');
  assert.equal(response.text, prose);
  assert.match(response.notes, /开场提示[\s\S]*如果你愿意/);
  assert.equal(writing.complete('discussion', body(prose)).kind, 'discussion');
});

test('in-band asides, action blocks, duplicate markers and truncated drafts require review', () => {
  const { writing } = setup();
  for (const raw of [
    body('下面是你要的正文。\n她停在门口。'),
    body('她停在门口。如果你愿意，我可以继续。'),
    body('她停在门口。\n```tws\n{}\n```'),
    body('她停在门口。') + '\n' + body('另一个结果'),
    '<<<TO_BODY>>>\n她停在门口。',
    '她停在门口。\n写作说明：这版更紧凑。'
  ]) {
    assert.equal(writing.complete('draft', raw).kind, 'review');
  }
  assert.equal(writing.complete('draft', body('她停在门口。'), 'length').kind, 'review');
  assert.equal(writing.kindOf({ r: 'ai', stream: true, c: '正文' }), 'pending');
  assert.equal(writing.kindOf({ r: 'ai', c: '**请求失败**：HTTP 401' }), 'error');
});

function makeChapter(data) {
  const project = data.addProject('测试作品', '');
  const volume = data.addVolume(project.id, '卷一');
  const chapter = data.addChapter(volume.id, '章一');
  data.saveChapterContent(chapter.id, '作者的原稿。');
  return { chapter, target: { projectId: project.id, chapterId: chapter.id } };
}

test('one draft can only be applied once and undo preserves later handwritten text', () => {
  const { data } = setup();
  const { chapter, target } = makeChapter(data);
  assert.equal(data.appendWriting('draft-a', target, chapter.content, '候选正文。'), 'ok');
  assert.equal(data.appendWriting('draft-a', target, chapter.content, '候选正文。'), 'already');
  assert.equal(data.listVersions(chapter.id)[0].content, '作者的原稿。');
  data.saveChapterContent(chapter.id, chapter.content + '\n\n作者后来写的句子。');
  assert.equal(data.undoWriting('draft-a'), 'ok');
  assert.equal(chapter.content, '作者的原稿。\n\n作者后来写的句子。');
});

test('invalid scope and stale source cannot write and a blocked save rolls back all draft state', () => {
  const { data, blockStorage } = setup();
  const { chapter, target } = makeChapter(data);
  assert.equal(data.appendWriting('draft-b', { ...target, projectId: 'other' }, chapter.content, '新正文'), 'missing');
  assert.equal(data.appendWriting('draft-b', target, '旧版本', '新正文'), 'conflict');
  blockStorage(true);
  assert.equal(data.appendWriting('draft-b', target, chapter.content, '新正文'), 'storage');
  assert.equal(data.getChapter(chapter.id).content, '作者的原稿。');
  assert.equal(data.listVersions(chapter.id).length, 0);
  assert.equal(data.writingEdit('draft-b'), null);
});

test('selection replacement only touches the chosen region and can restore the original', () => {
  const { data } = setup();
  const { chapter, target } = makeChapter(data);
  assert.equal(data.replaceWriting('draft-edit', target, chapter.content, 3, 5, '修订'), 'ok');
  assert.equal(chapter.content, '作者的修订。');
  assert.equal(data.undoWriting('draft-edit'), 'ok');
  assert.equal(chapter.content, '作者的原稿。');
});
