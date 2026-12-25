import { getFactionIdByKey } from '../database/pfsFactions';
import { DEFAULT_DATA } from '../constants';

/**
 * 数据版本迁移与默认值合并工具
 * 核心逻辑：旧数据 -> 迁移规则 -> 与默认模板递归合并 -> 完整合规角色卡数据
 */
export const CURRENT_SCHEMA_VERSION = 1;

export const dataMigration = {
  CURRENT_SCHEMA_VERSION,

  /**
   * 迁移旧版本的数据结构到当前最新版本（版本链流水线）
   */
  migrate(data: any): any {
    if (typeof data !== 'object' || data === null) return data;

    // 纯函数化：深拷贝输入，避免迁移过程中突变调用方的原始数据
    let current = JSON.parse(JSON.stringify(data));
    const version = typeof current.schemaVersion === 'number' ? current.schemaVersion : 0;

    // 阶段 0 -> 1: 历史无版本号启发式数据迁移
    if (version < 1) {
      current = this._migrateV0ToV1(current);
      current.schemaVersion = 1;
    }

    return current;
  },

  _migrateV0ToV1(data: any): any {
    const migrated = { ...data };

    // 1. 战斗战技与防御 (Combat Maneuvers & Defenses)
    if (migrated.combatTable && !migrated.combatManeuver) {
      migrated.combatManeuver = {
        bab: migrated.combatTable.bab || 0,
        cmb: migrated.combatTable.cmb || 0,
        cmd: migrated.combatTable.cmd || 10,
        notes: migrated.combatManeuverNotes || ''
      };
      delete migrated.combatTable;
      delete migrated.combatManeuverNotes;
    }

    if (migrated.defenses) {
      if (migrated.defenses.acTable && !migrated.defenses.armorClass) {
        migrated.defenses.armorClass = {
          ...migrated.defenses.acTable,
          notes: migrated.defenses.acNotes || ''
        };
        delete migrated.defenses.acTable;
        delete migrated.defenses.acNotes;
      }
      if (migrated.defenses.savesTable && !migrated.defenses.saves) {
        migrated.defenses.saves = {
          ...migrated.defenses.savesTable,
          notes: migrated.defenses.savesNotes || ''
        };
        delete migrated.defenses.savesTable;
        delete migrated.defenses.savesNotes;
      }
      // 弃用 defensiveAbilities 移至 specialDefenses
      if (migrated.defenses.defensiveAbilities) {
        migrated.defenses.specialDefenses = (migrated.defenses.specialDefenses || '') + 
          (migrated.defenses.specialDefenses ? ' ' : '') + migrated.defenses.defensiveAbilities;
        delete migrated.defenses.defensiveAbilities;
      }
    }

    // 2. 天赋职业 (Favored Class)
    if (typeof migrated.favoredClass === 'string') {
      migrated.favoredClass = {
        fc: migrated.favoredClass,
        fcb: migrated.favoredClassBonus || ''
      };
      delete migrated.favoredClassBonus;
    }

    // 3. 技能系统 (Skills - 迁移至统一结构)
    if (migrated.skills && migrated.skillsTotal !== undefined) {
      migrated.skills.totalPoints = migrated.skillsTotal;
      migrated.skills.acp = migrated.armorCheckPenalty || 0;
      migrated.skills.notes = migrated.skillsNotes || '';
      // 字段重命名：misc -> others
      if (migrated.skills.misc) {
        migrated.skills.others = migrated.skills.misc;
        delete migrated.skills.misc;
      }
      delete migrated.skillsTotal;
      delete migrated.armorCheckPenalty;
      delete migrated.skillsNotes;
    }

    // 4. 装备与资产 (Equipment SoA 扁平化迁移)
    if (!migrated.equipment && (migrated.equipmentBags || migrated.currency)) {
      migrated.equipment = {
        container: (migrated.equipmentBags || []).map((bag: any) => {
          const { items, ...rest } = bag;
          return {
            ...rest,
            // 拆解 items 嵌套对象到平铺并行数组
            item: items?.item || [],
            quantity: items?.quantity || [],
            cost: items?.cost || [],
            weight: items?.weight || [],
            notes: items?.notes || []
          };
        }),
        encumbranceMultiplier: migrated.encumbranceMultiplier ?? 1,
        encumbranceStrBonus: migrated.encumbranceStrBonus ?? 0,
        currency: migrated.currency || DEFAULT_DATA.equipment.currency,
        notes: migrated.equipmentNotes || ''
      };
      delete migrated.equipmentBags;
      delete migrated.encumbranceMultiplier;
      delete migrated.encumbranceStrBonus;
      delete migrated.equipmentNotes;
      delete migrated.currency;
    }

    // 5. 施法块 (Magic Blocks - 拆解 tableData 到平铺结构)
    if (Array.isArray(migrated.magicBlocks)) {
      migrated.magicBlocks = migrated.magicBlocks.map((block: any) => {
        if (block.tableData && block.type === 'spell') {
          const { tableData, ...rest } = block;
          return {
            ...rest,
            uses: tableData.uses || [],
            spells: tableData.spells || []
          };
        }
        return block;
      });
    }

    // 6. 攻击系统字段结构 (Attacks rename)
    if (migrated.attacks) {
      if (migrated.attacks.meleeAttacks && !migrated.attacks.melee) {
        migrated.attacks.melee = {
          ...migrated.attacks.meleeAttacks,
          touch: migrated.attacks.meleeAttacks.range || migrated.attacks.meleeAttacks.touch || []
        };
        delete migrated.attacks.meleeAttacks;
        // 如果旧数据里有 range 数组，也需要删掉以防干扰
        if (migrated.attacks.melee.range) delete migrated.attacks.melee.range;
      }
      if (migrated.attacks.rangedAttacks && !migrated.attacks.ranged) {
        migrated.attacks.ranged = migrated.attacks.rangedAttacks;
        delete migrated.attacks.rangedAttacks;
      }
    }

    // 7. 多选字段修复 (字符串兼容转换为数组)
    const ensureArray = (v: any) => {
      if (Array.isArray(v)) return v;
      if (typeof v === 'string') {
        const trimmed = v.trim();
        if (trimmed === '') return [];
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
          try { 
            const parsed = JSON.parse(trimmed);
            if (Array.isArray(parsed)) return parsed;
          } catch(e) { /* fallback */ }
        }
        return trimmed.split(',').map(s => s.trim()).filter(s => s !== '');
      }
      if (v === null || v === undefined) return [];
      return [v];
    };

    if (migrated.basic) {
      if (migrated.basic.senses !== undefined) migrated.basic.senses = ensureArray(migrated.basic.senses);
      if (migrated.basic.languages !== undefined) migrated.basic.languages = ensureArray(migrated.basic.languages);
    }
    if (migrated.favoredClass && migrated.favoredClass.fc !== undefined) {
      migrated.favoredClass.fc = ensureArray(migrated.favoredClass.fc);
    }

    // 8. PFS (Pathfinder Society) 模块数据迁移与格式兼容
    if (migrated.pfs) {
      // 兼容早期 playerNumber 与 characterNumber 的拆分
      if (typeof migrated.pfs.playerNumber === 'string' && migrated.pfs.playerNumber.includes('-')) {
        const [pNo, cNo] = migrated.pfs.playerNumber.split('-');
        migrated.pfs.playerNumber = (pNo || '').replace(/[^0-9]/g, '');
        if (!migrated.pfs.characterNumber) {
          migrated.pfs.characterNumber = (cNo || '').replace(/[^0-9]/g, '');
        }
      }
      if (migrated.pfs.playerNumber) {
        migrated.pfs.playerNumber = String(migrated.pfs.playerNumber).replace(/[^0-9]/g, '');
      }
      if (migrated.pfs.characterNumber) {
        migrated.pfs.characterNumber = String(migrated.pfs.characterNumber).replace(/[^0-9]/g, '');
      }

      // 兼容 faction 整数枚举转换
      if (typeof migrated.pfs.faction === 'string') {
        const fid = getFactionIdByKey(migrated.pfs.faction);
        migrated.pfs.faction = fid || 1;
      } else if (typeof migrated.pfs.faction !== 'number') {
        migrated.pfs.faction = 1;
      }

      // 兼容 goals 的 checkedCount
      if (Array.isArray(migrated.pfs.goals)) {
        migrated.pfs.goals = migrated.pfs.goals.map((g: any) => {
          if (typeof g.checkedCount !== 'number') {
            const checksCount = Array.isArray(g.checks) ? g.checks.filter(Boolean).length : 0;
            return {
              id: g.id,
              checkedCount: checksCount,
              maxChecks: g.maxChecks || 1
            };
          }
          return g;
        });
      } else {
        migrated.pfs.goals = [];
      }

      // 兼容 boons 结构：丢弃测试阶段的 maxUses 冗余字段，保持纯净 SoA
      if (!migrated.pfs.boons) {
        migrated.pfs.boons = { uses: [], name: [], desc: [], sheetNo: [] };
      } else {
        const oldB = migrated.pfs.boons;
        const len = (oldB.name || oldB.desc || oldB.source || oldB.uses || oldB.sheetNo || []).length;
        migrated.pfs.boons = {
          uses: Array.isArray(oldB.uses) 
            ? oldB.uses.map((u: any) => typeof u === 'number' ? u : (parseInt(u, 10) || 0))
            : new Array(len).fill(0),
          name: Array.isArray(oldB.name) ? oldB.name : new Array(len).fill(''),
          desc: Array.isArray(oldB.desc) ? oldB.desc : new Array(len).fill(''),
          sheetNo: Array.isArray(oldB.sheetNo)
            ? oldB.sheetNo.map((s: any) => typeof s === 'number' ? s : (parseInt(s, 10) || 1))
            : (Array.isArray(oldB.source) ? oldB.source.map((s: any) => parseInt(s, 10) || 1) : new Array(len).fill(1))
        };
      }

      // 兼容 chronicles (记录单) 结构
      if (migrated.pfs.chronicles) {
        const oldC = migrated.pfs.chronicles;
        const len = (oldC.date || oldC.scenario || oldC.sheetNo || []).length;
        migrated.pfs.chronicles = {
          date: Array.isArray(oldC.date) ? oldC.date : new Array(len).fill(''),
          scenario: Array.isArray(oldC.scenario) ? oldC.scenario : new Array(len).fill(''),
          gm: Array.isArray(oldC.gm) ? oldC.gm : new Array(len).fill(''),
          event: Array.isArray(oldC.event) ? oldC.event : new Array(len).fill(''),
          faction: Array.isArray(oldC.faction) 
            ? oldC.faction.map((f: any) => typeof f === 'number' ? f : (typeof f === 'string' ? getFactionIdByKey(f) : 1)) 
            : new Array(len).fill(migrated.pfs.faction || 1),
          prestige: Array.isArray(oldC.prestige) ? oldC.prestige : new Array(len).fill(0),
          notes: Array.isArray(oldC.notes) ? oldC.notes : new Array(len).fill(''),
          link: Array.isArray(oldC.link) ? oldC.link : new Array(len).fill('')
        };
      } else {
        migrated.pfs.chronicles = {
          date: [],
          scenario: [],
          gm: [],
          event: [],
          faction: [],
          prestige: [],
          notes: [],
          link: []
        };
      }
    }

    // 9. 论坛跨站同步楼层绑定 (forumBindings 归一化为 ForumBindingItem 结构)
    if (!Array.isArray(migrated.forumBindings)) {
      migrated.forumBindings = [];
    } else {
      migrated.forumBindings = migrated.forumBindings
        .map((b: any) => {
          if (typeof b === 'number') {
            return { msgId: b, titleTemplate: '', subtitleTemplate: '' };
          }
          if (b && typeof b === 'object') {
            const num = typeof b.msgId === 'number' ? b.msgId : parseInt(String(b.msgId || '').replace(/[^0-9]/g, ''), 10);
            return {
              msgId: num,
              titleTemplate: typeof b.titleTemplate === 'string' ? b.titleTemplate : '',
              subtitleTemplate: typeof b.subtitleTemplate === 'string' ? b.subtitleTemplate : ''
            };
          }
          const parsed = parseInt(String(b || '').replace(/[^0-9]/g, ''), 10);
          return { msgId: parsed, titleTemplate: '', subtitleTemplate: '' };
        })
        .filter((item: any) => typeof item.msgId === 'number' && !isNaN(item.msgId) && item.msgId > 0);
    }

    // 10. 论坛跨站同步标题模板
    if (typeof migrated.forumTitleTemplate !== 'string') {
      migrated.forumTitleTemplate = '';
    }

    return migrated;
  },

  /**
   * 递归地将数据与默认模板合并，确保所有必要字段均存在
   * 优化设计：分离迁移逻辑与合并逻辑，避免递归中的重复计算
   */
  mergeWithDefault(data: any, defaults: any = DEFAULT_DATA): any {
    // 1. 仅在顶层执行一次迁移
    const migrated = this.migrate(data);
    
    // 2. 使用内部递归进行深度合并
    return this._deepMerge(migrated, defaults);
  },

  /**
   * 内部深度合并函数
   */
  _deepMerge(target: any, source: any): any {
    if (!target || typeof target !== 'object') {
      return JSON.parse(JSON.stringify(source));
    }

    // 纯函数化：深拷贝目标，避免结果与输入 target / 默认模板 source 共享嵌套引用
    const result = JSON.parse(JSON.stringify(target));
    for (const key in source) {
      const sourceVal = source[key];
      const targetVal = target[key];

      if (sourceVal?.constructor === Object) {
        result[key] = this._deepMerge(targetVal, sourceVal);
      } else if (targetVal === undefined) {
        // 仅在目标值不存在时使用默认值（深拷贝，防止共享默认模板的数组/对象引用）
        result[key] = typeof sourceVal === 'object' && sourceVal !== null
          ? JSON.parse(JSON.stringify(sourceVal))
          : sourceVal;
      }
    }
    return result;
  }
};
