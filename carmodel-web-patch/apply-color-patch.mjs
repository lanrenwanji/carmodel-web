import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] || process.cwd();

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');
}
function write(rel, text) {
  fs.writeFileSync(path.join(root, rel), text);
}
function replaceAll(text, edits, rel) {
  for (const [oldText, newText, label] of edits) {
    if (oldText === newText) continue;
    const count = text.split(oldText).length - 1;
    if (count !== 1) throw new Error(`${rel} 中锚点「${label}」出现 ${count} 次（上游可能已更新）`);
    text = text.replace(oldText, newText);
  }
  return text;
}

{
  let text = read('src/main.js');
  if (!text.includes('id="export-carlogo"')) {
    const edits = [
      [
        `import { bakeSubmeshVisibility, combineAnimations, convertLegacyMaterials, decodeDracoMeshes, decodeMeshoptBuffers, embedGlbResources, makeBydCar, makeVehiclePreviewGlb, normalizeComboSegments, normalizeGltfExtensions, removeAnimation } from './package.js';`,
        `import { bakeSubmeshVisibility, combineAnimations, convertLegacyMaterials, decodeDracoMeshes, decodeMeshoptBuffers, embedGlbResources, makeBydCar, makeVehiclePreviewGlb, normalizeComboSegments, normalizeGltfExtensions, removeAnimation } from './package.js';\nimport { buildCarLogoFromGlb, packCarLogoZip } from './carlogoExport.js';`,
        'carlogo module import',
      ],
      [
        `  COLOR_PALETTES,\n  COLOR_ROLE_IDS,\n  defaultVehicleColors,`,
        `  COLOR_PALETTES,\n  COLOR_ROLE_IDS,\n  PAINT_FINISHES,\n  defaultVehicleColors,`,
        'paint finish import',
      ],
      [
        `  hexToHsl,\n  hslToHex,\n  resolveVehicleColors,`,
        `  hexToHsl,\n  hslToHex,\n  paintFinishOf,\n  resolveVehicleColors,`,
        'paint finish helper import',
      ],
      [
        `        <button class="btn" id="export-glb" disabled title="导出当前模型为 GLB"><i data-lucide="download"></i><span>导出 GLB</span></button>\n        <button class="btn primary" id="generate" disabled>`,
        `        <button class="btn" id="export-glb" disabled title="导出当前模型为 GLB"><i data-lucide="download"></i><span>导出 GLB</span></button>\n        <button class="btn" id="export-carlogo" disabled title="导出高德 9.5 车标包（carLogo.dat）"><i data-lucide="download"></i><span>9.5 车标</span></button>\n        <button class="btn primary" id="generate" disabled>`,
        'desktop export carlogo button',
      ],
      [
        `            <button class="btn inspector-export-glb" id="mobile-export-glb" disabled><i data-lucide="download"></i>导出 GLB</button>\n            <button class="btn primary inspector-generate" id="mobile-generate" disabled>`,
        `            <button class="btn inspector-export-glb" id="mobile-export-glb" disabled><i data-lucide="download"></i>导出 GLB</button>\n            <button class="btn inspector-export-carlogo" id="mobile-export-carlogo" disabled><i data-lucide="download"></i>导出 9.5 车标</button>\n            <button class="btn primary inspector-generate" id="mobile-generate" disabled>`,
        'mobile export carlogo button',
      ],
      [
        `'export-glb', 'mobile-export-glb', 'save-project',`,
        `'export-glb', 'mobile-export-glb', 'export-carlogo', 'mobile-export-carlogo', 'save-project',`,
        'carlogo ui ids',
      ],
      [
        `  ui['export-glb'].disabled = false;\n  ui['mobile-export-glb'].disabled = false;`,
        `  ui['export-glb'].disabled = false;\n  ui['mobile-export-glb'].disabled = false;\n  ui['export-carlogo'].disabled = false;\n  ui['mobile-export-carlogo'].disabled = false;`,
        'enable export carlogo',
      ],
      [
        `  ui['export-glb'].disabled = !enabled;\n  ui['mobile-export-glb'].disabled = !enabled;`,
        `  ui['export-glb'].disabled = !enabled;\n  ui['mobile-export-glb'].disabled = !enabled;\n  ui['export-carlogo'].disabled = !enabled;\n  ui['mobile-export-carlogo'].disabled = !enabled;`,
        'toggle export carlogo',
      ],
      [
        `ui['export-glb'].addEventListener('click', exportGlb);\nui['mobile-export-glb'].addEventListener('click', exportGlb);`,
        `ui['export-glb'].addEventListener('click', exportGlb);\nui['mobile-export-glb'].addEventListener('click', exportGlb);\nui['export-carlogo'].addEventListener('click', exportCarLogo);\nui['mobile-export-carlogo'].addEventListener('click', exportCarLogo);`,
        'export carlogo listeners',
      ],
      [
        `function renderColorControls() {`,
        `function renderPaintFinishHtml() {\n  const active = paintFinishOf(vehicleColors.finish);\n  const buttons = PAINT_FINISHES.map((item) => \`<button type="button" class="color-finish-btn\${item.id === active.id ? ' active' : ''}" data-finish-choice="\${item.id}" title="\${escapeHtml(item.name)}">\${escapeHtml(item.name)}</button>\`).join('');\n  return \`<div class="color-finish" data-color-finish>\n    <div class="color-role-head"><span>车漆质感</span><strong id="color-value-finish">\${escapeHtml(active.name)}</strong></div>\n    <div class="color-finish-grid" role="group" aria-label="车漆质感">\${buttons}</div>\n  </div>\`;\n}\n\nfunction renderColorControls() {`,
        'paint finish renderer',
      ],
      [
        `        </details>\n      </div>\`;\n  }).join('');`,
        `        </details>\n      </div>\${role === 'paint' ? renderPaintFinishHtml() : ''}\`;\n  }).join('');`,
        'paint finish in color controls',
      ],
      [
        `    const hsl = hexToHsl(state.custom);\n    if (hsl[1] < 3 && colorHueKeep[role] !== undefined) hsl[0] = colorHueKeep[role];`,
        `    const hsl = hexToHsl(state.custom);\n    if (hsl[1] < 3 && colorHueKeep[role] !== undefined) hsl[0] = colorHueKeep[role];\n    if (hslBox) {\n      hslBox.style.setProperty('--custom-h', String(hsl[0]));\n      hslBox.style.setProperty('--custom-s', \`\${hsl[1]}%\`);\n      hslBox.style.setProperty('--custom-l', \`\${hsl[2]}%\`);\n    }`,
        'hsl css vars',
      ],
      [
        `    if (summary) summary.textContent = colorMaterialsSummary(state.materials);\n  }\n}`,
        `    if (summary) summary.textContent = colorMaterialsSummary(state.materials);\n  }\n  const finishNow = paintFinishOf(vehicleColors.finish);\n  host.querySelectorAll('[data-finish-choice]').forEach((button) => {\n    button.classList.toggle('active', button.dataset.finishChoice === finishNow.id);\n  });\n  const finishLabel = document.getElementById('color-value-finish');\n  if (finishLabel) finishLabel.textContent = finishNow.name;\n}`,
        'sync paint finish controls',
      ],
      [
        `ui['color-roles']?.addEventListener('change', (event) => {`,
        `ui['color-roles']?.addEventListener('click', (event) => {\n  if (!current) return;\n  const finishButton = event.target.closest?.('[data-finish-choice]');\n  if (!finishButton) return;\n  const nextFinish = paintFinishOf(finishButton.dataset.finishChoice).id;\n  if (paintFinishOf(vehicleColors.finish).id === nextFinish) return;\n  snapshot({ scope: 'vehicle-color-finish' });\n  vehicleColors.finish = nextFinish;\n  syncColorControls();\n  applyVehicleColorPreview();\n  setDirty();\n});\n\nui['color-roles']?.addEventListener('change', (event) => {`,
        'paint finish click handler',
      ],
      [
        `async function generatePackage() {`,
        `async function exportCarLogo() {\n  if (!current || !preview.model) return;\n  const buttons = [ui['export-carlogo'], ui['mobile-export-carlogo']];\n  const labels = buttons.map((button) => button?.innerHTML || '');\n  buttons.forEach((button) => { if (button) { button.disabled = true; button.classList.add('busy'); } });\n  if (ui['export-carlogo']) ui['export-carlogo'].innerHTML = '<span class="spinner"></span><span>生成中…</span>';\n  if (ui['mobile-export-carlogo']) ui['mobile-export-carlogo'].innerHTML = '<span class="spinner"></span>生成中…';\n  const quality = exportQuality();\n  setStatuses([['warn', '…', '正在生成高德 9.5 车标']]);\n  updateImportProgress({ progress: 0, label: '正在准备导出 9.5 车标' });\n  try {\n    const result = await makeVehiclePreviewGlb(\n      current.bytes,\n      preview.getExportTransform(),\n      bindingsForOutput(),\n      deletions.map((item) => item.region),\n      quality,\n      modelType,\n      true,\n      modelBrightness,\n      updateImportProgress,\n      [...hiddenSubmeshes],\n      resolveCurrentVehicleColors(),\n    );\n    updateImportProgress({ progress: 0.38, label: '正在制作 9.5 车标' });\n    const logo = await buildCarLogoFromGlb(result.glb, { onProgress: updateImportProgress });\n    const name = projectBaseName(current.sourceName || current.file?.name || 'custom-model');\n    updateImportProgress({ progress: 0.94, label: '正在打包车标' });\n    const zipBytes = await packCarLogoZip(logo, name);\n    downloadBytes(zipBytes, \`\${safeName(name)}-高德9.5车标.zip\`);\n    updateSteps(4);\n    setStatuses([\n      ['good', '✓', \`9.5 车标已导出：\${formatBytes(zipBytes.byteLength)}\`],\n      ['good', '✓', \`网格：\${logo.stats.triangles.toLocaleString()} 三角面 / \${logo.stats.vertices.toLocaleString()} 顶点\${logo.stats.simplified ? '（已自动减面）' : ''}\`],\n      ['good', '✓', '已烘焙当前车漆、轮毂、卡钳颜色与车漆质感'],\n      ['good', '✓', '包含 carLogo.dat、carLogoLow.dat、车标贴图.png、说明.txt'],\n    ]);\n    showMessage(\`9.5 车标已导出：\${formatBytes(zipBytes.byteLength)}\`, 'success');\n  } catch (error) {\n    console.error(error);\n    setStatuses([['bad', '×', \`9.5 车标导出失败：\${error.message || '未知错误'}\`]]);\n    showMessage(\`9.5 车标导出失败：\${error.message || '未知错误'}\`, 'error');\n  } finally {\n    finishImportProgress();\n    buttons.forEach((button, index) => {\n      if (!button) return;\n      button.disabled = false;\n      button.classList.remove('busy');\n      button.innerHTML = labels[index];\n    });\n    renderIcons();\n  }\n}\n\nasync function generatePackage() {`,
        'export carLogo function',
      ],
    ];
    text = replaceAll(text, edits, 'src/main.js');
    write('src/main.js', text);
  }
}

{
  let text = read('src/preview.js');
  if (!text.includes('applyPaintFinish')) {
    const edits = [
      [
        `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';`,
        `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';\nimport { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';`,
        'room environment import',
      ],
      [
        `    this.scene = new THREE.Scene();`,
        `    this.scene = new THREE.Scene();\n    try {\n      const pmrem = new THREE.PMREMGenerator(this.renderer);\n      const room = new RoomEnvironment();\n      this.scene.environment = pmrem.fromScene(room, 0.04).texture;\n      this.scene.environmentIntensity = 0.6;\n      room.dispose?.();\n      pmrem.dispose();\n    } catch (error) {\n      console.warn('环境反射初始化失败', error);\n    }`,
        'scene environment setup',
      ],
      [
        `        if (base.emissive && material.emissive) material.emissive.multiplyScalar(brightness);\n      }\n    });\n  }\n\n  syncModelShadowVisibility() {`,
        `        if (base.emissive && material.emissive) material.emissive.multiplyScalar(brightness);\n      }\n    });\n    this.applyPaintFinish();\n  }\n\n  applyPaintFinish() {\n    if (!this.model) return;\n    const rule = this.vehicleColors?.paint;\n    if (!rule || !Array.isArray(rule.materials) || !rule.materials.length) return;\n    const finish = rule.finish || null;\n    const enabled = Boolean(finish && finish.id && finish.id !== 'preset');\n    const materialIndex = new Map();\n    for (const [mesh, meta] of this.selectionMeshes || []) {\n      const index = this.primitiveOf(meta)?.material;\n      if (!Number.isInteger(index)) continue;\n      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];\n      for (const material of list) if (material) materialIndex.set(material, index);\n    }\n    const swapCache = this.paintMaterialSwaps || (this.paintMaterialSwaps = new WeakMap());\n    this.model.traverse((object) => {\n      if (!object.isMesh || !object.material || isShadowObject(object)) return;\n      const wasArray = Array.isArray(object.material);\n      const materials = wasArray ? object.material : [object.material];\n      let changed = false;\n      const next = materials.map((material) => {\n        if (!material) return material;\n        const index = materialIndex.get(material);\n        if (!Number.isInteger(index) || !rule.materials.includes(index)) return material;\n        let target = material;\n        if (!target.isMeshPhysicalMaterial) {\n          let physical = swapCache.get(material);\n          if (!physical) {\n            physical = new THREE.MeshPhysicalMaterial();\n            THREE.MeshStandardMaterial.prototype.copy.call(physical, material);\n            physical.userData = { ...(material.userData || {}) };\n            physical.userData.modelBrightnessBase = material.userData?.modelBrightnessBase;\n            swapCache.set(material, physical);\n          }\n          target = physical;\n          changed = true;\n        }\n        if (enabled) {\n          if (Number.isFinite(finish.metal)) target.metalness = finish.metal;\n          if (Number.isFinite(finish.rough)) target.roughness = finish.rough;\n          target.clearcoat = finish.coat ?? 0;\n          target.clearcoatRoughness = finish.ccr ?? 0.03;\n          target.iridescence = finish.iri ?? 0;\n          target.iridescenceIOR = 1.8;\n          target.iridescenceThicknessRange = [finish.thick?.[0] ?? 250, finish.thick?.[1] ?? 900];\n          target.sheen = 0;\n        } else {\n          target.clearcoat = 0;\n          target.clearcoatRoughness = 0;\n          target.iridescence = 0;\n        }\n        target.needsUpdate = true;\n        return target;\n      });\n      if (changed) object.material = wasArray ? next : next[0];\n    });\n  }\n\n  syncModelShadowVisibility() {`,
        'paint finish material application',
      ],
    ];
    text = replaceAll(text, edits, 'src/preview.js');
    write('src/preview.js', text);
  }
}

{
  let text = read('src/style.css');
  if (!text.includes('.color-finish-grid')) {
    text = text.replace(
      `.editor-workspace { display: grid; grid-template-columns: 238px minmax(0, 1fr) 316px;`,
      `.editor-workspace { display: grid; grid-template-columns: 238px minmax(0, 1fr) 356px;`,
    );
    text = text.replace(
      `.inspector-scroll { min-height: 0; overflow: auto;`,
      `.inspector-scroll { min-height: 0; overflow-x: hidden; overflow-y: auto;`,
    );
    text = text.replace(
      `  .editor-workspace { grid-template-columns: 210px minmax(0, 1fr) 292px; }`,
      `  .editor-workspace { grid-template-columns: 210px minmax(0, 1fr) 324px; }`,
    );
    text += `
/* 车漆质感 / 完整右侧面板 / HSL 原生色轨 */
.command-actions .btn { white-space: nowrap; }
.inspector-scroll .field, .inspector-scroll .field-grid > *, .inspector-scroll .color-role { min-width: 0; }
.color-finish { padding: 10px 0; border-top: 1px solid var(--line); }
.color-finish-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; color: var(--ink-2); font-size: 11px; }
.color-finish-head strong { color: var(--brand-deep); font-size: 11px; font-weight: 600; }
.color-finish-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
.color-finish-btn { min-width: 0; min-height: 30px; padding: 5px 2px; color: var(--ink-2); border: 1px solid var(--line); border-radius: 5px; background: #11161a; font-size: 11px; line-height: 1.1; white-space: nowrap; cursor: pointer; }
.color-finish-btn:hover { color: var(--ink); border-color: #4a9eab; }
.color-finish-btn.active { color: #fff; border-color: #3999a8; background: #1d5f6c; box-shadow: 0 0 0 2px rgba(75, 178, 193, .18); }
.color-hsl-row input[type="range"] { appearance: none; -webkit-appearance: none; width: 100%; height: 10px; margin: 0; border-radius: 5px; background: #2a3338; outline: none; cursor: pointer; }
.color-hsl-row input[data-color-slider="h"] { background: linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%); }
.color-hsl-row input[data-color-slider="s"] { background: linear-gradient(to right, hsl(var(--custom-h, 210) 0% 50%), hsl(var(--custom-h, 210) 100% 50%)); }
.color-hsl-row input[data-color-slider="l"] { background: linear-gradient(to right, #000 0%, hsl(var(--custom-h, 210) var(--custom-s, 70%) 50%) 50%, #fff 100%); }
.color-hsl-row input[type="range"]::-webkit-slider-thumb { appearance: none; -webkit-appearance: none; width: 15px; height: 15px; border-radius: 50%; background: #fff; border: 2px solid var(--brand-deep); box-shadow: 0 1px 4px rgba(0, 0, 0, .45); cursor: pointer; }
.color-hsl-row input[type="range"]::-moz-range-thumb { width: 13px; height: 13px; border-radius: 50%; background: #fff; border: 2px solid var(--brand-deep); box-shadow: 0 1px 4px rgba(0, 0, 0, .45); cursor: pointer; }
.inspector-export-glb, .inspector-export-carlogo { width: 100%; margin-top: 18px; }
.inspector-export-carlogo { margin-top: 10px; }
.inspector-export-carlogo + .inspector-generate { margin-top: 10px; }
`;
    write('src/style.css', text);
  }
}

console.log('carmodel-web 配色 / 车漆质感 / 9.5 车标补丁已应用');
