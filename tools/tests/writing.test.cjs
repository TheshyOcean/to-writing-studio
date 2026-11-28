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
  const document = { readyState: 'loading', addEventListener() {} };
  const context = vm.createContext({ window, document, localStorage, setTimeout() {}, console });
  for (const file of ['js/tws-writing.js', 'js/tws-data.js', 'js/tws-flow.js']) {
    vm.runInContext(browserSource(file), context, { filename: file });
  }
  return {
    writing: window.TWSWriting, data: window.TWS.data, memory: window.TWS.memory,
    flow: window.TWS.flow, window, localStorage,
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
  assert.equal(writing.intent('auto', '继续'), 'discussion');
  assert.equal(writing.intent('auto', '继续', {}), 'draft');
  assert.equal(writing.intent('discussion', '继续', {}), 'discussion');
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

test('obvious decoder damage and run-on repetition are excluded, including old unmarked replies', () => {
  const { writing } = setup();
  const repeated = '门外的灯再次响了她把抽屉掩好以后站在雨里。'.repeat(4);
  assert.equal(writing.complete('draft', body(repeated)).kind, 'excluded');
  assert.equal(writing.complete('discussion', '门开了，出现�两个替代�字符。').kind, 'excluded');
  assert.equal(writing.kindOf({ r: 'ai', c: repeated }), 'excluded');
  assert.equal(writing.kindOf({ r: 'ai', c: '读得出来的字。', excluded: true, writing: { kind: 'discussion' } }), 'excluded');
  assert.equal(writing.complete('draft', body('窗沿下的蜃影一晃，她低声念了一遍同样的词。「回来，回来。」')).kind, 'candidate');
});

function makeChapter(data) {
  const project = data.addProject('测试作品', '');
  const volume = data.addVolume(project.id, '卷一');
  const chapter = data.addChapter(volume.id, '章一');
  data.saveChapterContent(chapter.id, '作者的原稿。');
  return { chapter, target: { projectId: project.id, chapterId: chapter.id } };
}

test('a new chapter carries earlier manuscript, eligible timeline events and open threads across volumes', () => {
  const { data, memory, localStorage } = setup();
  const { chapter: first, target } = makeChapter(data);
  const latest = data.addChapter(first.volumeId, '渡口');
  const filler = '灯火摇动。'.repeat(300);
  data.saveChapterContent(latest.id, '船票藏在蓝色信封。' + filler +
    '苏珂在这里认出旧徽章。' + filler.repeat(3) + '码头闸门从里面响了一声。');
  data.addChapter(first.volumeId, '空白章节');
  const volume = data.addVolume(target.projectId, '卷二');
  const current = data.addChapter(volume.id, '闸门');
  const future = data.addChapter(volume.id, '尾声');
  data.saveChapterContent(future.id, '后文秘密');
  const character = data.addCard(target.projectId, 'character', '苏珂');
  data.toggleCard(character.id);
  data.addEvent(target.projectId, latest.id, '午夜', '苏珂', '归还了渡口钥匙');
  data.addEvent(target.projectId, future.id, '翌日', '苏珂', '后文事件');
  data.addThread(target.projectId, '门票缺角', '月末才能揭晓', latest.id);
  const paid = data.addThread(target.projectId, '已揭晓秘密', '', latest.id);
  data.updateThread(paid.id, { status: 'done' });
  data.addThread(target.projectId, '后文伏笔', '', future.id);
  const other = data.addProject('另一部作品', '');
  data.addThread(other.id, '其他作品剧情', '');

  const read = () => memory.prompt(current, { draft: true, request: '继续写苏珂' });
  let result = read();
  for (const clue of ['作者的原稿', '船票藏在蓝色信封', '苏珂在这里认出旧徽章', '码头闸门从里面响', '归还了渡口钥匙', '门票缺角']) {
    assert.ok(result.includes(clue), clue);
  }
  assert.doesNotMatch(result, /后文秘密|后文事件|后文伏笔|已揭晓秘密|其他作品剧情|空白章节/);
  assert.ok(result.length < 6500);

  data.saveChapterContent(current.id, '她扶住门把。'.repeat(60));
  latest.sum = { text: '作者手写提要：她持有两张船票。', src: 'manual' };
  result = read();
  assert.match(result, /她持有两张船票[\s\S]*码头闸门从里面响/);
  localStorage.setItem('tws_memory', '0');
  assert.equal(read(), '');
});

test('AI summaries follow the exact manuscript version and respect a concurrent manual edit', async () => {
  const { data, flow, window } = setup();
  const { chapter } = makeChapter(data);
  let answer;
  window.__ENDF__ = { S: { apiKey: 'fixture', model: 'fixture' } };
  window.TWSApi = {
    isDeepSeek: () => false,
    post: () => new Promise(resolve => { answer = () => resolve({
      json: async () => ({ choices: [{ message: { content: '在漫长的夜晚，作者在手稿中写下了错过末班船的事情。' } }] })
    }); })
  };
  const initial = flow.summarize(chapter);
  answer();
  assert.notEqual(await initial, '');
  assert.equal(flow.sumState(chapter), 'ok');
  data.saveChapterContent(chapter.id, '作者的改稿。');
  assert.equal(flow.sumState(chapter), 'stale');

  const pending = flow.summarize(chapter);
  const manual = { text: '作者刚刚手写的摘要。', src: 'manual' };
  chapter.sum = manual;
  answer();
  assert.equal(await pending, '');
  assert.equal(chapter.sum, manual);
  assert.equal(flow.sumState(chapter), 'ok');
});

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
