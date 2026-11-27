/* 写作请求与书稿候选共用的协议。 */
(function (root) {
  'use strict';
  var OPEN = '<<<TO_BODY>>>';
  var CLOSE = '<<<END_TO_BODY>>>';
  var protocol = /^<<<(?:END_)?TO_BODY>>>\s*$/gm;
  var beginBody = /^(?:好的?[，,。！!]|当然[，,。！!]|没问题[，,。！!]|以下是|下面是|正文如下|(?:写作说明|修改说明|创作说明|题外话|备注)\s*[:：])/;
  var aside = /(?:如果你愿意[，,]?我(?:还)?可以|需要我继续(?:吗|[？?])|\/\s*以上是正文)/;

  function intent(choice, text) {
    if (choice === 'draft' || choice === 'discussion') return choice;
    var instruction = String(text || '').split(/\n\s*>/)[0];
    if (/先别写|先不写|不要(?:直接)?写正文|只(?:分析|讨论|评价|给建议|列提纲)|要不要.{0,8}续写/.test(instruction) ||
        /^(?:可以)?(?:帮我)?(?:分析|点评|讨论|评价|总结|归纳|梳理|检查|列(?:个)?(?:大纲|提纲))/.test(instruction.trim())) return 'discussion';
    return /(?:续写|接着写|继续写|写一段|写出|写成正文|起草|扩写|润色|改写|指定修改|压短(?:一点|一些)|给我一版正文)/.test(instruction)
      ? 'draft' : 'discussion';
  }

  function instruction(mode) {
    if (mode === 'discussion') return '本轮是讨论。直接回答当前问题，用简短的建议或分析。需要写作时先确认要写的片段。';
    return [
      '本轮交付可供作者入稿的小说正文候选。严格执行作者指定的场景、范围、视角和语言，意图已明确时直接作答。',
      '续写从已写正文的末尾接起，避免复述。修改时只交付作者要求修改的片段，保留未要求改变的事实与人物动机。',
      '未要求推进后续情节时，在当前动作或节拍结束。让人物动作、对话和叙述承担信息。',
      '第一行单独输出 '+OPEN+'，随后的行只写小说正文，结束时单独一行输出 '+CLOSE+'。',
      '若确需说明，请放在结束标记之后。正文标记内部只放可原样出版的文字。'
    ].join('\n');
  }

  function markers(text) {
    return Array.from(text.matchAll(protocol));
  }

  function plain(raw) {
    return String(raw || '').replace(/\r\n?/g, '\n').replace(protocol, '').trim();
  }

  function hasAside(body) {
    return body.split(/\n/).some(function (line) {
      var trimmed = line.trim();
      if (/^[「『“"‘]/.test(trimmed)) return false;
      return beginBody.test(trimmed) || aside.test(trimmed);
    });
  }

  function complete(mode, raw, finishReason) {
    var text = String(raw || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return { kind: 'empty', text: '', notes: '' };
    if (mode !== 'draft') return { kind: 'discussion', text: plain(text), notes: '' };
    var tokens = markers(text);
    if (tokens.length === 2 && tokens[0][0].trim() === OPEN && tokens[1][0].trim() === CLOSE) {
      var body = text.slice(tokens[0].index + tokens[0][0].length, tokens[1].index).trim();
      var notes = [text.slice(0, tokens[0].index).trim(), text.slice(tokens[1].index + tokens[1][0].length).trim()].filter(Boolean).join('\n\n');
      if (body && finishReason !== 'length' && !/^\s*```tws\s*$/m.test(body) && !hasAside(body)) {
        return { kind: 'candidate', text: body, notes: notes };
      }
    }
    return { kind: 'review', text: plain(text), notes: '' };
  }

  function kindOf(message) {
    if (!message || message.r !== 'ai' || message.stream) return 'pending';
    if (message.writing) return message.writing.kind;
    if (!message.c || /^\s*(?:\*{0,2}请求失败\*{0,2}[:：]|（已停止）|（空响应）)/.test(message.c)) return 'error';
    return 'legacy';
  }

  function chapterContext(chapter, limit) {
    if (!chapter) return '';
    var raw = String(chapter.content || '');
    var tail = raw.slice(-(limit || 4000));
    var title = String(chapter.title || '未命名章节');
    return '【已绑定的写作目标】\n章节：'+title+
      (tail ? '\n以下是该章已经写下的文字（节选自末尾）：\n'+JSON.stringify(tail) : '\n该章还没有正文。');
  }

  function id() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  }

  root.TWSWriting = { intent: intent, instruction: instruction, complete: complete, plain: plain, kindOf: kindOf, chapterContext: chapterContext, id: id };
})(typeof window === 'undefined' ? globalThis : window);
