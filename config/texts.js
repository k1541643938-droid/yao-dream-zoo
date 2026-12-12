/**
 * 全局中文文案、零食篮、昼夜/天气选项与 5/5 VIP 写给 Yao 的浪漫隐藏彩蛋寄语
 * 所有文案集中管理，方便随时个性化定制。
 */

export const SITE_TEXTS = {
  appTitle: 'Yao 的专属梦幻动物园',
  loadingSubtitle: '正在唤醒秘密花园里的小园长 Yao、5 只毛孩子与 30 种童话小动物…',
  enterBtn: '✨ 推开大门，进入 Yao 的动物园 ✨',
  polaroidWatermarkTitle: 'Yao 的专属梦幻动物园',
  polaroidWatermarkSub: 'Dream Zoo for Yao · 治愈时光纪念',
};

export const SNACKS = [
  { id: 'fish', name: '小鱼干', icon: '🐟', color: 0xe6a15c, shape: 'fish', desc: '咪咪和小黑最爱脆香小鱼干' },
  { id: 'catstrip', name: '猫条', icon: '🍡', color: 0xf48fb1, shape: 'tube', desc: '让每一只小猫咪瞬间心动的终极法宝' },
  { id: 'bone', name: '肉骨头', icon: '🦴', color: 0xfff3d6, shape: 'bone', desc: '豆豆、小胆和大胆狂摇尾巴的大骨头' },
  { id: 'bamboo', name: '鲜竹笋', icon: '🎋', color: 0x7cb342, shape: 'bamboo', desc: '大熊猫和羊驼都超爱' },
  { id: 'carrot', name: '胡萝卜', icon: '🥕', color: 0xff8a3d, shape: 'carrot', desc: '兔子长颈鹿斑马心头好' },
  { id: 'orange', name: '小橘子', icon: '🍊', color: 0xffa726, shape: 'orange', desc: '水豚头顶同款甜橘子' },
  { id: 'icefish', name: '冰块小鱼', icon: '🧊', color: 0x81d4fa, shape: 'ice', desc: '企鹅北极熊的清凉美味' },
];

export const TIME_PRESETS = [
  { id: 'morning', label: '🌅 清晨', desc: '柔光微露与晨雾' },
  { id: 'afternoon', label: '☀️ 晴朗午后', desc: '吉卜力暖阳与白云' },
  { id: 'sunset', label: '🌇 粉紫日落', desc: '浪漫霞光与晚风' },
  { id: 'night', label: '🌌 星空夜晚', desc: '暖灯萤火虫与极光' },
];

export const WEATHER_PRESETS = [
  { id: 'clear', label: '🌤️ 晴空万里' },
  { id: 'sakura', label: '🌸 浪漫樱花雨' },
  { id: 'rain', label: '🌧️ 温柔细雨' },
  { id: 'snow', label: '❄️ 童话飘雪' },
];

export const VIEW_MODES = [
  { id: 'orbit', label: '🕊️ 上帝视角' },
  { id: 'train', label: '🚂 观光小火车' },
  { id: 'walk', label: '🚶 自由散步' },
];

/**
 * 夜晚许愿孔明灯写给 Yao 的 5 条温柔祝福轮换文案
 */
export const WISH_LANTERN_BLESSINGS = [
  '🏮 愿 Yao 岁岁平安，永远被爱和毛孩子包围 ✨',
  '🏮 愿 Yao 每天都有晒不完的暖阳与甜甜好心情 💛',
  '🏮 愿秘密花园里的 5 只小可爱，永远守护最温柔的 Yao 🐾',
  '🏮 愿 Yao 所求皆如愿，所行皆坦途，闪闪发光 ✨',
  '🏮 愿这盏飞向星空的许愿灯，带走 Yao 的一切小烦恼 🌌',
];

/**
 * 集齐全部 5 只 VIP 毛孩子互动打卡后触发的写给 Yao 的专属浪漫彩蛋弹窗
 * 可自由修改每一句寄语！
 */
export const SECRET_CELEBRATION = {
  badge: '🎉 全员打卡达成 · 5 / 5 VIP 毛孩子 · 致最爱的 Yao',
  title: '亲爱的 Yao，这座专属梦幻动物园永远只为你开放 💛',
  paragraphs: [
    '恭喜小园长 Yao 集齐了秘密花园里全部 5 只毛孩子的满满爱意！暖烟灰棕的金瞳小甜心咪咪永远守在你脚边踩奶，粘人的小黑见面就为你翻肚皮开呼噜发动机，穿着小白袜的豆豆哒哒哒紧跟着你的小猪棉拖鞋，霸气又害羞的小胆在雪地里露出小米牙等你握手，头顶落满雪花的大胆也一直大声守护着这里。',
    '不管生活里遇到什么小烦恼，只要推开这扇秘密花园的大门，阳光永远暖呼呼的，水豚永远稳稳顶着小橘子，极光会在夜空里悄然点亮，而你永远是这里被所有小可爱偏爱着、捧在手心里的小园长。',
    '愿最可爱的 Yao 每天都能像穿着软糯粉红珊瑚绒窝在暖阳里一样自在开心，被无穷无尽的温柔、好运与偏爱环绕 ✨',
  ],
  signature: '—— 永远偏爱 Yao 的专属饲养员 🐾💗',
  closeBtn: '收下这份心动，继续和毛孩子们玩 💗',
};
