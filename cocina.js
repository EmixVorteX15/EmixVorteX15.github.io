// The diary cards are the catalogue, including when the page is opened as a local file.
const kitchenPanel = document.querySelector('#cocina');
function loadKitchen() {
  if (!kitchenPanel.open) return;
  kitchenPanel.removeEventListener('toggle', loadKitchen);
  const library = document.createElement('script');
  library.src = 'vendor/three/three.min.js';
  library.onload = startKitchen;
  library.onerror = () => document.querySelector('#escena').textContent = 'No se pudo cargar Three.js.';
  document.head.append(library);
}
kitchenPanel.addEventListener('toggle', loadKitchen);
if (new URLSearchParams(location.search).get('vista') === 'cocina') kitchenPanel.open = true;
loadKitchen();

function startKitchen() {
  const frame = document.querySelector('#escena');
  const canvas = frame.querySelector('canvas');
  const bubble = document.querySelector('#bocadillo');
  const cards = [...document.querySelectorAll('.diario-card a')];
  // x runs across the drawing and z towards its lower edge. Dimensions are approximate.
  const stations = [
    {code:'O', name:'Office', x:-6.1,z:-0.35,w:3.65,d:1.28, angle:Math.PI/2, type:'sink'},
    {code:'X', name:'Chef', x:-0.42,z:-1.22,w:1.65,d:1.65,type:'table'},
    {code:'E1', name:'Entrante 1', x:1.18,z:-1.65,w:1.52,d:.78,angle:Math.PI},
    {code:'A', name:'Aperitivo', x:1.18,z:-.82,w:1.52,d:.81},
    {code:'E2', name:'Entrante 2', x:1.08,z:1.55,w:4.65,d:1.17,angle:Math.PI},
    {code:'P', name:'Pescado', x:3.12,z:-3.35,w:5.48,d:1.02},
    {code:'C', name:'Carne', x:6.36,z:-2.95,w:1.82,d:.85,angle:-Math.PI/2},
    {code:'Pl', name:'Plonge', x:5.62,z:1.53,w:2.28,d:1.18,angle:Math.PI,type:'sink'}
  ];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe8e3d6);
  const camera = new THREE.PerspectiveCamera(42,1,.05,160);
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas,antialias:true}); }
  catch { frame.textContent = 'Esta vista necesita un navegador con WebGL activo.'; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight(0xfffcf1,0x899f9b,2.1));
  const sun = new THREE.DirectionalLight(0xfff0d7,2.4);
  sun.position.set(-5,12,6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.bias = -.0005;
  scene.add(sun);
  const material = (color,metalness=0) => new THREE.MeshStandardMaterial({color,metalness,roughness:.43});
  const steel = material(0xc0caca,.48), trim = material(0x687779,.38);
  const dark = material(0x293337), enamel = material(0xebe8de), tile = material(0xd8d1c1);
  const boxGeo = new THREE.BoxGeometry(1,1,1);
  function box(parent,x,y,z,w,h,d,mat) {
    const mesh = new THREE.Mesh(boxGeo,mat);
    mesh.scale.set(w,h,d);
    mesh.position.set(x,y,z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  // Two adjoining slabs reproduce the step at the lower left of the plan.
  box(scene,0,-.12,-.85,13.65,.24,6.12,tile);
  box(scene,-4.47,-.12,3.04,4.71,.24,1.66,tile);
  const grout = material(0xbdb7ab);
  for(let x=-6.5;x<6.8;x+=.8){
    const end = x < -2.12 ? 3.87 : 2.21;
    box(scene,x,.004,(end-3.91)/2,.012,.008,end+3.91,grout);
  }
  for(let z=-3.6;z<3.87;z+=.8){
    const end = z > 2.21 ? -2.12 : 6.825;
    box(scene,(end-6.825)/2,.004,z,end+6.825,.008,.012,grout);
  }
  box(scene,0,.68,-3.96,13.77,1.36,.1,enamel);
  box(scene,-6.87,.68,0,.1,1.36,7.88,enamel);
  box(scene,6.87,.68,-.85,.1,1.36,6.22,enamel);
  const picked = [];
  function legs(group,w,d){
    for(const x of [-1,1]) for(const z of [-1,1])
      box(group,x*(w/2-.09),.45,z*(d/2-.09),.075,.9,.075,trim);
  }
  function sink(group,w,d){
    const bowlW = Math.min(1.02,w*.55), bowlD = d-.28;
    legs(group,w,d);
    // Recessed basin with steel rim, sloping appearance from the shaded bottom.
    const centre = w*.13;
    for(const side of [-1,1]){
      const edge = centre+side*bowlW/2;
      box(group,(edge+side*w/2)/2,.95,0,Math.abs(side*w/2-edge),.09,d,steel);
      box(group,edge,.79,0,.035,.28,bowlD,trim);
      box(group,centre,.95,side*(d+bowlD)/4,bowlW,.09,(d-bowlD)/2,steel);
      box(group,centre,.79,side*bowlD/2,bowlW,.28,.035,trim);
    }
    box(group,centre,.65,0,bowlW,.04,bowlD,steel);
    box(group,centre,1.15,-d/2+.065,.055,.4,.055,trim);
    box(group,centre,1.34,-d/2+.22,.055,.055,.36,trim);
    box(group,centre,1.29,-d/2+.38,.055,.12,.055,trim);
  }
  function refrigerated(group,w,d){
    box(group,0,.5,0,w-.08,.8,d-.07,trim);
    const doors = Math.max(1,Math.round(w/1.05));
    for(let i=0;i<doors;i++){
      const x = w*((i+.5)/doors-.5);
      box(group,x,.51,d/2,w/doors-.05,.73,.045,steel);
      box(group,x,.78,d/2+.035,w/doors*.52,.04,.055,dark);
    }
    box(group,0,.94,0,w,.09,d,steel);
  }
  stations.forEach(s => {
    const group = new THREE.Group();
    group.position.set(s.x,0,s.z);
    group.rotation.y = s.angle || 0;
    scene.add(group);
    if(s.type==='sink') sink(group,s.w,s.d);
    else if(s.type==='table'){
      legs(group,s.w,s.d);
      box(group,0,.94,0,s.w,.09,s.d,steel);
    } else refrigerated(group,s.w,s.d);
    group.children.forEach(mesh => {mesh.userData.station=s; picked.push(mesh);});
  });
  // Four columns of two gas rings adjacent to the central prep benches.
  box(scene,3.62,.49,-1.22,3.32,.94,1.65,trim);
  const ring = new THREE.TorusGeometry(.23,.045,8,28);
  for(let col=0;col<4;col++) for(let row=0;row<2;row++){
    const x=2.38+col*.83, z=-1.63+row*.82;
    box(scene,x,.99,z,.79,.06,.78,dark);
    const burner=new THREE.Mesh(ring,trim);
    burner.rotation.x=Math.PI/2;
    burner.position.set(x,1.045,z);
    scene.add(burner);
    for(const angle of [0,Math.PI/2]) box(scene,x,1.085,z,.64,.035,.035,dark).rotation.y=angle;
  }
  const oven = new THREE.Group();
  oven.position.set(6.34,0,-1.28);
  oven.rotation.y=-Math.PI/2;
  scene.add(oven);
  box(oven,0,1.03,0,1.32,2.04,.9,steel);
  box(oven,-.11,1.04,.47,.94,1.42,.06,dark);
  for(let i=0;i<4;i++) box(oven,-.13,.58+i*.26,.508,.76,.022,.015,trim);
  box(oven,.32,1.05,.55,.045,.58,.07,steel);
  box(oven,.51,1.63,.47,.19,.28,.04,dark);

  const home = new THREE.Vector3(0,0,0);
  const target = home.clone(), destination = home.clone();
  let yaw=.08, pitch=.95, distance=18, desiredDistance=18, selected=null;
  function homeDistance(){return Math.max(12,21/camera.aspect);}
  const codeOf = text => text.trim().toLocaleUpperCase('es');
  function select(s){
    selected=s;
    destination.set(s.x,.76,s.z);
    desiredDistance=Math.max(5.5,7/camera.aspect);
    bubble.hidden=false;
    bubble.querySelector('strong').textContent=s.name;
    const list=bubble.querySelector('div');
    list.replaceChildren();
    for(const card of cards){
      const title=card.querySelector('h2').textContent;
      const prefix=title.match(/^\s*([^:]+):/);
      if(!prefix || ![s.code,s.name,...(s.code==='X'?['Xef']:[])].map(codeOf).includes(codeOf(prefix[1]))) continue;
      const link=document.createElement('a');
      link.href=card.href;
      link.textContent=title;
      list.append(link);
    }
    if(!list.children.length) list.textContent='Todavía no hay entradas.';
  }
  function overview(){
    selected=null;
    bubble.hidden=true;
    destination.copy(home);
    desiredDistance=homeDistance();
    yaw=.08; pitch=.95;
  }
  bubble.querySelector('button').onclick=overview;
  document.addEventListener('keydown',e=>{if(e.key==='Escape') overview();});
  const ray=new THREE.Raycaster();
  let drag=null;
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    drag={x:e.clientX,y:e.clientY,yaw,pitch,moved:false};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(!drag || !e.isPrimary) return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>4) drag.moved=true;
    if(!drag.moved) return;
    yaw=drag.yaw-dx*.008;
    pitch=THREE.MathUtils.clamp(drag.pitch+dy*.006,.22,1.54);
  };
  canvas.onpointerup=e=>{
    if(!drag || !e.isPrimary) return;
    const click=!drag.moved;
    drag=null;
    if(!click) return;
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height},camera);
    const hit=ray.intersectObjects(picked,false)[0];
    if(hit) select(hit.object.userData.station); else overview();
  };
  canvas.onpointercancel=()=>{drag=null;};
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();
    desiredDistance=THREE.MathUtils.clamp(desiredDistance*Math.exp(Math.sign(e.deltaY)*.12),3,Math.max(32,homeDistance()));
  },{passive:false});
  function resize(){
    if(!kitchenPanel.open || !frame.clientHeight || !frame.clientWidth) return;
    camera.aspect=frame.clientWidth/frame.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(frame.clientWidth,frame.clientHeight,false);
    if(!selected) desiredDistance=distance=homeDistance();
  }
  new ResizeObserver(resize).observe(frame);
  resize(); overview();
  const point=new THREE.Vector3();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(){
    const step=reduced.matches?1:.1;
    target.lerp(destination,step);
    distance+=(desiredDistance-distance)*step;
    camera.position.set(target.x+distance*Math.sin(yaw)*Math.cos(pitch),
      target.y+distance*Math.sin(pitch),target.z+distance*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(target);
    renderer.render(scene,camera);
    if(selected){
      point.set(selected.x,1.16,selected.z).project(camera);
      const x=(point.x+1)*frame.clientWidth/2, y=(1-point.y)*frame.clientHeight/2;
      bubble.style.left=THREE.MathUtils.clamp(x-bubble.offsetWidth/2,6,frame.clientWidth-bubble.offsetWidth-6)+'px';
      bubble.style.top=THREE.MathUtils.clamp(y+8,6,frame.clientHeight-bubble.offsetHeight-6)+'px';
    }
  }
  function updateRendering(){
    if(kitchenPanel.open) resize();
    renderer.setAnimationLoop(kitchenPanel.open ? draw : null);
  }
  kitchenPanel.addEventListener('toggle',updateRendering);
  updateRendering();
}
