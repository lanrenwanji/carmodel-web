// 导出高德 9.5 静态车标：把导出管线产出的 GLB 烘焙成单张图集 + carLogo.dat（gzip）。
// carLogo.dat 结构对齐高德 9.5 官方静态槽位：
//   628 字节头（fps/帧数/包围盒/4 骨骼/336 字节动画块）
//   + 顶点表（46 字节/顶点）+ uint16 索引 + 1 材质 + 1 贴图 PNG + 88 字节动作表。
import { MeshoptSimplifier } from 'meshoptimizer';
import JSZip from 'jszip';

const ATLAS_WIDTH = 1024;
const ATLAS_HEIGHT = 4096;
const MAX_VERTICES = 65535;
const HEADER_TEMPLATE = 'AADIQQEAAAAfsAbEmK8MQyPz58MdsAZE0rV3Q02MIkQEAAAAAACAPwAAAAAAAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAAAAAACAPwAAgD8AAAAAAAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAAIAAQADAC69OzMuvTuzAACAPwAAAAAAAIC/Ab07sy29OzMAAAAAAL07MwAAgL8vvTuzAAAAAAAAAAAAAAAAAAAAAAAAgD8uvTuzAACAvwC9OzMAAAAAAACAPy69O7PLrQknAAAAAAAAAAAAvTszAACAPwAAAAAAAAAAAAAAAAAAAAAAAIA/AQAAAAAAAAAAAAAAAAABAAIAAACAPwAAAAAAAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAAAAAACAPwAAgD8AAAAAAAAAAH/qt0MAAAAAAACAPwAAAAAAAAS4AAAAAAAAAAAAAIA/E3yqNgAAAAAAAAAAAAAAAAAAgD8CAAAAAAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAAAAAAIA/AAAAAAAAAAAAAAAAAAAAAAAAgD8AAAAAAAAAAAAAAAAAAAAAAACAPwAAgD8AAAAAAAAAAAAAAAAAAAAALr07swAAgD8AAAAAAAAAAAAAgL8uvTuzAAAAAAAAAAAAAAAAAAAAAAAAgD8DAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAA==';
const TAIL_TEMPLATE = 'AwAAAAAAAAAeAAAAU3RhdHVzU3RhdGljAGr7P6x1cqwoAAAARgAAAFN0YXR1c01vdmUAYwBq+z+sdXKsUAAAAGQAAABTdGF0dXNTcGVlZAAAavs/rHVyrA==';
const VERTEX_TAIL = new Uint8Array([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0x3c]);

function decodeBase64(text) {
  const binary = atob(text);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function yieldToBrowser() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// ---------- GLB 解析 ----------

function parseGlb(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('GLB 文件头无效');
  let offset = 12;
  let json = null;
  let bin = null;
  while (offset + 8 <= view.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (type === 0x4e4f534a) {
      json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes.buffer, bytes.byteOffset + start, length)));
    } else if (type === 0x004e4942) {
      bin = new Uint8Array(bytes.buffer, bytes.byteOffset + start, length);
    }
    offset = start + length;
  }
  if (!json || !bin) throw new Error('GLB 缺少 JSON 或 BIN 数据');
  return { json, bin };
}

const COMPONENT_SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function readAccessor(json, bin, index) {
  const accessor = json.accessors?.[index];
  if (!accessor) throw new Error(`缺少 accessor ${index}`);
  const itemSize = TYPE_SIZE[accessor.type] || 1;
  const componentSize = COMPONENT_SIZE[accessor.componentType] || 4;
  const count = accessor.count || 0;
  const stride = accessor.bufferView !== undefined ? (json.bufferViews[accessor.bufferView]?.byteStride || itemSize * componentSize) : itemSize * componentSize;
  const baseOffset = accessor.bufferView !== undefined ? (json.bufferViews[accessor.bufferView]?.byteOffset || 0) + (accessor.byteOffset || 0) : (accessor.byteOffset || 0);
  const view = new DataView(bin.buffer, bin.byteOffset + baseOffset, bin.byteLength - baseOffset);
  const out = new Float64Array(count * itemSize);
  const normalized = accessor.normalized === true;
  for (let i = 0; i < count; i += 1) {
    for (let c = 0; c < itemSize; c += 1) {
      const at = i * stride + c * componentSize;
      let value;
      switch (accessor.componentType) {
        case 5126: value = view.getFloat32(at, true); break;
        case 5123: value = view.getUint16(at, true); if (normalized) value /= 65535; break;
        case 5121: value = view.getUint8(at); if (normalized) value /= 255; break;
        case 5122: value = view.getInt16(at, true); if (normalized) value = Math.max(value / 32767, -1); break;
        case 5120: value = view.getInt8(at); if (normalized) value = Math.max(value / 127, -1); break;
        case 5125: value = view.getUint32(at, true); break;
        default: value = view.getFloat32(at, true);
      }
      out[i * itemSize + c] = value;
    }
  }
  return { data: out, count, itemSize };
}

function identityMatrix() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function multiplyMatrix(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      let sum = 0;
      for (let k = 0; k < 4; k += 1) sum += a[k * 4 + row] * b[col * 4 + k];
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

function localMatrix(node) {
  if (Array.isArray(node.matrix) && node.matrix.length === 16) return node.matrix.slice();
  const [tx, ty, tz] = node.translation || [0, 0, 0];
  const [qx, qy, qz, qw] = node.rotation || [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale || [1, 1, 1];
  const x2 = qx + qx; const y2 = qy + qy; const z2 = qz + qz;
  const xx = qx * x2; const xy = qx * y2; const xz = qx * z2;
  const yy = qy * y2; const yz = qy * z2; const zz = qz * z2;
  const wx = qw * x2; const wy = qw * y2; const wz = qw * z2;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

function transformPoint(m, x, y, z) {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

function transformNormal(m, x, y, z) {
  // 忽略平移；对 3x3 用伴随矩阵转置，兼容非均匀缩放
  const a00 = m[0]; const a01 = m[4]; const a02 = m[8];
  const a10 = m[1]; const a11 = m[5]; const a12 = m[9];
  const a20 = m[2]; const a21 = m[6]; const a22 = m[10];
  const b01 = a22 * a11 - a12 * a21;
  const b11 = -a22 * a10 + a12 * a20;
  const b21 = a21 * a10 - a11 * a20;
  const det = a00 * b01 + a01 * b11 + a02 * b21;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return [x, y, z];
  const inv = 1 / det;
  const nx = (b01 * x + (-a22 * a01 + a02 * a21) * y + (a12 * a01 - a02 * a11) * z) * inv;
  const ny = (b11 * x + (a22 * a00 - a02 * a20) * y + (-a12 * a00 + a02 * a10) * z) * inv;
  const nz = (b21 * x + (-a21 * a00 + a01 * a20) * y + (a11 * a00 - a01 * a10) * z) * inv;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

function collectGeometry(json, bin) {
  const raw = {
    px: [], py: [], pz: [],
    nx: [], ny: [], nz: [],
    u: [], v: [],
    mat: [],
    indices: [],
  };
  const scene = json.scenes?.[json.scene ?? 0] || { nodes: [] };
  const walk = (nodeIndex, parentMatrix) => {
    const node = json.nodes?.[nodeIndex];
    if (!node) return;
    const world = multiplyMatrix(parentMatrix, localMatrix(node));
    if (node.mesh !== undefined && node.mesh !== null) {
      const mesh = json.meshes?.[node.mesh];
      const nodeName = String(node.name || mesh?.name || '');
      if (!/shadow/i.test(nodeName)) {
        for (const primitive of mesh?.primitives || []) {
          if ((primitive.mode ?? 4) !== 4) continue;
          const attributes = primitive.attributes || {};
          if (attributes.POSITION === undefined) continue;
          const positions = readAccessor(json, bin, attributes.POSITION);
          const normals = attributes.NORMAL !== undefined ? readAccessor(json, bin, attributes.NORMAL) : null;
          const uvs = attributes.TEXCOORD_0 !== undefined ? readAccessor(json, bin, attributes.TEXCOORD_0) : null;
          const mat = Number.isInteger(primitive.material) ? primitive.material : -1;
          const base = raw.px.length;
          for (let i = 0; i < positions.count; i += 1) {
            const p = transformPoint(world, positions.data[i * 3], positions.data[i * 3 + 1], positions.data[i * 3 + 2]);
            raw.px.push(p[0]); raw.py.push(p[1]); raw.pz.push(p[2]);
            if (normals) {
              const n = transformNormal(world, normals.data[i * 3], normals.data[i * 3 + 1], normals.data[i * 3 + 2]);
              const len = Math.hypot(n[0], n[1], n[2]) || 1;
              raw.nx.push(n[0] / len || 0); raw.ny.push(n[1] / len || 1); raw.nz.push(n[2] / len || 0);
            } else {
              raw.nx.push(0); raw.ny.push(1); raw.nz.push(0);
            }
            raw.u.push(uvs ? uvs.data[i * 2] : 0);
            raw.v.push(uvs ? uvs.data[i * 2 + 1] : 0);
            raw.mat.push(mat);
          }
          if (primitive.indices !== undefined) {
            const indices = readAccessor(json, bin, primitive.indices);
            for (let i = 0; i < indices.count; i += 1) raw.indices.push(base + indices.data[i]);
          } else {
            for (let i = 0; i < positions.count; i += 1) raw.indices.push(base + i);
          }
        }
      }
    }
    for (const child of node.children || []) walk(child, world);
  };
  for (const root of scene.nodes || []) walk(root, identityMatrix());
  if (!raw.px.length || !raw.indices.length) throw new Error('模型里没有可导出的三角网格');
  return raw;
}

function compactAndDedup(raw) {
  // 先把模型摆正为高德车标约定：车头 +Z，底部 y=0，水平居中，车长 2500mm。
  let minX = Infinity; let minY = Infinity; let minZ = Infinity;
  let maxX = -Infinity; let maxY = -Infinity; let maxZ = -Infinity;
  for (let i = 0; i < raw.px.length; i += 1) {
    minX = Math.min(minX, raw.px[i]); maxX = Math.max(maxX, raw.px[i]);
    minY = Math.min(minY, raw.py[i]); maxY = Math.max(maxY, raw.py[i]);
    minZ = Math.min(minZ, raw.pz[i]); maxZ = Math.max(maxZ, raw.pz[i]);
  }
  const lengthAlongX = maxX - minX;
  const lengthAlongZ = maxZ - minZ;
  const needsTurn = lengthAlongX >= lengthAlongZ;
  // 预览模型默认车头朝 -X；绕 Y 轴 +90° 后 -X 变成 +Z。
  const rotated = [];
  const rMinX = needsTurn ? minZ : minX; const rMaxX = needsTurn ? maxZ : maxX;
  const rMinZ = needsTurn ? -maxX : minZ; const rMaxZ = needsTurn ? -minX : maxZ;
  const rMinY = minY; const rMaxY = maxY;
  const length = Math.max(rMaxZ - rMinZ, rMaxX - rMinX);
  if (!(length > 1e-6)) throw new Error('模型尺寸异常，无法导出车标');
  const scale = 2500 / length;
  const centerX = (rMinX + rMaxX) / 2;
  const centerZ = (rMinZ + rMaxZ) / 2;
  const mapPos = (i) => {
    let x = raw.px[i]; let y = raw.py[i]; let z = raw.pz[i];
    if (needsTurn) { const nx = z; const nz2 = -x; x = nx; z = nz2; }
    return [(x - centerX) * scale, (y - rMinY) * scale, (z - centerZ) * scale];
  };
  const mapNormal = (i) => {
    let x = raw.nx[i]; let y = raw.ny[i]; let z = raw.nz[i];
    if (needsTurn) { const nx = z; const nz2 = -x; x = nx; z = nz2; }
    const len = Math.hypot(x, y, z) || 1;
    return [x / len, y / len, z / len];
  };

  const positions = []; const normals = []; const uvs = []; const mats = [];
  const remap = new Int32Array(raw.px.length).fill(-1);
  const map = new Map();
  let outMinX = Infinity; let outMinY = Infinity; let outMinZ = Infinity;
  let outMaxX = -Infinity; let outMaxY = -Infinity; let outMaxZ = -Infinity;
  for (let i = 0; i < raw.px.length; i += 1) {
    const p = mapPos(i); const n = mapNormal(i);
    outMinX = Math.min(outMinX, p[0]); outMaxX = Math.max(outMaxX, p[0]);
    outMinY = Math.min(outMinY, p[1]); outMaxY = Math.max(outMaxY, p[1]);
    outMinZ = Math.min(outMinZ, p[2]); outMaxZ = Math.max(outMaxZ, p[2]);
    const key = `${p[0].toFixed(2)},${p[1].toFixed(2)},${p[2].toFixed(2)},${n[0].toFixed(3)},${n[1].toFixed(3)},${n[2].toFixed(3)},${raw.u[i].toFixed(4)},${raw.v[i].toFixed(4)},${raw.mat[i]}`;
    let index = map.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      map.set(key, index);
      positions.push(p[0], p[1], p[2]);
      normals.push(n[0], n[1], n[2]);
      uvs.push(raw.u[i], raw.v[i]);
      mats.push(raw.mat[i]);
    }
    remap[i] = index;
  }
  const indices = [];
  for (let i = 0; i < raw.indices.length; i += 3) {
    const a = remap[raw.indices[i]]; const b = remap[raw.indices[i + 1]]; const c = remap[raw.indices[i + 2]];
    if (a === undefined || b === undefined || c === undefined) continue;
    if (a === b || b === c || a === c) continue;
    indices.push(a, b, c);
  }
  return {
    positions, normals, uvs, mats, indices,
    bbox: [outMinX, outMinY, outMinZ, outMaxX, outMaxY, outMaxZ],
  };
}

function countUsed(indices) {
  const used = new Set();
  for (let i = 0; i < indices.length; i += 1) used.add(indices[i]);
  return used.size;
}

function compactByUsed(mesh, usedIndices) {
  const remap = new Int32Array(mesh.positions.length / 3).fill(-1);
  const positions = []; const normals = []; const uvs = []; const mats = [];
  const indices = [];
  for (let i = 0; i < usedIndices.length; i += 1) {
    const old = usedIndices[i];
    let index = remap[old];
    if (index === -1) {
      index = positions.length / 3;
      remap[old] = index;
      positions.push(mesh.positions[old * 3], mesh.positions[old * 3 + 1], mesh.positions[old * 3 + 2]);
      normals.push(mesh.normals[old * 3], mesh.normals[old * 3 + 1], mesh.normals[old * 3 + 2]);
      uvs.push(mesh.uvs[old * 2], mesh.uvs[old * 2 + 1]);
      mats.push(mesh.mats[old]);
    }
    indices.push(index);
  }
  return { positions, normals, uvs, mats, indices, bbox: mesh.bbox };
}

async function simplifyIfNeeded(mesh, onProgress) {
  let vertexCount = mesh.positions.length / 3;
  let triCount = mesh.indices.length / 3;
  if (vertexCount <= MAX_VERTICES) return mesh;
  onProgress?.(0.55, '正在优化车标网格');
  await yieldToBrowser();
  await MeshoptSimplifier.ready;
  const positions = new Float32Array(mesh.positions);
  let current = new Uint32Array(mesh.indices);
  let targetTriangles = triCount;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    targetTriangles = Math.max(400, Math.floor(targetTriangles * 0.78));
    const [simplified] = MeshoptSimplifier.simplify(current, positions, 3, targetTriangles * 3, 0.02, ['LockBorder']);
    current = simplified;
    const used = countUsed(current);
    if (used <= MAX_VERTICES - 100) {
      const compacted = compactByUsed(mesh, current);
      if (compacted.positions.length / 3 <= MAX_VERTICES) return { ...compacted, simplified: true };
    }
  }
  throw new Error('模型过于复杂，减面后仍超过 65535 个顶点，无法生成 9.5 车标');
}

// ---------- 图集 ----------

function linearToSrgb(value) {
  const v = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 1));
  return v <= 0.0031308 ? 12.92 * v : 1.055 * (v ** (1 / 2.4)) - 0.055;
}

function rgbCss(factor, alpha = 1) {
  const rgb = [0, 1, 2].map((i) => Math.round(linearToSrgb(factor[i]) * 255));
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;
}

async function decodeImage(json, bin, imageIndex) {
  const image = json.images?.[imageIndex];
  if (!image) return null;
  let bytes;
  if (image.bufferView !== undefined) {
    const view = json.bufferViews[image.bufferView];
    const offset = view.byteOffset || 0;
    const length = view.byteLength;
    bytes = new Uint8Array(bin.buffer, bin.byteOffset + offset, length);
  } else if (typeof image.uri === 'string' && image.uri.startsWith('data:')) {
    const base64 = image.uri.split(',')[1] || '';
    bytes = decodeBase64(base64);
  } else {
    return null;
  }
  const blob = new Blob([bytes], { type: image.mimeType || 'image/png' });
  if (typeof createImageBitmap === 'function') return createImageBitmap(blob);
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function materialUsesRepeat(json, material) {
  const texIndex = material?.pbrMetallicRoughness?.baseColorTexture?.index;
  const texture = json.textures?.[texIndex];
  const sampler = texture?.sampler !== undefined ? json.samplers?.[texture.sampler] : null;
  return {
    repeatS: !sampler || (sampler.wrapS ?? 10497) === 10497,
    repeatT: !sampler || (sampler.wrapT ?? 10497) === 10497,
  };
}

function tryPack(items, scale) {
  const width = ATLAS_WIDTH;
  const pad = 2;
  const placed = [];
  let x = pad; let y = pad; let rowHeight = 0;
  const sorted = items.slice().sort((a, b) => b.slotsHeight - a.slotsHeight || b.slotsWidth - a.slotsWidth);
  for (const item of sorted) {
    const w = item.solid ? 8 : Math.max(4, Math.round(item.width * scale));
    let h = item.solid ? 8 : Math.max(4, Math.round(item.height * scale));
    if (w > width - pad * 2) h = Math.max(4, Math.round(h * ((width - pad * 2) / w)));
    const cw = Math.min(w, width - pad * 2);
    if (x + cw + pad > width) { x = pad; y += rowHeight + pad; rowHeight = 0; }
    if (y + h + pad > ATLAS_HEIGHT) return null;
    placed.push({ ...item, x, y, w: cw, h });
    x += cw + pad;
    rowHeight = Math.max(rowHeight, h);
  }
  return placed;
}

async function buildAtlas(json, bin, mesh, onProgress) {
  const usedMats = [...new Set(mesh.mats)];
  const imageCache = new Map();
  const items = [];
  for (let slot = 0; slot < usedMats.length; slot += 1) {
    const materialIndex = usedMats[slot];
    const material = materialIndex >= 0 ? (json.materials?.[materialIndex] || {}) : {};
    const pbr = material.pbrMetallicRoughness || {};
    const factor = Array.isArray(pbr.baseColorFactor) ? pbr.baseColorFactor : [1, 1, 1, 1];
    const textureIndex = pbr.baseColorTexture?.index;
    const imageIndex = textureIndex !== undefined ? json.textures?.[textureIndex]?.source : undefined;
    let bitmap = null;
    if (Number.isInteger(imageIndex)) {
      if (!imageCache.has(imageIndex)) imageCache.set(imageIndex, await decodeImage(json, bin, imageIndex));
      bitmap = await imageCache.get(imageIndex);
    }
    items.push({
      materialIndex, slot, material, factor,
      bitmap,
      solid: !bitmap,
      width: bitmap ? bitmap.width : 8,
      height: bitmap ? bitmap.height : 8,
      slotsWidth: bitmap ? Math.min(bitmap.width, 1024) : 8,
      slotsHeight: bitmap ? Math.min(bitmap.height, 2048) : 8,
      ...materialUsesRepeat(json, material),
    });
  }
  let placed = null;
  let scale = 1;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    placed = tryPack(items, scale);
    if (placed) break;
    scale *= 0.8;
    if (scale < 0.01) break;
  }
  if (!placed) throw new Error('贴图过多，无法放入 1024×4096 图集');
  onProgress?.(0.75, '正在烘焙车标贴图');
  await yieldToBrowser();
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_WIDTH;
  canvas.height = ATLAS_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  ctx.fillStyle = '#181818';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const item of placed) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(item.x, item.y, item.w, item.h);
    ctx.clip();
    ctx.fillStyle = rgbCss(item.factor, 1);
    ctx.fillRect(item.x, item.y, item.w, item.h);
    if (item.bitmap) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(item.bitmap, item.x, item.y, item.w, item.h);
    }
    ctx.restore();
  }
  const pngBytes = await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('车标贴图生成失败'));
      blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
    }, 'image/png');
  });

  const regionBySlot = new Map(placed.map((item) => [item.slot, item]));
  const materialSlot = new Map(usedMats.map((mat, slot) => [mat, slot]));
  const atlasUVs = new Array(mesh.uvs.length);
  for (let i = 0; i < mesh.mats.length; i += 1) {
    const slot = materialSlot.get(mesh.mats[i]);
    const region = regionBySlot.get(slot);
    let u = mesh.uvs[i * 2];
    let v = mesh.uvs[i * 2 + 1];
    if (!Number.isFinite(u)) u = 0;
    if (!Number.isFinite(v)) v = 0;
    if (region) {
      u = region.repeatS ? u - Math.floor(u) : Math.max(0, Math.min(1, u));
      v = region.repeatT ? v - Math.floor(v) : Math.max(0, Math.min(1, v));
      const eps = 0.25;
      atlasUVs[i * 2] = (region.x + eps + u * Math.max(0, region.w - eps * 2)) / ATLAS_WIDTH;
      atlasUVs[i * 2 + 1] = (region.y + eps + v * Math.max(0, region.h - eps * 2)) / ATLAS_HEIGHT;
    } else {
      atlasUVs[i * 2] = 0.5;
      atlasUVs[i * 2 + 1] = 0.5;
    }
  }
  return { pngBytes, uvs: atlasUVs, materials: placed.length, scale };
}

// ---------- carLogo.dat ----------

function buildRawCarLogo(mesh, uvs, pngBytes) {
  const vertexCount = mesh.mats.length;
  const indexCount = mesh.indices.length;
  const bbox = mesh.bbox;
  const header = decodeBase64(HEADER_TEMPLATE);
  const tail = decodeBase64(TAIL_TEMPLATE);
  const size = header.length + 4 + vertexCount * 46 + 4 + indexCount * 2 + 12 + pngBytes.length + tail.length;
  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  const headerBytes = new Uint8Array(header);
  headerBytes[8] = 0; // 先占位，下面写包围盒
  out.set(headerBytes, 0);
  const bboxOrder = [bbox[0], bbox[1], bbox[2], bbox[3], bbox[4], bbox[5]];
  for (let i = 0; i < 6; i += 1) view.setFloat32(8 + i * 4, bboxOrder[i], true);
  let offset = header.length;
  view.setUint32(offset, vertexCount, true); offset += 4;
  for (let i = 0; i < vertexCount; i += 1) {
    view.setFloat32(offset, mesh.positions[i * 3], true); offset += 4;
    view.setFloat32(offset, mesh.positions[i * 3 + 1], true); offset += 4;
    view.setFloat32(offset, mesh.positions[i * 3 + 2], true); offset += 4;
    view.setFloat32(offset, uvs[i * 2], true); offset += 4;
    view.setFloat32(offset, uvs[i * 2 + 1], true); offset += 4;
    view.setFloat32(offset, mesh.normals[i * 3], true); offset += 4;
    view.setFloat32(offset, mesh.normals[i * 3 + 1], true); offset += 4;
    view.setFloat32(offset, mesh.normals[i * 3 + 2], true); offset += 4;
    out.set(VERTEX_TAIL, offset); offset += VERTEX_TAIL.length;
  }
  view.setUint32(offset, indexCount, true); offset += 4;
  for (let i = 0; i < indexCount; i += 1) {
    view.setUint16(offset, mesh.indices[i], true); offset += 2;
  }
  view.setUint32(offset, 1, true); offset += 4; // 材质数
  view.setUint32(offset, 1, true); offset += 4; // 贴图数
  view.setUint32(offset, pngBytes.length, true); offset += 4;
  out.set(pngBytes, offset); offset += pngBytes.length;
  out.set(tail, offset); offset += tail.length;
  if (offset !== size) throw new Error('车标数据长度不一致');
  return out;
}

async function gzipBytes(bytes) {
  if (typeof CompressionStream === 'function') {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  throw new Error('当前浏览器不支持 gzip 压缩，请使用新版 Chrome / Edge');
}

/**
 * 把导出管线产出的 GLB 转成高德 9.5 静态车标。
 * @returns {Promise<{dat:Uint8Array, low:Uint8Array, png:Uint8Array, stats:object}>}
 */
export async function buildCarLogoFromGlb(glbBytes, { onProgress = null } = {}) {
  onProgress?.(0.42, '正在解析车标网格');
  await yieldToBrowser();
  const { json, bin } = parseGlb(glbBytes);
  const raw = collectGeometry(json, bin);
  let mesh = compactAndDedup(raw);
  mesh = await simplifyIfNeeded(mesh, onProgress);
  onProgress?.(0.68, '正在整理车标贴图');
  await yieldToBrowser();
  const atlas = await buildAtlas(json, bin, mesh, onProgress);
  onProgress?.(0.88, '正在写入 carLogo.dat');
  await yieldToBrowser();
  const rawDat = buildRawCarLogo(mesh, atlas.uvs, atlas.pngBytes);
  const gz = await gzipBytes(rawDat);
  return {
    dat: gz,
    low: gz,
    png: atlas.pngBytes,
    stats: {
      vertices: mesh.pos ? mesh.pos.length / 3 : mesh.mats.length,
      triangles: mesh.indices.length / 3,
      materials: atlas.materials,
      simplified: mesh.simplified === true,
      bbox: mesh.bbox,
      datBytes: gz.byteLength,
      rawBytes: rawDat.byteLength,
      pngBytes: atlas.pngBytes.byteLength,
    },
  };
}

export function carLogoReadme(stats, modelName = '') {
  const [minX, minY, minZ, maxX, maxY, maxZ] = stats.bbox;
  const fmt = (n) => Number(n).toFixed(1);
  return [
    `高德 9.5 静态车标${modelName ? `：${modelName}` : ''}`,
    '',
    '文件说明：',
    '· carLogo.dat：高德 9.5 车标模型（本身为 gzip 压缩，请勿解压或二次压缩）',
    '· carLogoLow.dat：低配车标模型（与 carLogo.dat 相同）',
    '· 车标贴图.png：1024×4096 RGBA 车标图集（由当前配色与车漆质感烘焙）',
    '',
    '规格：',
    `· 帧率 25 fps / 1 帧 / 4 骨骼（静态，保留官方 StatusStatic / StatusMove / StatusSpeed 动作表）`,
    `· 三角面 ${stats.triangles} / 顶点 ${stats.vertices}`,
    `· 包围盒 x[${fmt(minX)},${fmt(maxX)}] y[${fmt(minY)},${fmt(maxY)}] z[${fmt(minZ)},${fmt(maxZ)}]`,
    '· 车长 2500mm，底部 y=0，水平居中，车头朝 +Z',
    '',
    '安装：',
    '解压后把 carLogo.dat、carLogoLow.dat 放到高德 APK 的：',
    'assets/res/HmiRes/CarLogo_Style/<槽号>/carLogo.dat',
    'assets/res/HmiRes/CarLogo_Style/<槽号>/carLogoLow.dat',
    '（槽号对应车标样式编号，替换前请备份原文件）',
  ].join('\n');
}


export async function packCarLogoZip(result, modelName = '') {
  const zip = new JSZip();
  zip.file('carLogo.dat', result.dat);
  zip.file('carLogoLow.dat', result.low);
  zip.file('车标贴图.png', result.png);
  zip.file('说明.txt', carLogoReadme(result.stats, modelName));
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
