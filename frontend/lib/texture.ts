/**
 * 食材质地枚举值 → 中文显示标签。
 *
 * 后端 `Texture` 枚举(`backend/app/models/enums.py`)存的是英文值
 * (`puree/mash/coarse/chunk`),中文只写在注释里;`recipe_summary` 返回
 * `r.texture.value`,所以 API 响应里是英文。这里做前端显示映射,把英文枚举
 * 值转成中文妈妈用户看的标签。
 *
 * - 已知值 → 对应中文。
 * - `null/undefined` → `null`(调用处 `pick.texture &&` 已做空值守卫)。
 * - 未知值(后端未来新增的枚举)原样返回,避免静默吞掉 —— 宁可显示一个待
 *   翻译的英文词,也不要假装没有质地。
 */
const TEXTURE_LABELS: Record<string, string> = {
  puree: "泥",
  mash: "糊",
  coarse: "粗颗粒",
  chunk: "小块",
};

export function textureLabel(
  texture: string | null | undefined,
): string | null {
  if (texture == null) return null;
  return TEXTURE_LABELS[texture] ?? texture;
}
