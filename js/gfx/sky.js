// Sky backdrop (first version: gradient and sun disc).
import * as THREE from '../../vendor/three.min.js';
import { U } from './material.js';
import { COMMON } from './glsl.js';

export function skyMesh() {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { ...U, uInv: { value: new THREE.Matrix4() } }, depthWrite: false, depthFunc: THREE.LessEqualDepth,
    vertexShader: `out vec3 vDir; uniform mat4 uInv; void main(){ vec4 a = uInv * vec4(position.xy, 1., 1.); vDir = a.xyz / a.w; gl_Position = vec4(position.xy, .99999, 1.); }`,
    fragmentShader: `${COMMON} layout(location=0) out vec4 oCol; layout(location=1) out vec4 oGeo; in vec3 vDir;
    void main(){ vec3 d = normalize(vDir); vec3 c = airColor(d); float a = acos(clamp(dot(d, uSunDir), -1., 1.));
      float disc = smoothstep(uSunSize, uSunSize - .003, a); c = mix(c, uSunCol, disc);
      oCol = vec4(c, disc * .35); oGeo = vec4((1. + disc * 40.) / 255., 0., 0., 0.); }`,
  });
  const q = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), m);
  q.frustumCulled = false; q.renderOrder = 1;
  q.onBeforeRender = (r, s, cam) => { const v = cam.matrixWorld.clone().setPosition(0, 0, 0); m.uniforms.uInv.value.copy(v).multiply(cam.projectionMatrixInverse); };
  return q;
}
