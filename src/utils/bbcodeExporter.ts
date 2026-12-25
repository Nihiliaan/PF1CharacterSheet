import i18n from '../i18n/config';
import Handlebars from 'handlebars';
import { get } from 'lodash-es';
import { CharacterData, ATTRIBUTE_NAMES } from '../schema/types';
import { getExportValue } from './formatters';
import { getHandlerByPath } from '../schema/fieldRegistry';
import { getAttributeModifiers, calculateTotalCost, calculateTotalWeightNum, getComputedEncumbrance, getEncumbranceLevel, type EncumbranceLevel } from './calculations';
import {
  PFS_FACTIONS,
  calculateCompletedGoals,
  getDefaultGoalsForFaction,
  getFactionById,
  getFactionKeyById,
  getLocalizedFactionText
} from '../database/pfsFactions';
import { PfsGoalItem } from '../schema/types';
import handlers from '../schema/handlers';
import { injectPfsViewObject } from './pfsBbcodeHelper';
import { getStoredSettings } from '../contexts/SettingsContext';
import { resolveExportTemplate } from './templateResolver';

// 创建隔离的 Handlebars 实例
const hbs = Handlebars.create();

// 注册技能名辅助函数，处理 ID 到文本的转换
hbs.registerHelper('skillName', function (name: string | number) {
  if (typeof name === 'number') {
    return i18n.t(`editor.skills.names.${name}`);
  }
  return name;
});

/**
 * 辅助函数：根据路径安全从 SoA 取原始值
 */
function getValueFromSoA(rootStorage: any, logicalPath: string, propName: string): any {
  if (!rootStorage) return null;

  let currentPath = logicalPath || "";
  let currentProp = propName;

  while (currentProp.startsWith('../')) {
    currentProp = currentProp.substring(3);
    if (currentPath) {
      const parts = currentPath.split('.');
      const last = parts.pop();
      // 只有前面一层是具名属性（非纯数字）时才弹出属性名回到父对象
      if (last && /^\d+$/.test(last) && parts.length > 0 && !/^\d+$/.test(parts[parts.length - 1])) {
        parts.pop();
      }
      currentPath = parts.join('.');
    }
  }

  if (!currentPath) return rootStorage[currentProp];

  const parts = currentPath.split('.');
  const lastPart = parts[parts.length - 1];
  const isIndexed = /^\d+$/.test(lastPart);

  if (isIndexed) {
    const index = parseInt(parts.pop()!, 10);
    const parentPath = parts.join('.');
    const target = parentPath ? get(rootStorage, parentPath) : rootStorage;

    if (Array.isArray(target)) {
      return target[index] ? target[index][currentProp] : null;
    } else if (target && target[currentProp] && Array.isArray(target[currentProp])) {
      return target[currentProp][index];
    }
  } else {
    const target = get(rootStorage, currentPath);
    return target ? target[currentProp] : null;
  }
  return null;
}

// 1. 覆盖 {{#each}} 以支持 SoA 和路径追踪
hbs.registerHelper('each', function (this: any, context: any, options: Handlebars.HelperOptions) {
  if (!context) return options.inverse(this);

  let result = "";
  const data = Handlebars.createFrame(options.data);
  const contextPath = (context && typeof context === 'object') ? (context as any)._path : "";

  let currentNodePath = contextPath;
  if (!currentNodePath) {
    const parentPath = data.fullPath || "";
    const currentKey = (options as any).ids ? (options as any).ids[0] : "";
    const cleanKey = (currentKey === 'this' || currentKey === '.') ? '' : currentKey;
    currentNodePath = parentPath && cleanKey ? `${parentPath}.${cleanKey}` : (cleanKey || parentPath);
  }

  const keys = (typeof context === 'object' && !Array.isArray(context)) ? Object.keys(context) : [];
  // SoA 判定：包含数组属性的对象，且这些数组长度一致 (排除掉 notes, totalPoints 等非列表字段)
  const listKeys = keys.filter(k => Array.isArray(context[k]));
  const isSoA = !Array.isArray(context) && listKeys.length > 0;

  let length = 0;
  if (isSoA) {
    listKeys.forEach(k => {
      length = Math.max(length, context[k].length);
    });
  } else if (Array.isArray(context)) {
    length = context.length;
  }

  for (let i = 0; i < length; i++) {
    data.index = i;
    data.first = (i === 0);
    data.last = (i === length - 1);
    data.fullPath = currentNodePath ? `${currentNodePath}.${i}` : `${i}`;

    let rowData;
    if (isSoA) {
      rowData = {};
      // 这里的 rowData 包含所有字段，但列表字段取索引值
      keys.forEach(k => {
        rowData[k] = Array.isArray(context[k]) ? context[k][i] : context[k];
      });
    } else {
      rowData = context[i];
    }

    result += options.fn(rowData, { data });
  }
  return result;
});

// 2. 覆盖 {{#with}} 以追踪路径
hbs.registerHelper('with', function (this: any, context: any, options: Handlebars.HelperOptions) {
  if (!context || (typeof context === 'object' && Object.keys(context).length === 0)) {
    return options.inverse(this);
  }

  const data = Handlebars.createFrame(options.data);
  const contextPath = (context && typeof context === 'object') ? (context as any)._path : "";

  if (contextPath) {
    data.fullPath = contextPath;
  } else {
    const parentPath = data.fullPath || "";
    const currentKey = (options as any).ids ? (options as any).ids[0] : "";
    const cleanKey = (currentKey === 'this' || currentKey === '.') ? '' : currentKey;
    data.fullPath = parentPath && cleanKey ? `${parentPath}.${cleanKey}` : (cleanKey || parentPath);
  }

  return options.fn(context, { data });
});

// 3. 实现 {{raw "prop"}} 从原始存储取值
hbs.registerHelper('raw', function (propName: string, options: Handlebars.HelperOptions) {
  const fullPath = options.data.fullPath;
  const rootStorage = options.data.root._storage;
  return getValueFromSoA(rootStorage, fullPath, propName);
});

hbs.registerHelper('eq', (a, b) => a == b);
hbs.registerHelper('ne', (a, b) => a != b);
hbs.registerHelper('and', (a, b) => a && b);
hbs.registerHelper('or', (a, b) => a || b);
hbs.registerHelper('not', (a) => !a);

const convertMdLinks = (text: any) => {
  if (typeof text !== 'string') return text;
  return text.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '[url=$2]$1[/url]');
};

hbs.registerHelper('md2bb', function (this: any, context: any, options?: any) {
  const actualOptions = options || context;
  if (actualOptions && typeof actualOptions.fn === 'function') {
    const content = actualOptions.fn(this);
    return new Handlebars.SafeString(convertMdLinks(content));
  }
  return new Handlebars.SafeString(convertMdLinks(context));
});

/**
 * 将数据转换为仅包含显示值的视图对象
 */
export function buildViewObject(data: any, t: any, characterContext?: any): any {
  const computed = characterContext?.computed || characterContext;
  const context = {
    t,
    data,
    computed,
    modifiers: computed?.modifiers,
    character: characterContext
  };

  function processNode(val: any, path: string): any {
    if (val === null || val === undefined) return val;

    // 1. 优先判断当前路径注册的类型：如果注册了非容器的字段级 Handler，直接交由 getExportValue 计算
    const handler = path ? getHandlerByPath(path) : null;
    const isContainer = handler instanceof handlers.BaseTable || handler instanceof handlers.CompositeHandler;
    if (handler && !isContainer && (handler.isMulti || (!Array.isArray(val) && val?.constructor !== Object))) {
      return getExportValue(val, 'text', t, { path, context });
    }

    // 2. 通用类型兜底：处理未被字段级 Handler 拦截的列表结构
    if (Array.isArray(val)) {
      const result = (val.length > 0 && val[0]?.constructor === Object)
        ? val.map((item, i) => processNode(item, `${path}.${i}`))
        : val.map((item) => getExportValue(item, 'text', t, { path, context }));
      Object.defineProperty(result, '_path', { value: path, enumerable: false, configurable: true });
      return result;
    }

    if (val?.constructor === Object) {
      const keys = Object.keys(val);
      // SoA 判定：至少有两个属性值是数组且长度一致 (排除掉只有一个列表的情况)
      const listKeys = keys.filter(k => Array.isArray(val[k]));
      const isSoA = listKeys.length >= 2 && listKeys.every(k => val[k].length === val[listKeys[0]].length);

      if (isSoA) {
        const length = val[listKeys[0]].length;
        const result: any = { _path: path };
        // 复制非列表字段 (如 skills.notes)
        keys.forEach(k => {
          if (!Array.isArray(val[k])) result[k] = processNode(val[k], `${path}.${k}`);
          else result[k] = [];
        });

        for (let i = 0; i < length; i++) {
          const row: any = {};
          listKeys.forEach(k => row[k] = val[k][i]);

          listKeys.forEach(k => {
            const childPath = path ? `${path}.${k}` : k;
            result[k].push(getExportValue(val[k][i], 'text', t, {
              path: childPath,
              context: { ...context, row }
            }));
          });
        }
        Object.defineProperty(result, '_path', { value: path, enumerable: false, configurable: true });
        return result;
      }

      const result: any = {};
      for (const key in val) {
        const childPath = path ? `${path}.${key}` : key;
        result[key] = processNode(val[key], childPath);
      }
      Object.defineProperty(result, '_path', { value: path, enumerable: false, configurable: true });
      return result;
    }

    return getExportValue(val, 'text', t, { path, context });
  }

  const view = processNode(data, '');

  // 注入属性名称 (因为数据层没有存储固定名称)
  if (view.attributes) {
    view.attributes.name = ATTRIBUTE_NAMES.map((_, i) => t('editor.attributes.' + i));
  }

  // 注入计算属性
  if (view.equipment) {
    const totalWeightNum = calculateTotalWeightNum(data);
    const enc = getComputedEncumbrance(data);
    const encLevel = getEncumbranceLevel(totalWeightNum, enc);
    const encStatusFallback: Record<EncumbranceLevel, string> = {
      light: '轻载',
      medium: '中载',
      heavy: '重载',
      overload: '超载',
    };
    const encStatus = t(`editor.items.${encLevel}`, encStatusFallback[encLevel]);
    const encView: any = { ...enc, status: encStatus };
    Object.defineProperty(encView, 'toString', {
      value: () => encStatus,
      enumerable: false,
      configurable: true,
    });

    view.equipment.totalCost = calculateTotalCost(data);
    view.equipment.totalWeight = totalWeightNum.toFixed(1);
    view.equipment.encumbrance = encView;

    // 多件物品导出时显示总价和总重
    const settings = getStoredSettings();
    if (settings.export.showTotalForMultipleItems && data.equipment?.container && Array.isArray(view.equipment?.container)) {
      view.equipment.container.forEach((bag: any, bagIdx: number) => {
        const rawBag = data.equipment.container[bagIdx];
        if (!rawBag || !Array.isArray(rawBag.item)) return;
        const count = rawBag.item.length;
        for (let i = 0; i < count; i++) {
          const qty = parseInt(rawBag.quantity?.[i] as any, 10);
          if (qty > 1) {
            const rawCost = parseFloat(rawBag.cost?.[i] as any);
            if (!isNaN(rawCost) && rawCost > 0 && Array.isArray(bag.cost)) {
              const totalCost = parseFloat((rawCost * qty).toFixed(2));
              bag.cost[i] = handlers.CostHandler.formatDisplay(totalCost, { t });
            }
            const rawWeight = parseFloat(rawBag.weight?.[i] as any);
            if (!isNaN(rawWeight) && rawWeight > 0 && Array.isArray(bag.weight)) {
              const totalWeight = parseFloat((rawWeight * qty).toFixed(2));
              bag.weight[i] = handlers.WeightHandler.formatDisplay(totalWeight, { t });
            }
          }
        }
      });
    }
  }

  // 处理法术块 (注入虚拟 level 数组以支持 SoA 遍历)
  if (view.magicBlocks && Array.isArray(view.magicBlocks)) {
    view.magicBlocks.forEach((block: any, blockIdx: number) => {
      const rawBlock = data.magicBlocks[blockIdx] as any;
      if (!rawBlock) return;

      const rowCount = Math.max(
        Array.isArray(rawBlock.uses) ? rawBlock.uses.length : 0,
        Array.isArray(rawBlock.spells) ? rawBlock.spells.length : 0
      );

      // 类型 5 是类法术，其它通常是法术
      const isSpellBlock = rawBlock.type !== 5;
      
      if (isSpellBlock) {
        const spellType = typeof rawBlock.type === 'number' ? rawBlock.type : 0;
        const lowestLevel = handlers.SpellTypeHandler.lowestLevel[spellType] || 0;

        // 注入 level 数组 (法术从高环到低环，与 UI 保持一致)
        block.level = [];
        for (let i = 0; i < rowCount; i++) {
          const computedLevelNumber = rowCount - 1 - i + lowestLevel;
          block.level.push(t('editor.spells.computed_level', { n: computedLevelNumber }));
        }
      } else {
        // 类法术能力通常不分环位，或者 level 字段有其它用途
        block.level = Array(rowCount).fill('—');
      }
    });
  }

  if (view.basic) {
    view.name = view.basic.name;
    view.race = view.basic.race;
    view.languages = view.basic.languages;
    view.senses = view.basic.senses;
  }

  injectPfsViewObject(data, view, t);
  return view;
}

export function generateBBCode(data: CharacterData, template: string, t: any, characterContext?: any): string {
  try {
    const viewObject = buildViewObject(data, t, characterContext);
    Object.defineProperty(viewObject, '_storage', {
      value: data,
      enumerable: false,
      writable: true,
      configurable: true
    });
    const compile = hbs.compile(template, { noEscape: true });
    return compile(viewObject);
  } catch (error: any) {
    console.error('BBCode Export Error:', error);
    return `[color=red]导出错误: ${error.message}[/color]\n\n模板源码:\n${template}`;
  }
}

/**
 * 统一的人物卡 BBCode 输出核心业务函数
 * 所有复制到剪贴板、手动论坛同步、自动论坛同步业务必须唯一调用此函数获取人物卡 BBCode
 */
export function getCharacterBBCode(
  data: CharacterData,
  computed: any,
  t: any = ((k: string, d?: string) => d || k)
): string {
  const template = resolveExportTemplate(data);
  return generateBBCode(data, template, t, { computed, data });
}

/**
 * 针对论坛帖子标题/副标题模板进行 Handlebars 解析与数据填充
 * 注入当前角色卡全量视图数据，并额外提供 originalTitle 与 subject（原帖标题）上下文变量
 */
export function renderTitleTemplate(
  template: string,
  data: CharacterData,
  t: any,
  characterContext?: any,
  extraContext?: {
    originalTitle?: string;
    subject?: string;
    originalSubtitle?: string;
    description?: string;
    subtitle?: string;
  }
): string {
  if (!template || !template.trim()) return '';
  try {
    const viewObject = buildViewObject(data, t, characterContext);
    Object.defineProperty(viewObject, '_storage', {
      value: data,
      enumerable: false,
      writable: true,
      configurable: true
    });

    const orig = extraContext?.originalTitle || extraContext?.subject || '';
    viewObject.originalTitle = orig;
    viewObject.subject = orig;

    const origSub = extraContext?.originalSubtitle || extraContext?.description || extraContext?.subtitle || '';
    viewObject.originalSubtitle = origSub;
    viewObject.subtitle = origSub;
    viewObject.description = origSub;

    const compile = hbs.compile(template, { noEscape: true });
    const rendered = compile(viewObject).trim();
    // 自动剥离论坛标题中无法渲染的 Markdown 链接 [text](url) -> text
    return rendered.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  } catch (error: any) {
    // 输入中的不完整宏标签属于正常中间状态，不打印控制台噪音
    return '';
  }
}

export default generateBBCode;
