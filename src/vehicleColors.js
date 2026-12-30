export const COLOR_ROLE_IDS = ['paint', 'rim', 'caliper'];

// 配色与 https://lanrenwanji.github.io/car3d-native/ 的「外观」设置一致：
// 车漆 / 轮毂 / 卡钳都有原车颜色、预设色球和自定义 HSL。
export const COLOR_PALETTES = {
  paint: {
    label: '车漆',
    options: [
      { id: 'model', name: '原车颜色' },
      { id: 'red', name: '赤焰红', color: '#9a0c13', metal: 0.3, rough: 0.34 },
      { id: 'white', name: '珍珠白', color: '#e6e4df', metal: 0.12, rough: 0.3 },
      { id: 'black', name: '午夜黑', color: '#0f1013', metal: 0.5, rough: 0.28 },
      { id: 'blue', name: '电光蓝', color: '#1a44c4', metal: 0.45, rough: 0.3 },
      { id: 'green', name: '极光绿', color: '#13705a', metal: 0.45, rough: 0.3 },
      { id: 'orange', name: '落日橙', color: '#e0571a', metal: 0.25, rough: 0.32 },
      { id: 'custom', name: '自定义', metal: 0.3, rough: 0.32 },
    ],
  },
  rim: {
    label: '轮毂',
    options: [
      { id: 'model', name: '原车颜色' },
      { id: 'silver', name: '亮银', color: '#d9dce1', metal: 1, rough: 0.22 },
      { id: 'black', name: '亮黑', color: '#1a1b1e', metal: 0.7, rough: 0.25 },
      { id: 'gold', name: '香槟金', color: '#c9a96a', metal: 1, rough: 0.28 },
      { id: 'gun', name: '枪灰', color: '#5a5f67', metal: 0.9, rough: 0.3 },
      { id: 'custom', name: '自定义', metal: 0.9, rough: 0.25 },
    ],
  },
  caliper: {
    label: '卡钳',
    options: [
      { id: 'model', name: '原车颜色' },
      { id: 'red', name: '红', color: '#c8141b' },
      { id: 'yellow', name: '黄', color: '#e8b20e' },
      { id: 'blue', name: '蓝', color: '#1f5fd6' },
      { id: 'black', name: '黑', color: '#1a1a1c' },
      { id: 'custom', name: '自定义' },
    ],
  },
};

// 车漆质感与 car3d-native Settings.java 的 FINISH 表逐项一致：
// { metal, rough, coat, ccr, iri, thickLo, thickHi, flake }
export const PAINT_FINISHES = [
  { id: 'preset', name: '原厂', metal: null, rough: null, coat: null, ccr: null, iri: 0, thick: [250, 900], flake: 0 },
  { id: 'gloss', name: '亮面', metal: 0.15, rough: 0.28, coat: 1, ccr: 0.03, iri: 0, thick: [250, 900], flake: 0 },
  { id: 'metal', name: '金属', metal: 0.62, rough: 0.3, coat: 1, ccr: 0.03, iri: 0, thick: [250, 900], flake: 0.08 },
  { id: 'pearl', name: '珠光', metal: 0.22, rough: 0.24, coat: 1, ccr: 0.03, iri: 0.8, thick: [120, 380], flake: 0.05 },
  { id: 'satin', name: '缎面', metal: 0.35, rough: 0.46, coat: 0.4, ccr: 0.35, iri: 0, thick: [250, 900], flake: 0.04 },
  { id: 'matte', name: '哑光', metal: 0.08, rough: 0.72, coat: 0, ccr: 0.03, iri: 0, thick: [250, 900], flake: 0 },
  { id: 'frost', name: '磨砂金属', metal: 0.78, rough: 0.52, coat: 0, ccr: 0.03, iri: 0, thick: [250, 900], flake: 0.06 },
  { id: 'candy', name: '糖果', metal: 0.5, rough: 0.14, coat: 1, ccr: 0.03, iri: 0, thick: [250, 900], flake: 0.06 },
  { id: 'chrome', name: '电镀', metal: 1, rough: 0.06, coat: 1, ccr: 0.03, iri: 0, thick: [250, 900], flake: 0 },
  { id: 'flip', name: '变色龙', metal: 0.55, rough: 0.24, coat: 1, ccr: 0.03, iri: 1, thick: [250, 900], flake: 0.06 },
];

export function paintFinishOf(value) {
  return PAINT_FINISHES.find((item) => item.id === value) || PAINT_FINISHES[0];
}

export const COLOR_DEFAULT_CUSTOM = {
  paint: '#3a7bd5',
  rim: '#b8bcc4',
  caliper: '#2bb673',
};

export function normalizeHexColor(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : null;
}

export function hexToHsl(hex) {
  const color = normalizeHexColor(hex) || '#000000';
  const r = parseInt(color.slice(1, 3), 16) / 255;
  const g = parseInt(color.slice(3, 5), 16) / 255;
  const b = parseInt(color.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function hslToHex(h, sat, l) {
  const s = sat / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = light - c / 2;
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${rgb.map((v) => {
    const n = Math.round((v + m) * 255);
    return (n < 16 ? '0' : '') + n.toString(16);
  }).join('')}`;
}

/** glTF baseColorFactor 用线性色，网页里的预设色是 sRGB 十六进制。 */
export function hexToLinearRgb(hex) {
  const color = normalizeHexColor(hex);
  if (!color) return null;
  return [1, 3, 5].map((offset) => {
    const value = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
}

export function defaultVehicleColors(detected = {}) {
  const result = { finish: 'preset' };
  for (const role of COLOR_ROLE_IDS) {
    result[role] = {
      choice: 'model',
      custom: COLOR_DEFAULT_CUSTOM[role],
      materials: [...new Set((detected[role] || []).filter(Number.isInteger))],
    };
  }
  return result;
}

export function sanitizeVehicleColors(raw, validMaterials = [], fallback = null) {
  const available = new Set(validMaterials);
  const result = { finish: PAINT_FINISHES.some((item) => item.id === raw?.finish) ? raw.finish : 'preset' };
  for (const role of COLOR_ROLE_IDS) {
    const palette = COLOR_PALETTES[role].options;
    const entry = raw && typeof raw === 'object' && raw[role] && typeof raw[role] === 'object' ? raw[role] : {};
    const choice = palette.some((option) => option.id === entry.choice) ? entry.choice : 'model';
    const custom = normalizeHexColor(entry.custom) || COLOR_DEFAULT_CUSTOM[role];
    let materials;
    if (Array.isArray(entry.materials)) {
      materials = [...new Set(entry.materials.filter((index) => Number.isInteger(index) && (available.size === 0 || available.has(index))))];
    } else {
      materials = [...new Set((fallback?.[role]?.materials || []).filter((index) => Number.isInteger(index) && (available.size === 0 || available.has(index))))];
    }
    result[role] = { choice, custom, materials };
  }
  return result;
}

export function resolveVehicleColors(colors) {
  const finish = paintFinishOf(colors?.finish);
  const result = { finish: finish.id };
  for (const role of COLOR_ROLE_IDS) {
    const state = colors?.[role] || {};
    const options = COLOR_PALETTES[role].options;
    const option = options.find((item) => item.id === state.choice) || options[0];
    const custom = normalizeHexColor(state.custom) || COLOR_DEFAULT_CUSTOM[role];
    let color = null;
    let metal;
    let rough;
    if (option.id === 'custom') {
      color = custom;
      metal = option.metal;
      rough = option.rough;
    } else if (option.id !== 'model') {
      color = option.color;
      metal = option.metal;
      rough = option.rough;
    }
    // 车漆质感覆盖油漆的金属度 / 粗糙度，并附带 clearcoat / iridescence 参数
    if (role === 'paint' && finish.id !== 'preset') {
      metal = finish.metal;
      rough = finish.rough;
    }
    result[role] = {
      color,
      metal,
      rough,
      materials: [...new Set((Array.isArray(state.materials) ? state.materials : []).filter(Number.isInteger))],
      ...(role === 'paint' ? { finish: { ...finish } } : {}),
    };
  }
  return result;
}

function resolvedRole(role, state) {
  // 调用方可能传原始选择状态 { choice, custom, materials }，
  // 也可能传 resolveVehicleColors() 之后的结果 { color, metal, rough, materials, finish }。
  if (state && typeof state === 'object' && !('choice' in state) && ('color' in state)) {
    return {
      color: normalizeHexColor(state.color),
      metal: state.metal,
      rough: state.rough,
      finish: state.finish,
      materials: [...new Set((Array.isArray(state.materials) ? state.materials : []).filter(Number.isInteger))],
    };
  }
  return resolveVehicleColors({ [role]: state })[role];
}

export function applyVehicleColorsToJson(json, colors) {
  if (!json?.materials || !colors) return;
  for (const role of ['paint', 'rim', 'caliper']) {
    const rule = resolvedRole(role, colors[role]);
    if (!rule?.color || !rule.materials.length) continue;
    const rgb = hexToLinearRgb(rule.color);
    if (!rgb) continue;
    for (const materialIndex of rule.materials) {
      const material = json.materials[materialIndex];
      if (!material) continue;
      const pbr = material.pbrMetallicRoughness || (material.pbrMetallicRoughness = {});
      const alpha = Array.isArray(pbr.baseColorFactor) ? (pbr.baseColorFactor[3] ?? 1) : 1;
      pbr.baseColorFactor = [rgb[0], rgb[1], rgb[2], alpha];
      // 车漆换色和 3D 车况一样用纯色车漆，不再乘原来的底色贴图；轮毂 / 卡钳保留原贴图叠加颜色
      if (role === 'paint') delete pbr.baseColorTexture;
      if (Number.isFinite(rule.metal)) pbr.metallicFactor = rule.metal;
      if (Number.isFinite(rule.rough)) pbr.roughnessFactor = rule.rough;
      if (role === 'paint') {
        const finish = paintFinishOf(colors?.paint?.finish?.id || colors?.finish);
        if (finish.id !== 'preset') {
          pbr.metallicFactor = finish.metal;
          pbr.roughnessFactor = finish.rough;
          material.extensions = {
            ...(material.extensions || {}),
            KHR_materials_clearcoat: {
              clearcoatFactor: finish.coat,
              clearcoatRoughnessFactor: finish.ccr,
            },
            KHR_materials_iridescence: {
              iridescenceFactor: finish.iri,
              iridescenceIor: 1.8,
              iridescenceThicknessMinimum: finish.thick[0],
              iridescenceThicknessMaximum: finish.thick[1],
            },
          };
          material.extras = { ...(material.extras || {}), vehicleFinish: finish.id, vehicleFlake: finish.flake };
          json.extensionsUsed = [...new Set([
            ...(json.extensionsUsed || []),
            'KHR_materials_clearcoat',
            'KHR_materials_iridescence',
          ])];
        }
      }
    }
  }
}

/** 按材质名自动认出车漆 / 轮毂 / 卡钳，认不出车漆时用面积最大的不透明材质兜底。 */
export function detectVehicleColorMaterials(submeshes = []) {
  const list = Array.isArray(submeshes) ? submeshes : [];
  const pick = (include, exclude) => list
    .filter((item) => include.test(String(item.name || '')) && !(exclude && exclude.test(String(item.name || ''))))
    .map((item) => item.materialIndex);
  const paint = pick(
    /(?:^|[_\-\s])(?:paint|carpaint|body|car[_\-\s]?body)(?:$|[_\-\s\d])|车漆|车身/i,
    /glass|window|rim|wheel|tire|tyre|caliper|brake|light|lamp|interior|seat|shadow/i,
  );
  if (!paint.length) {
    const candidate = list
      .filter((item) => item.alphaMode === 'OPAQUE' && !/glass|window|rim|wheel|tire|tyre|caliper|brake|light|lamp|shadow|under|chassis/i.test(String(item.name || '')))
      .sort((a, b) => (b.triangles || 0) - (a.triangles || 0))[0];
    if (candidate) paint.push(candidate.materialIndex);
  }
  const rim = pick(
    /(?:^|[_\-\s])(?:rim|rims|wheel|wheels)(?:$|[_\-\s\d])|轮毂/i,
    /tire|tyre|轮胎|brake|caliper/i,
  );
  const caliper = pick(
    /(?:^|[_\-\s])(?:caliper|calipers|brake|brakes)(?:$|[_\-\s\d])|卡钳/i,
    /tire|tyre|轮胎/i,
  );
  return {
    finish: 'preset',
    paint: [...new Set(paint)],
    rim: [...new Set(rim)],
    caliper: [...new Set(caliper)],
  };
}
