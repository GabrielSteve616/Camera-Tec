// ============ Exportar modelos 3D (.obj, .stl para impressora 3D, .glb) — usado pelo Objeto 3D e pelo Criar ============
const M = window.MNA, T = M.THREE;

export const FORMATOS = { obj: 'OBJ (Blender, etc.)', stl: 'STL (impressora 3D)', glb: 'GLB (cores e texturas)' };
const MAIOR_LADO_MM = 100;   // STL: o maior lado sai com 10 cm (dá para mudar a escala no programa da impressora)

function limpar(obj) {
  const c = obj.clone(true);
  const fora = [];
  c.traverse(o => { if (o.isLineSegments || o.isLine || o.isPoints || o.isSprite || o.userData?.ajudante) fora.push(o); });
  fora.forEach(o => o.parent?.remove(o));
  return c;
}

function baixar(dados, tipo, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([dados], { type: tipo }));
  a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// obj: objeto/grupo three.js (é copiado: o original não muda) · nome: sem extensão
export async function exportar(obj, nome, formato) {
  const copia = limpar(obj);
  copia.position.set(0, 0, 0); copia.rotation.set(0, 0, 0); copia.scale.setScalar(1);
  copia.updateMatrixWorld(true);
  nome = (nome || 'modelo').replace(/[\\/:*?"<>|]+/g, '-');
  if (formato === 'stl') {
    const { STLExporter } = await import('three/addons/exporters/STLExporter.js');
    // impressora 3D trabalha em milímetros e com o "chão" no Z: ajusta o tamanho e deita o modelo de pé
    const caixa = new T.Box3().setFromObject(copia), tam = caixa.getSize(new T.Vector3());
    const maior = Math.max(tam.x, tam.y, tam.z) || 1;
    const grupo = new T.Group(); grupo.add(copia);
    grupo.scale.setScalar(MAIOR_LADO_MM / maior);
    grupo.rotation.x = Math.PI / 2;           // Y (em pé no app) vira Z (em pé na impressora)
    grupo.updateMatrixWorld(true);
    const c2 = new T.Box3().setFromObject(grupo);
    grupo.position.set(-(c2.min.x + c2.max.x) / 2, -(c2.min.y + c2.max.y) / 2, -c2.min.z);   // centro na mesa, apoiado no chão
    grupo.updateMatrixWorld(true);
    baixar(new STLExporter().parse(grupo, { binary: true }), 'model/stl', nome + '.stl');
    const s = MAIOR_LADO_MM / maior;
    return `STL salvo em Downloads · ${Math.round(tam.x * s)} × ${Math.round(tam.y * s)} × ${Math.round(tam.z * s)} mm`;
  }
  if (formato === 'glb') {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const dados = await new GLTFExporter().parseAsync(copia, { binary: true, onlyVisible: true });
    baixar(dados, 'model/gltf-binary', nome + '.glb');
    return 'GLB salvo em Downloads (abre no Windows, Blender, sites e no próprio Mãos no Ar)';
  }
  const { OBJExporter } = await import('three/addons/exporters/OBJExporter.js');
  baixar(new OBJExporter().parse(copia), 'text/plain', nome + '.obj');
  return 'OBJ salvo em Downloads';
}

// miniatura da cena 3D atual (para a lista "Meus modelos")
export function miniatura(tam = 160) {
  try {
    const cena = M.holder.parent;
    if (!cena) return null;
    M.renderer.render(cena, M.camera3d);       // desenha agora e copia na mesma hora (o WebGL limpa depois)
    const fonte = M.renderer.domElement, c = document.createElement('canvas');
    const lado = Math.min(fonte.width, fonte.height);
    c.width = c.height = tam;
    c.getContext('2d').drawImage(fonte, (fonte.width - lado) / 2, (fonte.height - lado) / 2, lado, lado, 0, 0, tam, tam);
    return c.toDataURL('image/jpeg', 0.75);
  } catch { return null; }
}
