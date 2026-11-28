/* 写作请求与书稿候选共用的协议。 */
(function (root) {
  'use strict';
  var OPEN = '<<<TO_BODY>>>';
  var CLOSE = '<<<END_TO_BODY>>>';
  var protocol = /^<<<(?:END_)?TO_BODY>>>\s*$/gm;
  var beginBody = /^(?:好的?[，,。！!]|当然[，,。！!]|没问题[，,。！!]|以下是|下面是|正文如下|(?:写作说明|修改说明|创作说明|题外话|备注)\s*[:：])/;
  var aside = /(?:如果你愿意[，,]?我(?:还)?可以|需要我继续(?:吗|[？?])|\/\s*以上是正文)/;

  function intent(choice, text, chapter) {
    if (choice === 'draft' || choice === 'discussion') return choice;
    var instruction = String(text || '').split(/\n\s*>/)[0];
    if (/先别写|先不写|不要(?:直接)?写正文|只(?:分析|讨论|评价|给建议|列提纲)|要不要.{0,8}续写/.test(instruction) ||
        /^(?:可以)?(?:帮我)?(?:分析|点评|讨论|评价|总结|归纳|梳理|检查|列(?:个)?(?:大纲|提纲))/.test(instruction.trim())) return 'discussion';
    if (chapter && /^(?:继续|接着|接下去|下一段|接着来)[吧。！!\s]*$/.test(instruction.trim())) return 'draft';
    return /(?:续写|接着写|继续写|写一段|写出|写成正文|起草|扩写|润色|改写|指定修改|压短(?:一点|一些)|给我一版正文)/.test(instruction)
      ? 'draft' : 'discussion';
  }

  function instruction(mode) {
    if (mode === 'discussion') return '本轮是讨论。直接回答当前问题，用简短的建议或分析。需要写作时先确认要写的片段。';
    return [
      '本轮交付可供作者入稿的小说正文候选。严格执行作者指定的场景、范围、视角和语言，意图已明确时直接作答。',
      '续写从本章已写正文的末尾接起。新章还没有正文且作者未指定跳时或换场时，就从最近一章结尾尚未完成的动作、冲突或选择推进。',
      '前情摘要、书稿节选、时间线和伏笔是事实参考。对话里的旧草稿仅供参考，以已存正文和作者的明确要求为准。保持人物已掌握的信息、关系、位置和视角一致，避免重复已发生的情节，按原定时机揭晓伏笔。',
      '围绕人物当下的目标、阻力或选择写成具体场景，用行动、对白和感官细节推进。沿用已有书稿的语气和叙事节奏，正文采用小说段落。智能体与技能里的技术文档、分点或点评格式只用于对应任务。',
      '改写只处理作者指定的范围。未要求推进后续情节时，在当前动作或节拍结束。',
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

  function isDamaged(value) {
    var text = String(value || '');
    if ((text.match(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]/g) || []).length >= 2) return true;
    var loop = /(.{16,80})\1{3}/s;
    return loop.test(text.slice(0, 4000)) || (text.length > 4000 && loop.test(text.slice(-4000)));
  }

  function complete(mode, raw, finishReason) {
    var text = String(raw || '').replace(/\r\n?/g, '\n').trim();
    if (!text) return { kind: 'empty', text: '', notes: '' };
    if (isDamaged(text)) return { kind: 'excluded', text: plain(text), notes: '' };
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
    if (message.excluded) return 'excluded';
    var kind = message.writing && message.writing.kind;
    if ((!kind || ['candidate', 'discussion', 'review'].indexOf(kind) >= 0) && isDamaged(message.c)) return 'excluded';
    if (kind) return kind;
    if (!message.c || /^\s*(?:\*{0,2}请求失败\*{0,2}[:：]|（已停止）|（空响应）)/.test(message.c)) return 'error';
    return 'legacy';
  }

  function chapterContext(chapter, limit) {
    if (!chapter) return '';
    var raw = String(chapter.content || '').trim();
    var tail = raw.slice(-(limit || 4000));
    var title = String(chapter.title || '未命名章节');
    return '【已绑定的写作目标】\n章节：'+title+
      (tail ? '\n以下是该章已经写下的文字（节选自末尾）：\n'+JSON.stringify(tail) : '\n该章还没有正文。按作者要求和最近一章已存书稿的结尾建立开场。');
  }

  function id() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  }

  root.TWSWriting = { intent: intent, instruction: instruction, complete: complete, plain: plain, kindOf: kindOf, chapterContext: chapterContext, id: id };
})(typeof window === 'undefined' ? globalThis : window);
