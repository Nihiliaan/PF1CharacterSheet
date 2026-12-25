export type { User as FirebaseUser } from 'firebase/auth';

export interface FolderMetadata {
  id: string;
  name: string;
  ownerId: string;
  parentId: string | null;
  createdAt: any;
  updatedAt: any;
}

export type InputType = 'text' | 'float' | 'quantity' | 'select' | 'datalist' | 'int' | 'posInt' | 'checkbox' | 'bonus' | 'level' | 'distance' | 'attributeIndex' | 'cost' | 'weight' | 'markdown' | 'dailyUses' | 'link' | 'date' | 'pfsFaction' | 'checkGroup' | 'halfInt';

export interface Column {
  key: string;
  label: string;
  width?: string;
  type?: InputType;
  optionIndices?: number[];
  displayFormatter?: (v: string, isFocused: boolean) => string;
  hideRightBorder?: boolean;
  className?: string;
  align?: 'left' | 'center' | 'right';
};

export interface DynamicTableProps {
  columns?: Column[];
  data: Record<string, any>;
  originalData?: Record<string, any>;
  onChange: (data: Record<string, any>) => void;
  onColumnsChange?: (columns: Column[]) => void;
  newItemGenerator?: () => Record<string, any>;
  fixedRows?: boolean;
  readonlyColumns?: string[];
  rowDraggable?: boolean;
  rowActionMode?: 'drag' | 'delete';
  onRowActionModeToggle?: () => void;
  /** dnd-kit 行排序：拖拽结束时按物理索引提交（from/to 均为原物理索引） */
  onRowReorder?: (from: number, to: number) => void;
  readOnly?: boolean;
  path?: string;
  showAll?: boolean;
  minWidth?: string;
  enableSQShow?: boolean;
}

/**
 * HTML5 原生行级拖拽三件套。
 * 仅限未迁移 dnd-kit、自持 DOM 绑定的表格组件（当前唯一消费者：SkillsTable）使用；
 * DynamicTable 已不再绑定这些行级事件，故不纳入其 props 类型（结构性杜绝死接线）。
 */
export interface Html5RowDragProps {
  onRowDragStart?: (index: number, e: any) => void;
  onRowDragOver?: (index: number, e: any) => void;
  onRowDrop?: (index: number, e: any) => void;
}

export interface SingleRowTableProps {
  columns?: Column[];
  data: Record<string, any>;
  originalData?: Record<string, any>;
  onChange: (data: Record<string, any>) => void;
  readonlyColumns?: string[];
  readOnly?: boolean;
  path?: string;
  minWidth?: string;
}

export interface AttributesSoA {
  final: number[];
  modifier: number[];
  source: string[];
  status: string[];
}

export interface CombatData {
  bab: number;
  cmb: number;
  cmd: number;
  notes: string;
}

export interface MeleeAttacksSoA {
  weapon: string[];
  hit: number[];
  damage: string[];
  critRange: number[];
  critMultiplier: number[];
  touch: number[]; // Renamed from range
  damageType: string[];
  special: string[];
}

export interface RangedAttacksSoA {
  weapon: string[];
  hit: number[];
  damage: string[];
  critRange: number[];
  critMultiplier: number[];
  range: number[];
  damageType: string[];
  special: string[];
}

export interface ACData {
  ac: number;
  source: string;
  flatFooted: number;
  touch: number;
  notes: string;
}

export interface SavesData {
  fort: number;
  ref: number;
  will: number;
  notes: string;
}

export interface TraitsSoA {
  name: string[];
  desc: string[];
  SQshow?: boolean[];
}

export interface BackgroundTraitsSoA {
  name: string[];
  type: string[];
  desc: string[];
  SQshow?: boolean[];
}

export interface ClassFeaturesSoA {
  level: number[];
  name: string[];
  type: number[]; // 0:—, 1:Sp, 2:Su, 3:Ex
  desc: string[];
  SQshow?: boolean[];
}

export interface FeatsSoA {
  level: number[];
  source: string[];
  name: string[];
  type: string[];
  desc: string[];
}

export interface SkillsData extends Record<string, any> {
  name: (number | string)[];
  total: number[];
  rank: number[];
  cs: boolean[];
  ability: number[];
  others: string[];
  special: string[];
  category: number[];
  totalPoints: number; // 对应 DEFAULT_DATA 中的 total (重命名以避开冲突)
  acp: number;
  notes: string;
}

export interface ContainerData {
  id: string;
  name: string;
  ignoreWeight: boolean;
  ignoreCost?: boolean;
  item: string[];
  quantity: number[];
  cost: number[];
  weight: number[];
  notes: string[];
}

export interface AvatarsSoA {
  url: string[];
  note: string[];
}

export interface CharacterDocument {
  id: string;
  name: string;
  data: CharacterData;
  ownerId: string;
  folderId: string | null;
  targetId?: string;
  isLink?: boolean;
  isTemplate?: boolean;
  updatedAt?: any;
  createdAt?: any;
}

export interface PfsGoalItem {
  id: string;
  checkedCount: number;
  maxChecks: number;
}

export interface PfsBoonsSoA {
  uses: number[];
  name: string[];
  desc: string[];
  sheetNo: number[];
}

export interface PfsChroniclesSoA {
  date: string[];
  scenario: string[];
  gm: string[];
  event: string[];
  faction: number[];
  prestige: number[];
  notes: string[];
  link: string[];
}

export interface PfsData {
  playerNumber: string;
  characterNumber: string;
  faction: number;
  xp: number;
  fame: number;
  prestige: number;
  goals: PfsGoalItem[];
  boons: PfsBoonsSoA;
  chronicles: PfsChroniclesSoA;
  factionBoonChecks?: Record<string, number>;
}

export interface ForumBindingItem {
  msgId: number;
  titleTemplate?: string;
  subtitleTemplate?: string;
  /** 最近一次定点同步成功的时间戳展示文本（仅作记录展示，同步过程状态为瞬时内存态） */
  lastSyncedAt?: string;
}

export type ForumBinding = number | ForumBindingItem;

export interface ForumPostBinding {
  msgId: number;
  title?: string;
  subtitle?: string;
  lastSyncedAt?: string;
  status?: 'idle' | 'syncing' | 'success' | 'error';
  errorMessage?: string;
}

export interface AdditionalBlock {
  id: string;
  type: 'text' | 'table' | 'image';
  title: string;
  content?: string;
  url?: string;
  caption?: string;
  columns?: Column[];
  tableData?: Record<string, any[]>;
}

export interface CharacterData {
  schemaVersion?: number;
  /** 人物卡绑定的 BBCode 导出模板 id（templates 集合）；导出时查证失败逐级回退 */
  exportTemplateId?: string;
  forumBindings?: ForumBinding[];
  forumTitleTemplate?: string;
  id?: string;
  folderId?: string | null;
  ownerId?: string;
  targetId?: string;
  isLink?: boolean;
  isTemplate?: boolean;
  content?: string;

  basic: {
    name: string;
    classes: string;
    alignment: number;
    size: number;
    gender: number;
    race: string;
    type: number;
    subtype: (number | string)[];
    age: number;
    height: number;
    weight: number;
    speed: {
      land: number;
      fly: number;
      maneuverability: number;
      swim: number;
      climb: number;
      burrow: number;
    };
    senses: (number | string)[];
    initiative: number;
    perception: number;
    languages: (number | string)[];
    deity: string;
    avatars: AvatarsSoA;
  };
  story: string;
  attributes: AttributesSoA;
  combatManeuver: CombatData;
  attacks: {
    melee: MeleeAttacksSoA;
    ranged: RangedAttacksSoA;
    specialAttacks: string;
  };
  defenses: {
    hp: number;
    hd: string;
    armorClass: ACData;
    saves: SavesData;
    specialDefenses: string;
  };
  racialTraits: TraitsSoA;
  backgroundTraits: BackgroundTraitsSoA;
  favoredClass: {
    fc: (number | string)[];
    fcb: string;
  };
  classFeatures: ClassFeaturesSoA;
  feats: FeatsSoA;
  magicBlocks: any[]; // 结构灵活
  skills: SkillsData;
  equipment: {
    container: ContainerData[];
    encumbranceMultiplier: number;
    encumbranceStrBonus: number;
    currency: {
      pp: number;
      gp: number;
      sp: number;
      cp: number;
      coinWeight: number;
    };
    notes: string;
  };
  additionalData: AdditionalBlock[];
  pfs?: PfsData;
}

export const ATTRIBUTE_NAMES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
