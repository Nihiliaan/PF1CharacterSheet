import { get } from 'lodash-es';
import handlers from './handlers';

const {
  TextHandler, SkillNameHandler, IntegerHandler, PosIntHandler, NonNegativeIntHandler, BonusHandler, LevelHandler,
  FloatHandler, BoolHandler, ClassSkillHandler, SkillAttributeHandler, QuantityHandler,
  CostHandler, WeightHandler, CritRangeHandler, CritMultiplierHandler,
  DistanceHandler, AbilityTypeHandler, SpellTypeHandler, CompositeHandler,
  DailyUsesHandler, AgeHandler, HeightHandler, DateHandler,
  // 业务表格 Handler
  AttributesTableHandler, MeleeAttackTableHandler, RangedAttackTableHandler, DefensesTableHandler,
  SavesTableHandler, SkillsTableHandler, SimpleListHandler,
  BackgroundTraitsTableHandler, ClassFeaturesTableHandler, FeatsTableHandler,
  SpellTableHandler, MagicBlocksHandler, EquipmentItemsHandler, PfsBoonsTableHandler, PfsChroniclesTableHandler, PfsFactionHandler, LinkHandler, CheckGroupHandler, HalfIntHandler,
  // 复合业务 Handler
  BasicInfoHandler, CombatInfoHandler, CurrencyHandler
} = handlers;

/**
 * 角色数据导航原型树 (Character Prototype Tree)
 * 核心职责：将平面的 CharacterData 路径映射到复杂的业务逻辑 Handler
 * 必须与 DEFAULT_DATA 的物理结构 100% 对齐
 */
export const CharacterPrototype: any = {
  // 0. 元数据
  id: TextHandler,
  folderId: TextHandler,
  ownerId: TextHandler,
  targetId: TextHandler,
  forumBindings: SimpleListHandler,
  forumTitleTemplate: TextHandler,

  // 1. 基础信息
  basic: {
    handler: BasicInfoHandler,
    name: TextHandler,
    classes: TextHandler,
    alignment: handlers.AlignmentHandler,
    size: handlers.SizeHandler,
    gender: handlers.GenderHandler,
    race: handlers.RaceHandler,
    type: handlers.CreatureTypeHandler,
    subtype: handlers.CreatureSubtypeHandler,
    age: AgeHandler,
    height: HeightHandler,
    weight: WeightHandler,
    speed: {
      land: DistanceHandler,
      fly: DistanceHandler,
      maneuverability: handlers.ManeuverabilityHandler,
      swim: DistanceHandler,
      climb: DistanceHandler,
      burrow: DistanceHandler
    },
    senses: handlers.SensesHandler,
    initiative: BonusHandler,
    perception: BonusHandler,
    languages: handlers.LanguagesHandler,
    deity: handlers.DeityHandler,
    avatars: {
      url: TextHandler,
      note: TextHandler
    }
  },

  story: TextHandler,

  // 2. 核心属性
  attributes: {
    handler: AttributesTableHandler,
    final: IntegerHandler,
    modifier: BonusHandler,
    source: TextHandler,
    status: TextHandler
  },

  // 3. 战斗统计 (User structure: combatManeuver)
  combatManeuver: {
    handler: CombatInfoHandler,
    bab: BonusHandler,
    cmb: BonusHandler,
    cmd: IntegerHandler,
    notes: TextHandler
  },

  // 4. 攻击系统
  attacks: {
    handler: CompositeHandler,
    melee: {
      handler: MeleeAttackTableHandler,
      weapon: TextHandler,
      hit: BonusHandler,
      damage: TextHandler,
      critRange: CritRangeHandler,
      critMultiplier: CritMultiplierHandler,
      touch: DistanceHandler,
      damageType: handlers.DamageTypeHandler,
      special: TextHandler
    },
    ranged: {
      handler: RangedAttackTableHandler,
      weapon: TextHandler,
      hit: BonusHandler,
      damage: TextHandler,
      critRange: CritRangeHandler,
      critMultiplier: CritMultiplierHandler,
      range: DistanceHandler,
      damageType: handlers.DamageTypeHandler,
      special: TextHandler
    },
    specialAttacks: TextHandler
  },

  // 5. 防御系统
  defenses: {
    handler: CompositeHandler,
    hp: PosIntHandler,
    hd: TextHandler,
    armorClass: {
      handler: DefensesTableHandler,
      ac: IntegerHandler,
      source: TextHandler,
      flatFooted: IntegerHandler,
      touch: IntegerHandler,
      notes: TextHandler
    },
    saves: {
      handler: SavesTableHandler,
      fort: BonusHandler,
      ref: BonusHandler,
      will: BonusHandler,
      notes: TextHandler
    },
    specialDefenses: TextHandler
  },

  // 6. 特性与专长
  racialTraits: {
    handler: SimpleListHandler,
    name: TextHandler,
    desc: TextHandler,
    SQshow: BoolHandler
  },
  backgroundTraits: {
    handler: BackgroundTraitsTableHandler,
    name: TextHandler,
    type: handlers.TraitTypeHandler,
    desc: TextHandler,
    SQshow: BoolHandler
  },
  favoredClass: {
    fc: handlers.FavoredClassHandler,
    fcb: TextHandler
  },
  classFeatures: {
    handler: ClassFeaturesTableHandler,
    level: LevelHandler,
    name: TextHandler,
    type: AbilityTypeHandler,
    desc: TextHandler,
    SQshow: BoolHandler
  },
  feats: {
    handler: FeatsTableHandler,
    level: LevelHandler,
    source: TextHandler,
    name: TextHandler,
    type: handlers.FeatTypeHandler,
    desc: TextHandler
  },

  // 7. 技能 (User structure: skills)
  skills: {
    handler: SkillsTableHandler,
    name: SkillNameHandler,
    category: IntegerHandler,
    total: BonusHandler,
    rank: LevelHandler,
    cs: ClassSkillHandler,
    ability: SkillAttributeHandler,
    others: TextHandler,
    special: TextHandler,
    totalPoints: handlers.SkillTotalPointsHandler,
    acp: handlers.ACPHandler,
    notes: TextHandler
  },

  // 8. 装备与资产 (User structure: equipment)
  equipment: {
    container: {
      handler: new handlers.BaseTable({ ...EquipmentItemsHandler, view: 'EquipmentBags' }),
      name: TextHandler,
      ignoreWeight: BoolHandler,
      ignoreCost: BoolHandler,
      // 物品平铺
      item: TextHandler,
      quantity: QuantityHandler,
      cost: CostHandler,
      weight: WeightHandler,
      notes: TextHandler
    },
    encumbranceMultiplier: FloatHandler,
    encumbranceStrBonus: IntegerHandler,
    currency: {
      handler: CurrencyHandler,
      pp: NonNegativeIntHandler,
      gp: NonNegativeIntHandler,
      sp: NonNegativeIntHandler,
      cp: NonNegativeIntHandler,
      coinWeight: WeightHandler
    },
    notes: TextHandler
  },

  // 9. 施法系统 (Uses/Spells 平铺)
  magicBlocks: {
    handler: new handlers.BaseTable({ ...MagicBlocksHandler, view: 'MagicBlocks' }),
    title: TextHandler,
    type: SpellTypeHandler,
    casterLevel: LevelHandler,
    concentration: BonusHandler,
    uses: DailyUsesHandler, // 现在在 block 级别平铺
    spells: TextHandler, // 现在在 block 级别平铺
    notes: TextHandler
  },

  additionalData: {
    handler: new handlers.BaseTable({ view: 'AdditionalData' }),
    title: TextHandler,
    content: TextHandler,
    url: TextHandler,
    caption: TextHandler,
  },

  pfs: {
    playerNumber: PosIntHandler,
    characterNumber: PosIntHandler,
    faction: PfsFactionHandler,
    xp: HalfIntHandler,
    fame: HalfIntHandler,
    prestige: HalfIntHandler,
    goals: SimpleListHandler,
    boons: {
      handler: PfsBoonsTableHandler,
      uses: CheckGroupHandler,
      name: TextHandler,
      desc: TextHandler,
      sheetNo: PosIntHandler
    },
    chronicles: {
      handler: PfsChroniclesTableHandler,
      date: DateHandler,
      scenario: TextHandler,
      gm: TextHandler,
      event: TextHandler,
      faction: PfsFactionHandler,
      prestige: HalfIntHandler,
      notes: TextHandler,
      link: LinkHandler
    }
  }
};

/**
 * 路径归一化寻址器
 */
export function getHandlerByPath(path: string): any {
  try {
    if (!path) return null;

    const normalizedPath = path
      .replace(/\[\d+\]/g, '')
      .replace(/\.\d+(\.|$)/g, (match) => match.endsWith('.') ? '.' : '');

    const node = get(CharacterPrototype, normalizedPath);
    return node?.handler ?? node ?? null;
  } catch (e) {
    console.error(`[Schema ERROR] Fatal error resolving path: "${path}"`, e);
    return null;
  }
}
