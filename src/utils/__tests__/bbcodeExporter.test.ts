import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import {
  generateBBCode,
  renderTitleTemplate,
  buildViewObject,
  getCharacterBBCode,
} from '../bbcodeExporter';
import { setTemplateCacheProvider } from '../templateResolver';
import { DEFAULT_DATA, DEFAULT_BBCODE_TEMPLATE } from '../../constants';
import i18n from '../../i18n/config';
import type { CharacterData } from '../../schema/types';

// 使用生产同款 i18n 实例，固定中文以保证断言稳定
const t = i18n.t as any;
const asData = (o: any): CharacterData => o as unknown as CharacterData;

beforeAll(() => {
  i18n.changeLanguage('zh');
});

beforeEach(() => {
  localStorage.clear();
});

describe('generateBBCode - 模板渲染基础', () => {
  it('with 块 + 标量字段', () => {
    const data = asData({ basic: { name: '艾莉丝', race: '精灵' } });
    expect(generateBBCode(data, '{{#with basic}}{{name}}|{{race}}{{/with}}', t)).toBe('艾莉丝|精灵');
  });

  it('数字字段经 Handler 格式化（年龄 → "25岁"）', () => {
    const data = asData({ basic: { age: 25 } });
    expect(generateBBCode(data, '{{basic.age}}', t)).toBe('25岁');
  });

  it('空值渲染为空串（不出现 "undefined"/"null"）', () => {
    const data = asData({ basic: { name: '' } });
    expect(generateBBCode(data, '[{{basic.name}}]', t)).toBe('[]');
    expect(generateBBCode(asData({}), '{{basic.name}}', t)).toBe('');
  });

  it('SoA 结构可用 each 遍历（攻击表示例）', () => {
    const data = asData({
      attacks: { melee: { name: ['长剑', '匕首'], attack: ['+5', '+3'], damage: ['1d8+2', '1d4+1'] } },
    });
    const out = generateBBCode(data, '{{#each attacks.melee}}[{{name}}/{{attack}}/{{damage}}]{{/each}}', t);
    expect(out).toBe('[长剑/+5/1d8+2][匕首/+3/1d4+1]');
  });

  it('md2bb 助手：Markdown 链接转 BBCode url 标签', () => {
    const data = asData({});
    expect(generateBBCode(data, '{{#md2bb}}看[文档](http://x.com)这里{{/md2bb}}', t)).toBe(
      '看[url=http://x.com]文档[/url]这里'
    );
  });

  it('eq 助手可在子表达式中使用', () => {
    const data = asData({ basic: { name: '艾莉丝' } });
    expect(generateBBCode(data, '{{#if (eq basic.name "艾莉丝")}}Y{{else}}N{{/if}}', t)).toBe('Y');
    expect(generateBBCode(data, '{{#if (eq basic.name "别人")}}Y{{else}}N{{/if}}', t)).toBe('N');
  });

  it('模板编译错误时返回错误标记而非抛出异常', () => {
    const data = asData({ basic: { name: 'X' } });
    const out = generateBBCode(data, '{{#with basic}}未闭合', t);
    expect(out).toContain('导出错误');
    expect(out).toContain('[color=red]');
  });
});

describe('generateBBCode - 计算属性注入', () => {
  const data = asData({
    attributes: { final: [10, 10, 10, 10, 10, 10] },
    equipment: {
      container: [{ item: ['长剑'], cost: ['15'], quantity: ['2'], weight: ['3'] }],
      currency: { gp: '10', coinWeight: '5' },
      encumbranceMultiplier: '1',
    },
  });

  it('总资产 = 装备 cost×qty + 钱币', () => {
    expect(generateBBCode(data, '{{equipment.totalCost}}', t)).toBe('40');
  });

  it('总重量保留一位小数', () => {
    // 5 (钱币) + 3×2 = 11
    expect(generateBBCode(data, '{{equipment.totalWeight}}', t)).toBe('11.0');
  });

  it('负重阈值（力量 10：轻 33 / 中 66 / 重 100）', () => {
    expect(generateBBCode(data, '{{equipment.encumbrance.light}}/{{equipment.encumbrance.medium}}/{{equipment.encumbrance.heavy}}', t)).toBe('33/66/100');
  });

  it('负重状态文本（status 与直接引用 {{equipment.encumbrance}} 均输出对应等级）', () => {
    const makeWithWeight = (coinWeight: number) => asData({
      attributes: { final: [14, 10, 10, 10, 10, 10] }, // 58/116/175
      equipment: { container: [], currency: { coinWeight }, encumbranceMultiplier: 1, encumbranceStrBonus: 0 },
    });
    const cases: Array<[number, string]> = [
      [58, '轻载'],
      [111.5, '中载'],
      [175, '重载'],
      [176, '超载'],
    ];
    for (const [w, expected] of cases) {
      expect(generateBBCode(makeWithWeight(w), '{{equipment.encumbrance.status}}|{{equipment.encumbrance}}', t)).toBe(`${expected}|${expected}`);
    }
  });

  it('默认模板输出格式：总负重 中载 111.5lbs 58/116/175', () => {
    const charData = asData({
      ...DEFAULT_DATA,
      attributes: { ...(DEFAULT_DATA as any).attributes, final: [14, 10, 10, 10, 10, 10] },
      equipment: {
        ...DEFAULT_DATA.equipment,
        container: [{ id: 'bag-1', name: '身上', ignoreWeight: false, ignoreCost: false, item: ['装备'], quantity: [1], cost: [0], weight: [111.5], notes: [''] }],
        currency: { pp: 0, gp: 0, sp: 0, cp: 0, coinWeight: 0 },
        encumbranceMultiplier: 1,
        encumbranceStrBonus: 0,
      },
    });
    expect(generateBBCode(charData, DEFAULT_BBCODE_TEMPLATE, t)).toContain('总负重 中载 111.5lbs 58/116/175');
  });
});

describe('buildViewObject', () => {
  it('注入顶层快捷字段 name/race/languages/senses 与属性名数组', () => {
    const data = asData({
      basic: { name: '艾莉丝', race: '精灵', languages: ['通用语'], senses: ['黑暗视觉'] },
      attributes: { final: [10, 10, 10, 10, 10, 10] },
    });
    const view = buildViewObject(data, t);
    expect(view.name).toBe('艾莉丝');
    expect(view.race).toBe('精灵');
    expect(view.languages).toEqual(['通用语']);
    expect(view.attributes.name).toHaveLength(6);
  });
});

describe('renderTitleTemplate', () => {
  const data = asData({ basic: { name: '艾莉丝' } });

  it('空模板返回空串', () => {
    expect(renderTitleTemplate('', data, t)).toBe('');
    expect(renderTitleTemplate('   ', data, t)).toBe('');
  });

  it('originalTitle 上下文注入', () => {
    const out = renderTitleTemplate('{{basic.name}} - {{originalTitle}}', data, t, undefined, {
      originalTitle: '招募',
    });
    expect(out).toBe('艾莉丝 - 招募');
  });

  it('剥离标题中无法渲染的 Markdown 链接', () => {
    expect(renderTitleTemplate('链接[点我](http://a.b)完', data, t)).toBe('链接点我完');
  });

  it('渲染异常时静默返回空串', () => {
    expect(renderTitleTemplate('{{#with basic}}坏', data, t)).toBe('');
  });
});

describe('getCharacterBBCode - 完整导出管线', () => {
  const data = asData({
    ...DEFAULT_DATA,
    basic: { ...(DEFAULT_DATA as any).basic, name: '测试角色甲' },
  });

  it('默认模板冒烟测试：包含角色名且无导出错误', () => {
    const out = getCharacterBBCode(data, {} as any);
    expect(out).toContain('测试角色甲');
    expect(out).not.toContain('导出错误');
  });

  it('回退链第 1 级：人物卡绑定的模板优先生效', () => {
    setTemplateCacheProvider(() => new Map([['tpl-a', '绑定={{basic.name}}']]));
    expect(getCharacterBBCode(asData({ ...data, exportTemplateId: 'tpl-a' }), {} as any)).toBe('绑定=测试角色甲');
  });

  it('回退链第 2 级：绑定 id 失效时退回系统设置指定的模板', () => {
    setTemplateCacheProvider(() => new Map([['tpl-b', '设置={{basic.name}}']]));
    localStorage.setItem('pf1_user_settings', JSON.stringify({
      export: { defaultTemplateId: 'tpl-b' },
    }));
    expect(getCharacterBBCode(asData({ ...data, exportTemplateId: 'tpl-gone' }), {} as any)).toBe('设置=测试角色甲');
  });

  it('回退链第 3 级：绑定与系统设置均失效时退回内置默认模板', () => {
    setTemplateCacheProvider(() => new Map([['tpl-a', '绑定={{basic.name}}']]));
    expect(getCharacterBBCode(asData({ ...data, exportTemplateId: 'tpl-gone' }), {} as any)).toContain('测试角色甲');
  });
});

describe('PFS 特殊福利 boxes（CheckGroup 打包整数解码）', () => {
  // 打包规则 CheckGroupInput: (max << 8) | checked —— 低字节已勾选，高字节总格数
  const data = asData({
    pfs: {
      playerNumber: '12345',
      boons: {
        uses: [(5 << 8) | 2, 0, (3 << 8) | 3],
        name: ['五格福利', '无格福利', '用尽福利'],
        desc: ['描述甲', '描述乙', '描述丙'],
        sheetNo: [1, 2, 3],
      },
    },
  });
  const tpl = '{{#each pfs.boons}}[{{boxes}}/{{name}}]{{/each}}';

  it('已用 ☒ 前置、剩余 ☐ 后置；无格显示 —；用尽全 ☒', () => {
    const out = generateBBCode(data, tpl, t);
    expect(out).toBe('[☒☒☐☐☐/五格福利][—/无格福利][☒☒☒/用尽福利]');
  });
});
