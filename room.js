import { GLTFLoader } from './loaders/GLTFLoader.js';
// Voxel cabin. Rendering and staged objects are owned by this module.
export function createRoom(THREE, canvas) {
  const mobilePerformance = window.matchMedia?.('(hover: none), (pointer: coarse)')?.matches ?? (window.innerWidth <= 650);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x718ca6);
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, alpha:false, powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, .8));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const camera = new THREE.PerspectiveCamera(57,1,.1,70);
  camera.position.set(-1.86,2.65,4.98); camera.lookAt(4.25,2.45,-3.15);
  const ambient = new THREE.HemisphereLight(0x93a8c8,0x735d50,.38); scene.add(ambient);
  const fill = new THREE.DirectionalLight(0xffdfb3,.23);fill.position.set(-3,5,6);scene.add(fill);
  // Cool skylight enters by the window, independently of the warm fire and lamps.
  const windowLight = new THREE.PointLight(0xb6c9f4,2.6,8,2);windowLight.position.set(1.45,3.1,-2.3);scene.add(windowLight);
  const skyFill = new THREE.DirectionalLight(0xb4c9ee,.13);skyFill.position.set(2.4,4.8,-2.4);skyFill.target.position.set(0,0,2);scene.add(skyFill,skyFill.target);
  // A faint indirect fill keeps the dark sofa readable without a visible lamp.
  const sofaFill = new THREE.PointLight(0xffd8aa,.9,5,2);sofaFill.position.set(2.82,2.25,3.21);scene.add(sofaFill);
  const fireLight = new THREE.PointLight(0xffa45a,15,9,2);fireLight.position.set(3.25,1.3,-.75);scene.add(fireLight);
  const treeLight = new THREE.PointLight(0xffc66b,0,5,2);scene.add(treeLight);
  const treeFloorLight = new THREE.PointLight(0xffbd65,0,4,2);scene.add(treeFloorLight);
  const giftLight = new THREE.PointLight(0xffbc6b,0,3.2,2);scene.add(giftLight);
  let seed=5731;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const textures=[], materials=[], geometries=[];
  const imported = new Set();
  const loader = new GLTFLoader();
  let disposed = false;
  function disposeModel(model) {
    const gs=new Set(), ms=new Set(), ts=new Set();
    model.traverse(o=>{if(o.geometry) gs.add(o.geometry); for(const mat of (Array.isArray(o.material)?o.material:[o.material])) if(mat){ms.add(mat);for(const value of Object.values(mat))if(value?.isTexture) ts.add(value);}});
    gs.forEach(g=>g.dispose());ts.forEach(t=>t.dispose());ms.forEach(m=>m.dispose());
  }
  function loadModel(path, parent, setup, fallback) {
    loader.load(path, ({scene:model}) => {
      if(disposed){disposeModel(model);return;}
      try { setup(model); parent.add(model); imported.add(model); if(fallback) fallback.visible=false; }
      catch(error){disposeModel(model); console.warn('模型处理失败，继续使用原物件',path,error);}
    },undefined,error=>console.warn('模型加载失败，继续使用原物件',path,error));
  }
  // Palette-textured voxel models must use nearest sampling so their small
  // color cells never bleed into each other at oblique angles.
  function keepVoxelPaletteCrisp(model) {
    model.traverse(o=>{
      if(!o.isMesh)return;
      for(const material of (Array.isArray(o.material)?o.material:[o.material])){
        if(!material)continue;
        for(const texture of [material.map,material.emissiveMap]){
          if(!texture)continue;
          texture.magFilter=THREE.NearestFilter;
          texture.minFilter=THREE.NearestFilter;
          texture.needsUpdate=true;
        }
      }
    });
  }
  function fitBox(model, width, height, depth) {
    model.updateMatrixWorld(true);
    const b=new THREE.Box3().setFromObject(model), size=b.getSize(new THREE.Vector3()), center=b.getCenter(new THREE.Vector3());
    if(!size.x||!size.y||!size.z) throw new Error('空模型');
    model.scale.set(width/size.x,height/size.y,depth/size.z);
    model.position.set(-center.x*model.scale.x,-b.min.y*model.scale.y,-center.z*model.scale.z);
  }

  function pixelTexture(base, light, dark, kind) {
    const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
    g.fillStyle=base;g.fillRect(0,0,128,128);
    if(kind!=='floor')for(let y=0;y<128;y+=4) for(let x=0;x<128;x+=4){const v=rand();g.fillStyle=v<.14?dark:v>.81?light:base;g.globalAlpha=kind==='plaster'?.10:.08+rand()*.12;g.fillRect(x,y,4,4)}g.globalAlpha=1;
    if(kind==='wood'){
      for(let y=0;y<128;y+=32){g.fillStyle='rgba(31,14,8,.32)';g.fillRect(0,y,128,3);g.fillStyle='rgba(244,164,80,.11)';g.fillRect(0,y+3,128,2);}
      for(let i=0;i<46;i++){g.fillStyle=rand()>.5?'rgba(31,14,8,.13)':'rgba(252,176,100,.10)';g.fillRect(Math.floor(rand()*32)*4,Math.floor(rand()*32)*4,(2+Math.floor(rand()*6))*4,2)}
    }
    if(kind==='brick'){
      for(let y=0;y<128;y+=24){g.fillStyle='rgba(27,14,11,.6)';g.fillRect(0,y,128,3);for(let x=(y/24%2)*16;x<128;x+=32)g.fillRect(x,y,3,24);}
    }
    if(kind==='floor'){
      // Long horizontal oak planks with sparse end joints and fine grain.
      for(let y=0;y<128;y+=32){
        g.fillStyle='rgba(64,43,28,.28)';g.fillRect(0,y,128,2);
        const seam=(y/32%2)*54+25;g.fillRect(seam,y,2,32);
        g.fillStyle='rgba(255,237,205,.10)';g.fillRect(0,y+3,128,2);
      }
      for(let i=0;i<42;i++){
        g.fillStyle=rand()>.5?'rgba(84,59,41,.10)':'rgba(249,228,195,.13)';
        g.fillRect(rand()*128,rand()*128,10+rand()*45,1);
      }
    }
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestMipmapNearestFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(kind==='floor'?3:2,kind==='floor'?2:2);textures.push(t);return t;
  }
  const woodTexture=pixelTexture('#c9b28e','#f2e2c7','#9e8a6e','wood');
  const plasterTexture=pixelTexture('#d6cbb9','#e3d8c6','#c7baa5','plaster');
  const floorTexture=pixelTexture('#bcaa94','#d6c4ad','#9b8976','floor');
  const brickTexture=pixelTexture('#beb5aa','#d4ccbf','#9c9388','plaster');
  function mat(color, opts={}){const m=new THREE.MeshStandardMaterial({color,roughness:.95,...opts});materials.push(m);return m;}
  function glow(color,intensity=1){return mat(color,{emissive:color,emissiveIntensity:intensity});}
  const m={
    wall:mat(0xffffff,{map:plasterTexture,emissive:0xb8ac9f,emissiveIntensity:.055}), wood:mat(0xffffff,{map:woodTexture}),floor:mat(0xd6cbb9), brick:mat(0xffffff,{map:brickTexture}),
    trim:mat(0xe2d7c5), trimLight:mat(0xf5e9d7), almostblack:mat(0x393732), black:mat(0x262c2d),
    cream:mat(0xe1cbb0), cloth:mat(0x788079), cloth2:mat(0xa5a89a), rug:mat(0x9a6b5e), gold:mat(0xddb871),
    foliage:mat(0xffffff), pale:mat(0xd8ccb0), snow:glow(0xdbe5ee,.12),
    night:mat(0x527aa2,{emissive:0x345a82,emissiveIntensity:.42}), fir:mat(0x517b7a),
    flame:glow(0xff5b18,2.3),flameMid:glow(0xffa320,3),flameHot:glow(0xffe79d,3),lamp:glow(0xffc26a,2.2),
    red:mat(0x9f3330),green:mat(0x355d39),blue:mat(0x345369),yellow:mat(0xd3a869),star:glow(0xffd586,2.4),
    bark:mat(0x513525),deer:mat(0xb58960),deerLight:mat(0xe4c69d),glass:mat(0x7194a4,{transparent:true,opacity:.08,roughness:.2,depthWrite:false})
  };
  const cube=new THREE.BoxGeometry(1,1,1);geometries.push(cube);
  function box(parent,material,x,y,z,w,h,d,shadow=false){const o=new THREE.Mesh(cube,material);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o;}
  function spriteTexture(){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');const a=g.createRadialGradient(32,32,0,32,32,32);a.addColorStop(0,'rgba(255,239,179,.85)');a.addColorStop(.15,'rgba(255,191,93,.44)');a.addColorStop(.5,'rgba(255,137,38,.09)');a.addColorStop(1,'rgba(255,100,10,0)');g.fillStyle=a;g.fillRect(0,0,64,64);const t=new THREE.CanvasTexture(c);textures.push(t);return t;}
  const haloTex=spriteTexture();
  function halo(x,y,z,size,opacity=.4){const sm=new THREE.SpriteMaterial({map:haloTex,color:0xffbd75,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending});materials.push(sm);const s=new THREE.Sprite(sm);s.position.set(x,y,z);s.scale.set(size,size,1);scene.add(s);return s;}
  const room=new THREE.Group();scene.add(room);
  // The scene fills the viewport like an occupied interior, rather than an open dollhouse.
  box(room,m.wall,0,4.65,-3.75,28,10.0,.4);
  box(room,m.floor,0,-.11,3.7,28,.22,15.5);
  // Continue the wooden interior beyond the camera edges, including the ceiling.
  box(room,m.wall,-7.5,3.70,3,.18,7.7,14);
  box(room,m.wall,4.7,3.70,3,.18,7.7,14);
  const ceiling=mat(0xffffff,{map:plasterTexture,emissive:0xc5b8ac,emissiveIntensity:.12});
  box(room,ceiling,0,7.00,3,28,.22,14);
  // Wall structure, timber posts, and ceiling beams.
  const windowStart=room.children.length;
  // Large gridded floor-to-ceiling window on the left; snowy forest outside.
  const wx=.78,wy=2.89,wz=-3.38,ww=4.24,wh=4.30;
  // A little pixel-painted winter landscape keeps the view bright, independently
  // of the darker interior lighting. Window frames and moving snow stay 3D.
  function windowLandscape(variant=0){
    // Painted on a deliberately small grid so the snow stays crisp at the fixed view.
    const c=document.createElement('canvas');c.width=256;c.height=296;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;
    const sky=g.createLinearGradient(0,0,0,240);
    sky.addColorStop(0,'#5f6fa6');sky.addColorStop(.5,'#96abd0');sky.addColorStop(1,'#d5e3f0');
    g.fillStyle=sky;g.fillRect(0,0,256,296);
    let landscapeSeed=83746+variant*12671;
    const pick=()=>{landscapeSeed=(landscapeSeed*1664525+1013904223)>>>0;return landscapeSeed/4294967296;};
    // Uneven translucent cloud bands and a few distant stars retain a blue-violet sky.
    g.fillStyle='rgba(227,233,247,.19)';
    for(const [x,y,w] of [[-20,48,90],[105,62,63],[186,37,80],[25,92,72],[155,113,79]]){
      g.fillRect(x,y,w,3);g.fillRect(x+8,y-3,w-22,3);g.fillRect(x+19,y+3,w-34,2);
    }
    g.fillStyle='rgba(232,239,255,.42)';
    for(let i=0;i<40;i++){const x=Math.floor(pick()*256),y=Math.floor(pick()*145);g.fillRect(x,y,1,1);}
    const ridge=(color,points)=>{
      g.fillStyle=color;g.beginPath();g.moveTo(0,296);g.lineTo(0,points[0][1]);
      for(const [x,y] of points)g.lineTo(x,y);g.lineTo(256,296);g.closePath();g.fill();
    };
    ridge('#b5c9df',[[0,185],[23,173],[53,181],[83,162],[108,169],[143,153],[174,169],[208,158],[256,177]]);
    ridge('#d3e1ef',[[0,207],[28,195],[56,204],[91,186],[124,199],[163,183],[200,196],[230,186],[256,191]]);
    // Sparse stepped ridgelines catch the pale sky across the far hills.
    for(const [x,y,w] of [[11,196,18],[54,199,15],[87,187,22],[158,184,20],[208,194,18],[235,187,16]]){
      g.fillStyle='#e5eff8';g.fillRect(x,y,w,2);g.fillRect(x+4,y-2,Math.max(3,w-10),2);
      g.fillStyle='#b3c9de';g.fillRect(x+8,y+3,Math.max(3,w-11),1);
    }
    // Staggered, asymmetric blocks form snow-laden boughs at different scales.
    function pine(x,bottom,height,width,green,shadow,snow){
      const top=Math.round(bottom-height);g.fillStyle=shadow;g.fillRect(x-1,top+4,3,height);
      const levels=Math.max(5,Math.round(height/9));
      for(let j=0;j<levels;j++){
        const y=Math.round(top+j*height/(levels+1)), half=Math.round(2+width*(j+1)/levels);
        const left=half-Math.floor(pick()*3),right=half-Math.floor(pick()*4);
        const h=Math.max(4,Math.round(height/(levels+1)+3));
        g.fillStyle=shadow;g.fillRect(x-left-1,y+2,left+right+2,h);
        g.fillStyle=green;g.fillRect(x-left,y,left+right,h-1);
        g.fillRect(x-left-2,y+3,3,Math.max(2,h-4));g.fillRect(x+right,y+4,2,Math.max(2,h-4));
        g.fillStyle=snow;
        const sl=Math.max(2,Math.round(left*(.44+pick()*.28)));
        const sr=Math.max(2,Math.round(right*(.28+pick()*.35)));
        g.fillRect(x-left+2,y+1,sl,1+Math.floor(pick()*2));
        if(j%3!==1)g.fillRect(x+1+Math.floor(pick()*2),y+2,sr,1);
      }
    }
    // Small misty silhouettes far away, then more distinct trees in midground.
    for(let x=-8;x<267;x+=9+Math.floor(pick()*9))
      pine(x,207+Math.floor(pick()*10),19+Math.floor(pick()*19),4+Math.floor(pick()*4),'#a0b6ce','#94aec8','#d7e3ef');
    // Thin blue-white mist softens only the distant trees.
    g.fillStyle='rgba(225,239,252,.16)';g.fillRect(0,196,256,18);
    ridge('#c8d9e9',[[0,228],[26,220],[57,227],[87,216],[121,224],[154,213],[189,222],[225,211],[256,219]]);
    for(let x=-4;x<267;x+=16+Math.floor(pick()*14))
      pine(x,238+Math.floor(pick()*11),38+Math.floor(pick()*22),8+Math.floor(pick()*6),'#7697a9','#5f8196','#d9e8ef');
    ridge('#e3edf5',[[0,251],[29,241],[62,247],[94,237],[130,247],[163,238],[197,248],[230,239],[256,243]]);
    // Foreground trees sit further apart; snow shadows keep branches legible.
    for(const [x,b,h,w] of [[3,265,60,17],[41,261,48,13],[77,266,66,18],[124,259,51,15],[165,265,62,17],[212,262,47,13],[252,266,61,17]])
      pine(x+(variant?Math.floor(pick()*15)-7:0),b,h,w,'#5d8092','#4e6e83','#e8f1f6');
    // Flecks of settled snow and shadow separate nearby boughs from one another.
    for(const [x,y,w] of [[0,245,13],[33,239,12],[70,243,14],[117,238,14],[157,242,14],[207,239,12],[247,242,9]]){
      g.fillStyle='#f3f9fb';g.fillRect(x,y,w,2);g.fillRect(x+3,y-2,Math.max(3,w-7),2);
      g.fillStyle='#9ab6c7';g.fillRect(x+2,y+4,Math.max(3,w-4),1);
    }
    ridge('#edf4f8',[[0,273],[26,266],[54,270],[82,264],[115,271],[149,261],[180,268],[209,261],[236,267],[256,263]]);
    // Blue shadows and small bright edges make the nearest snowbank feel uneven.
    for(const [x,y,w] of [[3,280,30],[43,272,24],[72,286,34],[116,277,20],[144,284,32],[185,274,27],[217,283,31]]){
      g.fillStyle='#c8dce9';g.fillRect(x,y,w,2);g.fillRect(x+3,y+2,w-12,1);
      g.fillStyle='#f7fbfc';g.fillRect(x+2,y-1,Math.max(3,w-9),1);
    }
    // Closer snowdrifts have irregular, cool shadows and bright stepped crests.
    for(const [x,y,w] of [[10,289,35],[57,280,31],[99,290,39],[154,278,34],[205,291,38]]){
      g.fillStyle='#bdd4e5';g.fillRect(x,y,w,2);g.fillRect(x+5,y+2,Math.max(2,w-15),1);
      g.fillStyle='#f8fcff';g.fillRect(x+2,y-2,Math.max(3,w-7),2);
    }
    for(let i=0;i<85;i++){
      const x=Math.floor(pick()*256),y=267+Math.floor(pick()*29);
      g.fillStyle=i%3?'#d4e5ef':'#fafdfd';g.fillRect(x,y,1+(i%4===0?1:0),1);
    }
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
    t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;textures.push(t);return t;
  }
  const landscapeMaterial=new THREE.MeshBasicMaterial({map:windowLandscape(),toneMapped:false});
  materials.push(landscapeMaterial);
  box(room,landscapeMaterial,wx,wy,wz-.05,ww,wh,.06);
  for(const x of [wx-ww/2,wx+ww/2])box(room,m.trimLight,x,wy,wz+.15,.19,wh+.3,.24);
  for(const y of [wy-wh/2,wy+wh/2])box(room,m.trimLight,wx,y,wz+.15,ww+.2,.22,.25);
  for(const x of [wx-ww/6,wx+ww/6])box(room,m.trimLight,x,wy,wz+.18,.12,wh,.18);
  for(const y of [2.15,3.55])box(room,m.trimLight,wx,y,wz+.19,ww,.12,.18);
  // Window casing and pane highlights give the wide glass depth and scale.
  const glassGleam=mat(0xdcebf3,{emissive:0xb5d6e9,emissiveIntensity:.25,transparent:true,opacity:.45,depthWrite:false});
  for(const x of [wx-ww/3+.12,wx+.12,wx+ww/3+.12])box(room,glassGleam,x,4.04,wz+.22,.022,.76,.015);
  // A fine line of warm lights on the sill.
  const sillGlow=mat(0xffdf9a,{emissive:0xffbc55,emissiveIntensity:.8});
  for(let i=0;i<19;i++){
    const x=wx-ww*.45+i*ww*.05;
    box(room,i%5===0?m.red:sillGlow,x,.83,wz+.47,.055,.055,.055);
  }
  const firstWindowParts=room.children.slice(windowStart);
  const windowDecorationStart=room.children.length;
  // A garland and a strand of tiny warm lights frame the cool window view.
  // These belong to the room; the tree's lights remain a separate gesture stage.
  const windowEvergreen=mat(0x47664c);
  const windowBulb=new THREE.MeshBasicMaterial({color:0xffd695,toneMapped:false});materials.push(windowBulb);
  for(let i=0;i<=40;i++){
    const x=wx-ww*.49+i*ww*.98/40;
    const y=5.07-.16*Math.sin(i/40*Math.PI);
    box(room,windowEvergreen,x,y,wz+.43,.14,.09,.08);
    if(i%2===0){
      const by=y-.035;
      box(room,windowBulb,x,by,wz+.50,.055,.055,.05);
      if(i%6===0)halo(x,by,wz+.56,.38,.26);
    }
  }
  for(const side of [-1,1])for(let i=0;i<11;i++){
    const x=wx+side*(ww/2+.04), y=4.88-i*.34;
    box(room,windowBulb,x,y,wz+.30,.045,.045,.05);
    if(i%3===0)halo(x,y,wz+.36,.32,.23);
  }
  // Continue the same pixel-paned window onto the perpendicular wall by the corner.
  const windowRight=new THREE.Group();windowRight.position.set(4.34,0,.58);windowRight.rotation.y=-Math.PI/2;room.add(windowRight);
  const rightLandscape=new THREE.MeshBasicMaterial({map:windowLandscape(1),toneMapped:false});materials.push(rightLandscape);
  for(const item of [...firstWindowParts,...room.children.slice(windowDecorationStart,-1)]){
    const copy=item.clone();if(copy.material===landscapeMaterial)copy.material=rightLandscape;
    copy.position.x-=wx;copy.position.z-=wz;windowRight.add(copy);
  }
  // Two depths of floating pixels: distant snow is finer, closer flakes are fewer.
  const flakes=[];
  const farSnow=new THREE.MeshBasicMaterial({color:0xdde8fb,transparent:true,opacity:.58,toneMapped:false,depthWrite:false});
  const nearSnow=new THREE.MeshBasicMaterial({color:0xf5f9ff,transparent:true,opacity:.94,toneMapped:false,depthWrite:false});
  materials.push(farSnow,nearSnow);
  for(let i=0;i<106;i++){
    const near=i%4===0, x=wx-ww*.48+rand()*ww*.96,y=wy-wh*.46+rand()*wh*.92;
    const size=near?.028+rand()*.025:.012+rand()*.012;
    const speed=near?.18+rand()*.13:.07+rand()*.09,phase=rand()*9;
    const o=box(room,near?nearSnow:farSnow,x,y,wz+(near?.10:.06),size,size,.008);flakes.push({o,x:o.position.x,y,phase,speed});
    const copy=o.clone();copy.position.x-=wx;copy.position.z-=wz;windowRight.add(copy);
    const otherY=wy-wh*.46+rand()*wh*.92;copy.position.y=otherY;flakes.push({o:copy,x:copy.position.x,y:otherY,phase:phase+1,speed:speed*.9});
  }
  // Small brass wall sconces cast localized warmth without coloring the whole room.
  const brass=mat(0xb8945e,{metalness:.35,roughness:.42});
  const warmWhite=mat(0xffe3a0,{emissive:0xffc878,emissiveIntensity:.6});
  for(const x of [-1.55]){
    box(room,brass,x,3.64,-3.29,.12,.32,.12);
    box(room,brass,x,3.84,-3.17,.22,.05,.26);
    box(room,warmWhite,x,3.96,-3.15,.16,.22,.16);
    halo(x,3.96,-3.05,.75,.32);
  }
  // Fireplace and mantel are mounted on the perpendicular right-hand wall.
  const fireplaceStart=room.children.length, fireHalos=[];
  const fx=3.48,fz=-3.10;
  box(room,m.brick,fx,1.36,fz,3.18,2.72,.68);
  box(room,m.black,fx,.95,fz+.37,1.92,1.62,.08);
  box(room,m.almostblack,fx,.78,fz+.43,1.66,1.2,.06);
  for(let row=0;row<6;row++)for(let col=0;col<7;col++){
    const xx=fx-1.35+col*.45+(row%2)*.2, yy=.22+row*.4;
    if(xx>fx+1.52)continue;
    if(row<4&&Math.abs(xx-fx)<.94)continue;
    box(room,(row+col)%4===0?m.trimLight:m.brick,xx,yy,fz+.4,.41,.32,.08);
  }
  box(room,m.trim,fx,2.78,fz+.12,3.52,.20,.95);
  box(room,m.trimLight,fx,2.90,fz+.13,3.65,.10,1.0);
  box(room,m.trim,fx,.12,fz+.57,3.6,.20,1.28);
  // Fire layered from large angular pixels, and logs.
  box(room,m.bark,fx,.37,fz+.57,1.45,.20,.28);
  box(room,m.bark,fx-.1,.46,fz+.6,1.20,.15,.24);
  const flames=[];
  for(let i=0;i<19;i++){const x=fx-.63+rand()*1.26,y=.48+rand()*.69,s=.12+rand()*.16;const f=box(room,[m.flame,m.flameMid,m.flameHot][i%3],x,y,fz+.62+i*.001,s,s*(1.3+rand()),.08);flames.push({o:f,baseY:y,baseScale:f.scale.y,phase:rand()*8});}
  fireHalos.push(halo(fx,1.15,fz+.8,3.4,.20));
  // Iron grate and stacked split logs make the hearth read as a fireplace.
  const iron=mat(0x39332d,{metalness:.35,roughness:.72});
  box(room,iron,fx,.40,fz+.77,1.55,.09,.07);
  for(let i=-3;i<=3;i++)box(room,iron,fx+i*.22,.59,fz+.77,.055,.42,.06);
  box(room,iron,fx,.78,fz+.77,1.50,.05,.07);
  for(const x of [fx-.65,fx+.65])box(room,iron,x,.28,fz+.77,.08,.22,.08);
  // Mantel: hanging stockings, candles, framed winter painting and garland.
  for(const x of [fx-1.08,fx-.38,fx+.36,fx+1.06]){
    box(room,m.red,x,2.48,fz+.64,.26,.55,.12);
    box(room,m.red,x+.08,2.25,fz+.66,.38,.16,.14);
    box(room,m.pale,x,2.75,fz+.67,.32,.10,.15);
  }
  for(const x of [fx-1.35,fx+1.35]){box(room,m.cream,x,3.1,fz+.2,.16,.35,.16);box(room,m.lamp,x,3.31,fz+.2,.08,.12,.08);fireHalos.push(halo(x,3.31,fz+.35,.62,.52));}
  box(room,m.trim,fx,4.0,fz-.04,1.92,1.28,.14);box(room,m.night,fx,4.0,fz+.05,1.65,1.02,.08);
  box(room,m.snow,fx,3.69,fz+.11,1.5,.13,.03);
  for(const [x,y,w,h] of [[-.42,3.82,.48,.3],[.15,3.91,.46,.49],[.5,3.82,.4,.29]])box(room,m.fir,fx+x,y,fz+.15,w,h,.04);
  for(let i=0;i<19;i++){const x=fx-1.55+i*.17;box(room,i%4===0?m.red:m.green,x,2.84-.12*Math.sin(i/18*Math.PI),fz+.67,.17,.14,.13);}
  // Mantel additions: layered foliage, miniature framed art and candle group.
  for(let i=0;i<32;i++){
    const x=fx-1.6+i*.1;
    box(room,i%5===0?m.gold:m.green,x,2.96+.04*Math.sin(i*.65),fz+.45,.11,.11,.18);
  }
  for(const [dx,dy] of [[-.5,.04],[-.35,.14],[-.2,.0],[.25,.06],[.42,.16]]){
    box(room,m.gold,fx+dx,3.04+dy,fz+.42,.08,.08,.08);
  }
  // Layered evergreen boughs and a single deep-red bow on the visible end.
  const mantelFirDark=mat(0x264b36),mantelFirLight=mat(0x567550);
  for(let i=0;i<35;i++){
    const x=fx-1.58+i*.093, y=2.99+.035*Math.sin(i*.72);
    box(room,i%3===0?mantelFirLight:mantelFirDark,x,y,fz+.58,.13,.13,.20);
    if(i%2===0)box(room,m.green,x+.02,y-.08,fz+.67,.09,.12,.12);
    if(i%6===1){
      box(room,warmWhite,x,y+.01,fz+.72,.055,.055,.055);
      fireHalos.push(halo(x,y+.02,fz+.77,.29,.25));
    }
  }
  const bowX=fx+1.12,bowZ=fz+.77,mantelBowRed=mat(0x842d2b),mantelBowHighlight=mat(0xad4b3d);
  box(room,mantelBowRed,bowX,2.91,bowZ,.12,.12,.08);
  for(const side of [-1,1]){
    box(room,mantelBowRed,bowX+side*.14,2.96,bowZ,.19,.14,.08);
    box(room,mantelBowHighlight,bowX+side*.19,2.96,bowZ+.045,.055,.08,.015);
    box(room,mantelBowRed,bowX+side*.055,2.77,bowZ,.075,.24,.06);
    box(room,mantelBowRed,bowX+side*.09,2.67,bowZ,.07,.08,.06);
  }
  // Candle clusters and a little snow figure give the mantel a lived-in scale.
  for(const [dx,height] of [[-.95,.25],[-.76,.34],[-.57,.20],[.88,.23],[1.03,.31]]){
    box(room,m.cream,fx+dx,2.96+height/2,fz+.18,.10,height,.10);
    box(room,m.lamp,fx+dx,2.99+height,fz+.18,.045,.075,.045);
  }
  box(room,m.snow,fx+.45,3.12,fz+.18,.22,.24,.18);
  box(room,m.snow,fx+.45,3.31,fz+.18,.16,.16,.15);
  box(room,m.red,fx+.45,3.23,fz+.275,.18,.045,.025);
  box(room,m.black,fx+.45,3.42,fz+.18,.19,.06,.16);
  box(room,m.black,fx+.45,3.47,fz+.18,.13,.08,.13);
  // Pivot the whole fireplace assembly ninety degrees around the room corner.
  // This makes the window and fireplace sit on genuinely perpendicular walls.
  const fireplaceParts=room.children.slice(fireplaceStart);
  const fireplaceWall=new THREE.Group();
  fireplaceWall.position.set(-5.25,0,-3.45);fireplaceWall.rotation.y=0;room.add(fireplaceWall);
  for(const part of fireplaceParts){room.remove(part);part.position.x-=1.9;part.position.z+=3.55;fireplaceWall.add(part);}
  for(const h of fireHalos){scene.remove(h);h.position.x-=1.9;h.position.z+=3.55;fireplaceWall.add(h);}
  scene.remove(fireLight);fireLight.position.set(fx-1.9,1.3,fz+4.85);fireplaceWall.add(fireLight);
  // Pixel-detail bookshelf, books and little fireside implements.
  const shelfWood=mat(0xffffff,{map:pixelTexture('#303236','#636366','#18191b','wood')});
  const shelfShadow=mat(0x1d1f21),bookPage=mat(0xd0bea0);
  const bsx=-1.29, bsz=-2.48;
  const bookshelf=new THREE.Group();bookshelf.position.set(bsx,0,bsz);bookshelf.scale.y=.86;room.add(bookshelf);
  const shelfContents=new THREE.Group();shelfContents.position.set(-bsx,0,-bsz);bookshelf.add(shelfContents);
  box(shelfContents,shelfShadow,bsx,1.29,bsz-.18,1.17,2.58,.09);
  for(const dx of [-.55,.55])box(shelfContents,shelfWood,bsx+dx,1.29,bsz,.10,2.58,.42);
  for(const y of [.08,.63,1.18,1.73,2.28,2.55])box(shelfContents,shelfWood,bsx,y,bsz,1.17,.08,.44);
  const bookMats=[m.green,m.red,m.blue,m.cream,m.cloth2,m.gold];
  for(let row=0;row<4;row++){
    for(let i=0;i<8;i++){
      const x=bsx-.46+i*.13,h=.26+((i*7+row*3)%4)*.045, y=.12+row*.55+h/2;
      box(shelfContents,bookMats[(i+row*2)%bookMats.length],x,y,bsz+.08,.10,h,.23);
      box(shelfContents,bookPage,x,y+h*.23,bsz+.205,.08,.018,.012);
    }
  }
  box(shelfContents,m.green,bsx-.27,2.67,bsz,.19,.19,.18);
  box(shelfContents,m.cloth2,bsx-.27,2.80,bsz,.13,.09,.13);
  // Scented candle in a small glass jar, carried with the editable bookshelf.
  const scentJar=mat(0xa98567),scentWax=mat(0xe7d6b6);
  const scentCandle=new THREE.Group();scentCandle.position.set(bsx,2.59,bsz+.04);scentCandle.scale.setScalar(.78);shelfContents.add(scentCandle);
  box(scentCandle,scentJar,0,.11,0,.16,.22,.16);
  box(scentCandle,scentWax,0,.225,0,.13,.025,.13);
  box(scentCandle,m.almostblack,0,.255,0,.02,.045,.02);
  const scentFlame=box(scentCandle,m.flameHot,0,.30,0,.035,.07,.035);
  const scentLight=new THREE.PointLight(0xffbd76,.55,1.6,2);scentLight.position.set(0,.34,.12);scentCandle.add(scentLight);
  // Framed woodland painting on the side wall.
  const paintingFrame=mat(0xb18b63,{metalness:.12,roughness:.65});
  const paintingSky=mat(0x7b91a1,{emissive:0x445c6e,emissiveIntensity:.12});
  const paintingSnow=mat(0xb4c2c3);
  const px=4.55,pz=3.90,py=3.55;
  box(room,paintingFrame,px,py,pz,.13,1.22,1.7);
  box(room,paintingSky,px-.08,py,pz,.03,1.03,1.48);
  box(room,paintingSnow,px-.105,py-.35,pz,.02,.22,1.34);
  for(let i=0;i<5;i++){
    const z=pz-.53+i*.26, h=.28+(i%3)*.13;
    box(room,m.fir,px-.13,py-.24+h*.5,z,.03,h,.11);
  }
  // Hanging warm lanterns and visible roof beams.
  function lantern(x,y,z){
    box(room,m.trim,x,y+.42,z,.045,.83,.045);box(room,m.almostblack,x,y+.01,z,.39,.07,.39);
    box(room,m.lamp,x,y+.20,z,.26,.36,.26);box(room,m.almostblack,x,y+.40,z,.39,.07,.39);
    for(const dx of [-.16,.16])for(const dz of [-.16,.16])box(room,m.almostblack,x+dx,y+.20,z+dz,.045,.4,.045);
    halo(x,y+.22,z+.1,1.6,.65);
  }
  // Pixel-textured cuboid furniture keeps edges and material detail on the same visual grid.
  function furnitureTexture(base, highlight, shadow, weave=false){
    const c=document.createElement('canvas');c.width=c.height=64;
    const g=c.getContext('2d');g.fillStyle=base;g.fillRect(0,0,64,64);
    let localSeed=1537;
    const noise=()=>{localSeed=(localSeed*1664525+1013904223)>>>0;return localSeed/4294967296;};
    for(let y=0;y<64;y+=2)for(let x=0;x<64;x+=2){
      const n=noise();g.fillStyle=n<.27?shadow:highlight;g.globalAlpha=.08+noise()*.15;g.fillRect(x,y,2,2);
    }
    g.globalAlpha=1;
    if(weave){for(let y=0;y<64;y+=8){g.fillStyle='rgba(255,245,223,.10)';g.fillRect(0,y,64,2);}}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;
    t.minFilter=THREE.NearestMipmapNearestFilter;t.wrapS=t.wrapT=THREE.RepeatWrapping;textures.push(t);return t;
  }
  const sofaTex=furnitureTexture('#292b2c','#61605d','#111517',true);
  const pillowTex=furnitureTexture('#ded5c9','#f7eee2','#887c73',true);
  const woodDetailTex=furnitureTexture('#9b8266','#c9b598','#5b493a');
  const sofaFabric=mat(0xffffff,{map:sofaTex}), cushionFabric=mat(0xffffff,{map:pillowTex});
  const sofaSeam=mat(0x191b1d),sofaPiping=mat(0x505151), furnitureWood=mat(0xffffff,{map:woodDetailTex});
  const throwDark=mat(0x613d39),throwRed=mat(0x9b514a),throwPale=mat(0xc6ac96);
  const chair=new THREE.Group();chair.position.set(3.45,0,3.65);chair.rotation.y=-Math.PI/2;room.add(chair);
  // Stepped armrests, narrow piping, separate cushions, and square stitched pillows.
  box(chair,sofaSeam,0,.32,0,2.40,.46,1.44);
  box(chair,sofaFabric,0,.48,0,2.30,.40,1.42);
  box(chair,sofaFabric,0,1.17,-.54,2.24,1.14,.38);
  box(chair,sofaPiping,0,1.74,-.54,2.26,.06,.39);
  for(const x of [-.50,.50]){
    box(chair,sofaSeam,x,.73,.08,.98,.24,1.19);
    box(chair,sofaFabric,x,.77,.08,.96,.23,1.16);
    box(chair,sofaFabric,x,1.25,-.31,.95,.86,.24);
    box(chair,sofaPiping,x,1.68,-.18,.91,.035,.035);
    box(chair,sofaPiping,x,.88,.67,.90,.035,.025);
  }
  for(const x of [-1.04,1.04]){
    box(chair,sofaFabric,x,.86,.04,.34,.78,1.40);
    box(chair,sofaPiping,x,1.27,.04,.41,.12,1.40);
    box(chair,sofaSeam,x,1.20,.72,.36,.035,.03);
  }
  for(const x of [-.88,.88])for(const z of [-.52,.52])box(chair,m.bark,x,.12,z,.11,.24,.11);
  // Rounded pixel cushions: a softly bulging voxel surface with stepped edges.
  const pillowFabric=mat(0xffffff,{map:pillowTex});
  for(const [x,y,z,w,h,tilt] of [[-.53,1.18,-.07,.64,.56,-.09],[.52,1.18,-.07,.62,.54,.08]]){
    const pillow=new THREE.Group();pillow.position.set(x,y,z);pillow.rotation.z=tilt;chair.add(pillow);
    const n=13,cells=[];
    for(let row=0;row<n;row++)for(let col=0;col<n;col++){
      const nx=(col+.5-n/2)/(n/2),ny=(row+.5-n/2)/(n/2);
      if(Math.abs(nx)**3.2+Math.abs(ny)**3.2>1)continue;
      const puff=Math.sqrt(Math.max(0,1-Math.min(1,(nx*nx+ny*ny)/1.55)));
      const front=.10+.16*puff, back=-.09;
      cells.push({x:nx*w/2,y:ny*h/2,z:(front+back)/2,d:front-back,puff});
    }
    const voxels=new THREE.InstancedMesh(cube,pillowFabric,cells.length);
    const block=new THREE.Object3D(),color=new THREE.Color();
    cells.forEach((cell,i)=>{
      block.position.set(cell.x,cell.y,cell.z);block.scale.set(w/n*1.02,h/n*1.02,cell.d);block.updateMatrix();
      voxels.setMatrixAt(i,block.matrix);
      color.setHex(cell.puff>.85?0x676767:cell.puff>.65?0x505153:0x383a3b);
      voxels.setColorAt(i,color);
    });
    voxels.instanceMatrix.needsUpdate=true;voxels.instanceColor.needsUpdate=true;voxels.receiveShadow=true;pillow.add(voxels);
    // Short near-black creases draw the soft fabric inward at the edges.
    const crease=mat(0x262728);
    for(const side of [-1,1])for(let i=0;i<3;i++)
      box(pillow,crease,side*(w*.36-i*.025),-h*.18+i*.025,.18+i*.008,.045,.012,.012);
  }
  // A square-grid tartan throw folds over the arm and front of the sofa.
  box(chair,throwDark,1.04,1.355,.10,.45,.045,1.02);
  box(chair,throwDark,1.04,.97,.64,.45,.75,.05);
  for(const x of [.86,1.00,1.14]){
    box(chair,throwRed,x,1.38,.10,.065,.012,1.02);
    box(chair,throwRed,x,.97,.67,.065,.75,.012);
  }
  for(const z of [-.26,.04,.34])box(chair,throwPale,1.04,1.39,z,.45,.012,.045);
  for(const y of [.68,.94,1.20])box(chair,throwPale,1.04,y,.68,.45,.045,.012);
  // Folded stepped lengths and fringe keep the cloth irregular and visibly draped.
  for(const [x,drop] of [[.86,.12],[.95,.04],[1.05,.10],[1.14,.02],[1.21,.08]]){
    box(chair,throwDark,x,.55-drop/2,.68,.075,.12+drop,.045);
    box(chair,throwPale,x,.48-drop,.705,.018,.08,.018);
  }
  for(const x of [.86,1.00,1.14])box(chair,throwRed,x,.70,.69,.06,.50,.014);
  for(const z of [-.32,.00,.30])box(chair,throwDark,1.04,1.405,z,.43,.022,.055);

  // Tea table and small objects stay in one coordinate system so framing can move them together.
  const tx=1.55,tz=3.47;
  const tableEdge=mat(0x6d5949), tableHighlight=mat(0xb9a186);
  const tableFallback=new THREE.Group();room.add(tableFallback);
  box(tableFallback,tableEdge,tx,.54,tz,1.68,.14,1.06);
  box(tableFallback,furnitureWood,tx,.62,tz,1.60,.10,.98);
  box(tableFallback,tableHighlight,tx,.675,tz,1.56,.025,.95);
  for(const dx of [-.68,.68])for(const dz of [-.41,.41])box(tableFallback,furnitureWood,tx+dx,.27,tz+dz,.12,.54,.12);
  box(tableFallback,furnitureWood,tx,.16,tz,1.34,.08,.82);
  // Light oak modern table model; its top stays level with the existing objects.
  const tableModel=new THREE.Group();tableModel.position.set(tx,0,tz);room.add(tableModel);
  loadModel('./assets/interior/ap_coffee_table.glb',tableModel,model=>{
    keepVoxelPaletteCrisp(model);fitBox(model,1.68,.688,1.06);
    model.traverse(part=>{
      if(!part.isMesh)return;
      for(const material of (Array.isArray(part.material)?part.material:[part.material])){
        if(material?.emissive){material.emissive.set(0xb5a791);material.emissiveIntensity=.20;}
      }
    });
  },tableFallback);
  lantern(-5.6,1.15,.9);
  // A small stepped candle and a wine glass, kept apart on the tabletop.
  const lx=tx-.25,lz=tz-.25;
  const candleWax=mat(0xe5d0ac,{emissive:0x8d673d,emissiveIntensity:.25});
  const candleTop=mat(0xffe2b3,{emissive:0x8d673d,emissiveIntensity:.3}),candleHolder=mat(0xa3835e);
  box(room,candleHolder,lx,.705,lz,.22,.025,.20);
  // A crossed section and little wax rim soften the pixel silhouette.
  box(room,candleWax,lx,.835,lz,.105,.24,.15);
  box(room,candleWax,lx,.835,lz,.15,.24,.105);
  box(room,candleTop,lx,.958,lz,.105,.012,.10);
  box(room,m.almostblack,lx,.977,lz,.018,.035,.018);
  const candleFlame=new THREE.Group();candleFlame.position.set(lx,.993,lz);room.add(candleFlame);
  box(candleFlame,m.flameMid,0,.035,0,.045,.07,.04);
  box(candleFlame,m.flameMid,.008,.084,0,.025,.04,.025);
  box(candleFlame,m.flameHot,0,.022,.01,.022,.04,.022);
  const tableHalo=halo(lx,1.04,lz+.10,.62,.20);
  const tableLight=new THREE.PointLight(0xffad59,1.1,3,2);tableLight.position.set(lx,1.07,lz);scene.add(tableLight);
  const glassEdge=mat(0xd3d7d1,{emissive:0x353b3d,emissiveIntensity:.18});
  const wine=mat(0x861d35),wineHighlight=mat(0xb54148);
  const glassX=tx+.23,glassZ=tz-.15;
  box(room,glassEdge,glassX,.706,glassZ,.18,.018,.14);
  box(room,glassEdge,glassX,.785,glassZ,.028,.15,.028);
  // Stepped bowl: the dark-red wine is framed by a bright, thin glass rim.
  box(room,glassEdge,glassX,.875,glassZ,.12,.045,.10);
  box(room,wine,glassX,.925,glassZ,.15,.10,.12);
  box(room,wineHighlight,glassX,.977,glassZ,.14,.012,.11);
  for(const side of [-1,1]){
    for(const depth of [-1,1])box(room,glassEdge,glassX+side*.085,.945,glassZ+depth*.07,.016,.16,.016);
    box(room,glassEdge,glassX,1.025,glassZ+side*.07,.19,.018,.018);
    box(room,glassEdge,glassX+side*.085,1.025,glassZ,.018,.018,.14);
  }
  // A small biscuit plate remains on the table.
  box(room,m.cream,tx+.43,.704,tz+.22,.36,.025,.30);
  const biscuit=mat(0xb28254),chip=mat(0x664332);
  for(const [dx,dz] of [[-.07,-.03],[.045,-.06],[.005,.055]]){
    box(room,biscuit,tx+.43+dx,.728,tz+.22+dz,.085,.025,.085);
    box(room,chip,tx+.43+dx+.015,.743,tz+.22+dz,.018,.008,.018);
  }
  // A softly lit wreath stands where the potted plant used to be.
  const plantFallback=new THREE.Group();plantFallback.position.set(3.70,0,1.50);room.add(plantFallback);
  const wreath=new THREE.Group();wreath.position.z=-.25;wreath.scale.setScalar(1.3);plantFallback.add(wreath);
  const wreathGreens=[mat(0x214c32),mat(0x315e3b),mat(0x3c7048),mat(0x557d4e)];
  const wreathRed=mat(0x8e302d),wreathGold=mat(0xcda85c),wreathBulb=glow(0xffc66d,1.8);
  const wreathX=0,wreathY=.60,wreathZ=0;
  for(let i=0;i<40;i++){
    const a=i*Math.PI*2/40,r=.40+(i%3-1)*.014;
    box(wreath,wreathGreens[i%4],wreathX,wreathY+Math.sin(a)*r,wreathZ+Math.cos(a)*r,.12,.13,.13);
    if(i%2===0)box(wreath,wreathGreens[(i+1)%4],wreathX-.045,wreathY+Math.sin(a)*(r+.055),wreathZ+Math.cos(a)*(r+.055),.10,.095,.095);
    if(i%7===1)box(wreath,i%2?wreathRed:wreathGold,wreathX-.075,wreathY+Math.sin(a)*r,wreathZ+Math.cos(a)*r,.055,.065,.065);
    if(i%5===0)box(wreath,wreathBulb,wreathX-.14,wreathY+Math.sin(a)*r,wreathZ+Math.cos(a)*r,.05,.05,.05);
  }
  box(wreath,wreathRed,wreathX-.09,wreathY-.38,wreathZ,.08,.10,.12);
  for(const side of [-1,1]){
    box(wreath,wreathRed,wreathX-.08,wreathY-.36,wreathZ+side*.14,.08,.14,.20);
    box(wreath,wreathRed,wreathX-.08,wreathY-.50,wreathZ+side*.08,.08,.19,.07);
  }
  const wreathLight=new THREE.PointLight(0xffb96d,.7,1.7,2);wreathLight.position.set(-.25,.63,.05);wreath.add(wreathLight);
  // A tiered pixel fir. Separate green branches leave visual space for ornaments.
  const tree=new THREE.Group();tree.position.set(2.05,0,-.84);room.add(tree);
  const treeFallback=new THREE.Group();tree.add(treeFallback);
  const trunk=box(treeFallback,m.bark,0,.42,0,.34,.84,.34);
  const leafGeo=new THREE.BoxGeometry(1,1,1);geometries.push(leafGeo);
  const leafCount=14500;
  const foliage=new THREE.InstancedMesh(leafGeo,m.foliage,leafCount);treeFallback.add(foliage);
  const ob=new THREE.Object3D(),color=new THREE.Color();
  const greens=[0x17482f,0x1e5235,0x275b3a,0x30663f,0x397348,0x27563a,0x477e4c];
  const treeBottom=.56,treeHeight=3.48;
  function firRadius(y){
    const t=Math.max(0,Math.min(1,(y-treeBottom)/treeHeight));
    const tier=((y-treeBottom)/.57)%1;
    return (.14+1.30*(1-t))*(.79+.21*(1-tier));
  }
  // Small clustered branch tips keep the fir silhouette varied and detailed.
  const leaves=[],clusters=[];
  for(let i=0;i<320;i++){
    const y=treeBottom+rand()*treeHeight,a=rand()*Math.PI*2;
    clusters.push({y,a,rr:firRadius(y)*(.70+rand()*.23)});
  }
  for(let i=0;i<leafCount;i++){
    let y,a,rr;
    if(i%2===0){
      const cluster=clusters[Math.floor(i/2)%clusters.length];
      y=Math.max(treeBottom,Math.min(treeBottom+treeHeight,cluster.y+(rand()-.5)*.26));
      a=cluster.a+(rand()-.5)*.36;
      rr=Math.max(0,Math.min(firRadius(y)*1.06,cluster.rr+(rand()-.5)*.22));
    } else {
      y=treeBottom+rand()*treeHeight;a=rand()*Math.PI*2;rr=Math.sqrt(rand())*firRadius(y);
    }
    const cell=.072+rand()*.023;
    const phase=((a-y*8)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)/(Math.PI*2);
    leaves.push({y,a,rr,cell,start:.045+.72*(y-treeBottom)/treeHeight+.10*phase});
    ob.position.set(Math.cos(a)*rr,y,Math.sin(a)*rr);ob.scale.set(cell,cell*.85,cell);
    ob.rotation.set(0,0,0);ob.updateMatrix();foliage.setMatrixAt(i,ob.matrix);
    color.setHex(greens[Math.floor(rand()*greens.length)]);foliage.setColorAt(i,color);
  }
  foliage.instanceMatrix.needsUpdate=true;foliage.instanceColor.needsUpdate=true;
  foliage.computeBoundingSphere();
  // The tree skirt stays visible before the tree grows.
  // Small square tiles, rather than a smooth disk, keep the same pixel scale as the room.
  const skirtCream=mat(0xf0eae0),skirtShade=mat(0xd4cbc1);
  const treeSkirt=new THREE.Group();room.add(treeSkirt);treeSkirt.position.copy(tree.position);treeSkirt.scale.set(1.25,1.20,1.25);
  const skirtSize=.16, skirtTiles=[];
  for(let iz=-10;iz<=10;iz++)for(let ix=-10;ix<=10;ix++){
    const x=ix*skirtSize,z=iz*skirtSize,dist=Math.hypot(x,z);
    const boundary=1.58+.07*Math.cos(Math.atan2(z,x)*8);
    if(dist>boundary)continue;
    const fold=.012*(1+Math.cos(Math.atan2(z,x)*8))*Math.min(1,dist/.7);
    skirtTiles.push({x,z,fold,shade:Math.sin(Math.atan2(z,x)*8)>.72});
  }
  for(const tile of skirtTiles)box(treeSkirt,tile.shade?skirtShade:skirtCream,tile.x,.035+tile.fold,tile.z,skirtSize+.008,.045,skirtSize+.008);

  // Decorations are separate pixel-block meshes placed on the fir surface.
  const ornaments=new THREE.Group();tree.add(ornaments);
  const bowRed=mat(0x842b2e),bowBright=mat(0xb7443b),bowShadow=mat(0x5c2125);
  const ornamentRed=mat(0xa9322e,{metalness:.12,roughness:.55});
  const ornamentGold=mat(0xd8ab5a,{metalness:.2,roughness:.48});
  const ornamentRedDark=mat(0x6e2525),ornamentGoldDark=mat(0x987034);
  const ornamentHighlight=mat(0xffd68c,{emissive:0x8e581e,emissiveIntensity:.22});
  function placeDecoration(group,y,angle,parent=ornaments){
    const radius=firRadius(y)+.09;
    group.position.set(Math.cos(angle)*radius,y,Math.sin(angle)*radius);
    group.rotation.y=Math.PI/2-angle;
    parent.add(group);
  }
  function bow(y,angle,scale){
    const g=new THREE.Group(),pixel=.027*scale;
    // The small rounded lobes taper toward a pinched central knot.
    for(let row=-4;row<=4;row++)for(let col=-10;col<=10;col++){
      const x=col*.027,yy=row*.027,side=x<0?-1:1;
      const u=(x-side*.115)/.13,v=(yy-.012)/.09,dist=u*u+v*v;
      if(dist>1||Math.abs(x)<.035)continue;
      const edge=dist>.70,fold=Math.abs(yy)<.022&&Math.abs(x)<.12;
      const material=edge||fold?bowShadow:(yy>.025&&Math.abs(x)>.09)?bowBright:bowRed;
      const z=(.012+.018*(1-dist))*scale;
      box(g,material,x*scale,yy*scale,z,pixel*1.02,pixel*1.02,.032*scale);
    }
    // A compact knot and gently curved, asymmetric ribbon ends.
    for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++){
      if(Math.abs(row)+Math.abs(col)>1)continue;
      box(g,row===1?bowBright:bowRed,col*pixel,row*pixel,.048*scale,pixel*1.04,pixel*1.04,.035*scale);
    }
    for(const side of [-1,1])for(let j=0;j<10;j++){
      const x=side*(.035+j*.010+Math.sin(j*.52)*.012)*scale;
      const yy=(-.075-j*.031-(side===1?j*.003:0))*scale;
      const shade=j%4===0?bowBright:j%4===2?bowShadow:bowRed;
      box(g,shade,x,yy,.018*scale,.052*scale,.033*scale,.024*scale);
    }
    g.rotation.z=(angle-2)*.07;
    placeDecoration(g,y,angle);
  }
  bow(3.05,2.05,.95);bow(2.10,2.55,1.05);bow(1.25,1.65,1.00);
  // A small number of distinct red and gold ornaments leaves the branches visible.
  function bauble(y,angle,size,material,parent=ornaments){
    const g=new THREE.Group(),widths=[.38,.60,.78,.92,1,.92,.78,.60,.38];
    const shadow=material===ornamentGold?ornamentGoldDark:ornamentRedDark;
    for(let row=0;row<widths.length;row++){
      const width=widths[row],yy=(4-row)*size*.112,depth=size*(.42+.30*width);
      box(g,shadow,0,yy,0,size*width,size*.114,depth);
      box(g,material,0,yy,depth*.08,size*Math.max(.15,width-.18),size*.105,depth*.92);
    }
    box(g,ornamentHighlight,-size*.19,size*.18,size*.39,size*.12,size*.12,.012);
    box(g,ornamentHighlight,-size*.06,size*.28,size*.34,size*.07,size*.07,.012);
    box(g,ornamentGold,0,size*.56,0,size*.20,size*.11,size*.18);
    box(g,ornamentGold,0,size*.66,0,size*.045,size*.10,size*.05);
    placeDecoration(g,y,angle,parent);
  }
  for(const [y,a,z,isGold] of [[3.50,1.7,.115,1],[3.18,2.8,.10,0],[2.75,2.7,.15,0],[2.40,1.5,.14,1],[2.03,1.25,.095,1],[1.80,2.0,.16,0],[1.48,2.9,.145,1],[1.28,2.30,.09,0],[1.05,2.3,.15,0],[.83,1.35,.12,1]])
    bauble(y,a,z,isGold?ornamentGold:ornamentRed);
  // One small star and a pair of restrained hanging ribbon tails.
  function starCharm(y,angle,parent=ornaments){const g=new THREE.Group();
    box(g,ornamentGold,0,0,0,.09,.22,.055);box(g,ornamentGold,0,0,0,.22,.09,.055);
    box(g,ornamentHighlight,0,0,.035,.06,.06,.025);placeDecoration(g,y,angle,parent);}
  starCharm(2.50,2.2);
  // One small striped candy cane adds a different silhouette without crowding the tree.
  const candyCream=mat(0xe9dac0),candyRed=mat(0x9b3532);
  function candyCane(y,angle,parent=ornaments){
    const g=new THREE.Group(),cells=[[0,-2],[0,-1],[0,0],[0,1],[0,2],[-1,3],[-2,3],[-3,2]];
    cells.forEach(([x,yy],i)=>box(g,i%3===0?candyRed:candyCream,x*.035,yy*.035,0,.036,.036,.026));
    placeDecoration(g,y,angle,parent);
  }
  candyCane(1.95,1.42);

  // A second layer of small decorations is revealed with the lights, top to bottom.
  const litOrnaments=new THREE.Group();tree.add(litOrnaments);
  for(const [y,a,size,isGold] of [
    [3.65,2.55,.080,0],[3.38,1.35,.090,1],[3.25,2.20,.075,1],
    [2.95,1.30,.105,0],[2.82,2.15,.085,1],[2.62,1.85,.090,0],
    [2.43,2.95,.090,1],[2.28,1.15,.080,0],[2.15,2.00,.105,1],
    [1.91,2.80,.080,1],[1.72,1.35,.105,0],[1.58,2.36,.080,1],
    [1.39,1.78,.095,0],[1.14,2.82,.105,0],[.99,1.72,.085,1],
    [.78,2.05,.075,0],[.72,2.75,.095,1]
  ])bauble(y,a,size*1.18,isGold?ornamentGold:ornamentRed,litOrnaments);
  starCharm(3.05,1.65,litOrnaments);
  starCharm(1.63,2.72,litOrnaments);
  candyCane(2.58,1.22,litOrnaments);
  candyCane(1.18,2.12,litOrnaments);
  // Cool white pixel snowflakes hang among the bows in varied sizes.
  const snowflakeMat=mat(0xffffff,{emissive:0x9ebdce,emissiveIntensity:.12});
  function snowflakeCharm(y,angle,diameter){
    const group=new THREE.Group(),cells=new Set(),step=diameter/9;
    const add=(x,y)=>cells.add(`${x},${y}`);
    for(let n=-4;n<=4;n++){add(n,0);add(0,n);}
    for(let n=-3;n<=3;n++){add(n,n);add(n,-n);}
    const pixels=new THREE.InstancedMesh(cube,snowflakeMat,cells.size),part=new THREE.Object3D(),tint=new THREE.Color();
    let i=0;
    for(const cell of cells){
      const [x,yy]=cell.split(',').map(Number);
      part.position.set(x*step,yy*step,0);part.scale.set(step*1.04,step*1.04,.025);part.updateMatrix();
      pixels.setMatrixAt(i,part.matrix);tint.setHex((Math.abs(x)+Math.abs(yy))%4===0?0xbcd9e4:0xf5faf8);pixels.setColorAt(i,tint);i++;
    }
    pixels.instanceMatrix.needsUpdate=true;pixels.instanceColor.needsUpdate=true;group.add(pixels);
    box(group,ornamentGold,0,diameter*.5+.018,0,.014,.045,.012);
    placeDecoration(group,y,angle,litOrnaments);
  }
  for(const [y,angle,size] of [
    [3.40,2.15,.13],[3.18,1.22,.18],[2.76,1.18,.23],[2.55,2.88,.16],
    [2.31,1.95,.14],[1.98,1.72,.25],[1.62,2.08,.15],[1.35,2.66,.19],
    [1.05,1.35,.26],[.78,2.40,.14]
  ])snowflakeCharm(y,angle,size);
  litOrnaments.visible=false;

  for(const [a,start] of [[1.90,3.12]]){
    for(let i=0;i<5;i++){
      const g=new THREE.Group();box(g,i%3?bowRed:bowBright,0,0,0,.06,.14,.025);
      placeDecoration(g,start-i*.15,a+.04*Math.sin(i*.8));
    }
  }
  // A five-point pixel star: a stepped silhouette and softly lit gold centre.
  const topper=new THREE.Group();topper.position.y=4.23;tree.add(topper);
  const starGold=mat(0xffc34f,{emissive:0xb87116,emissiveIntensity:.55});
  const starBorder=mat(0x9d5920,{emissive:0x4f2409,emissiveIntensity:.28});
  // A fine five-point silhouette remains legible as pixel art.
  const starPoly=[];
  for(let i=0;i<10;i++){
    const angle=Math.PI/2+i*Math.PI/5,r=i%2?.13:.31;
    starPoly.push([Math.cos(angle)*r,Math.sin(angle)*r]);
  }
  function inStar(x,y){
    let inside=false;
    for(let i=0,j=starPoly.length-1;i<starPoly.length;j=i++){
      const [xi,yi]=starPoly[i],[xj,yj]=starPoly[j];
      if((yi>y)!==(yj>y) && x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
    }
    return inside;
  }
  const ps=.042;
  for(let row=-7;row<=7;row++)for(let col=-7;col<=7;col++){
    const x=col*ps,y=row*ps;if(!inStar(x,y))continue;
    box(topper,starBorder,x,y,0,ps*1.04,ps*1.04,.12);
    box(topper,starGold,x,y,.065,ps*.94,ps*.94,.015);
  }
  // Four fine strings wind down the tree and gently cross each other.
  const treeBulbs=new THREE.Group();tree.add(treeBulbs);
  const strandCount=4,stringSegments=640,bulbCount=120,strings=[],bulbs=[],stringBaubles=[],glimmers=[];
  function stringPoint(t,strand){
    const side=strand===0?-1:1,edge=Math.sin(Math.PI*t);
    // Slightly uneven drape and winding speed keep the strands naturally loose.
    const y=3.77-t*3.10+edge*(.12*Math.sin(t*Math.PI*6.2+strand*1.2)+.045*Math.sin(t*Math.PI*16.8+strand*.7));
    const treeT=(y-treeBottom)/treeHeight;
    const weave=.22+.52*Math.sin(t*Math.PI*4-.6)+.13*Math.sin(t*Math.PI*7+.4);
    const radius=.14+1.30*(1-treeT)+.07+side*.012*Math.sin(t*Math.PI*4+.2)+edge*.025*Math.sin(t*Math.PI*11+strand);
    const angle=1.6+t*Math.PI*2*5.8+.72*Math.sin(t*Math.PI*2.36)+.32*Math.sin(t*Math.PI*7.4+strand*.9)+side*weave+(strand===2?1.10+.25*Math.sin(t*Math.PI*3+.4):strand===3?2.95+.22*Math.sin(t*Math.PI*3.5+.9):0);
    return [Math.cos(angle)*radius,y,Math.sin(angle)*radius];
  }
  const warmBulb=new THREE.MeshBasicMaterial({color:0xffc064,toneMapped:false});materials.push(warmBulb);
  const bulbCord=mat(0xb99458);
  const warmHalo=new THREE.SpriteMaterial({map:haloTex,color:0xffb94f,transparent:true,opacity:.28,depthWrite:false,blending:THREE.AdditiveBlending});materials.push(warmHalo);
  // Share bulb geometry across the extra lights to keep mobile rendering light.
  const bulbMeshes=new THREE.InstancedMesh(cube,warmBulb,strandCount*bulbCount);
  const socketMeshes=new THREE.InstancedMesh(cube,bulbCord,strandCount*bulbCount);
  bulbMeshes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);socketMeshes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  bulbMeshes.frustumCulled=false;socketMeshes.frustumCulled=false;treeBulbs.add(bulbMeshes,socketMeshes);
  const bulbPart=new THREE.Object3D(),socketPart=new THREE.Object3D();
  for(let strand=0;strand<strandCount;strand++){
    const positions=new Float32Array((stringSegments+1)*3);
    for(let i=0;i<=stringSegments;i++){
      const [x,y,z]=stringPoint(i/stringSegments,strand),j=i*3;
      positions[j]=x;positions[j+1]=y;positions[j+2]=z;
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));geo.setDrawRange(0,0);geometries.push(geo);
    const material=new THREE.LineBasicMaterial({color:strand===0?0xffcf82:0xffd99a,transparent:true,opacity:.24,depthWrite:false});materials.push(material);
    treeBulbs.add(new THREE.Line(geo,material));strings.push({geo,material,strand});
    // Uneven gaps form small clusters and breathing room along each wire.
    const gaps=Array.from({length:bulbCount},(_,i)=>{
      const variation=.5+.5*Math.sin(i*2.17+strand*1.1);
      return (.30+1.35*variation*variation)*(.70+.55*(.5+.5*Math.sin(i*.19+strand*1.3)));
    });
    const totalGap=gaps.reduce((sum,gap)=>sum+gap,0);let traveled=0;
    for(let i=0;i<bulbCount;i++){
      const t=(traveled+gaps[i]*.5)/totalGap;traveled+=gaps[i];
      const [x,y,z]=stringPoint(t,strand),size=.024+.010*(.5+.5*Math.sin(i*2.73+strand));
      bulbs.push({x,y,z,t,phase:i*1.71+strand*1.4,size});
      if(i%4===0){
        const sprite=new THREE.Sprite(warmHalo);sprite.position.set(x,y-.030,z+.01);sprite.scale.set(.065,.065,1);
        sprite.visible=false;treeBulbs.add(sprite);glimmers.push({sprite,t});
      }
    }
    // Tiny stepped red and gold baubles hang directly from the light strand.
    for(let i=0;i<9;i++){
      const t=Math.max(.03,Math.min(.97,(i+.38+.18*Math.sin(i*2.1+strand))/9)),[x,y,z]=stringPoint(t,strand);
      const holder=new THREE.Group();holder.position.set(x,y,z);
      const size=.065+.025*(.5+.5*Math.sin(i*2.37+strand)),gold=(i+strand)%3===0;
      const body=gold?ornamentGold:ornamentRed,shadow=gold?ornamentGoldDark:ornamentRedDark;
      box(holder,bulbCord,0,-.027,0,.012,.054,.012);
      box(holder,shadow,0,-.074,0,size*.68,size,size*.68);
      box(holder,body,0,-.074,.004,size,size*.68,size*.72);
      box(holder,ornamentHighlight,-size*.20,-.054,size*.39,size*.14,size*.14,.009);
      holder.visible=false;treeBulbs.add(holder);stringBaubles.push({holder,t});
    }
  }
  // Warm pixel motes hover close to the lit strands and gently drift and twinkle.
  // Fixed, independent seeds leave the rest of the room's procedural layout intact.
  const moteLayers=[];
  for(const [count,size] of [[140,.035],[36,.055]]){
    const geometry=new THREE.BufferGeometry();
    const positions=new Float32Array(count*3),colors=new Float32Array(count*3),motes=[];
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3).setUsage(THREE.DynamicDrawUsage));
    const material=new THREE.PointsMaterial({size,sizeAttenuation:true,vertexColors:true,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    geometries.push(geometry);materials.push(material);
    const points=new THREE.Points(geometry,material);points.frustumCulled=false;treeBulbs.add(points);
    for(let i=0;i<count;i++){
      const h=n=>{const v=Math.sin((i+1)*127.1+n*311.7+count)*43758.5453;return v-Math.floor(v);};
      const t=.025+h(1)*.95,strand=i%strandCount,[x,y,z]=stringPoint(t,strand);
      const angle=Math.atan2(z,x),spread=.055+h(2)*.24;
      motes.push({t,x:x+Math.cos(angle)*spread,y:y+(h(3)-.5)*.22,z:z+Math.sin(angle)*spread,phase:h(4),speed:.16+h(5)*.13,warmth:h(6),drift:.16+h(7)*.15});
    }
    moteLayers.push({geometry,positions,colors,motes});
  }
  // The transient leading sparks trace each strand only while it is being lit.
  const lightLeaders=[];
  for(let strand=0;strand<strandCount;strand++){
    const count=28,positions=new Float32Array(count*3),colors=new Float32Array(count*3);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color',new THREE.BufferAttribute(colors,3).setUsage(THREE.DynamicDrawUsage));
    const material=new THREE.PointsMaterial({size:.052,sizeAttenuation:true,vertexColors:true,transparent:true,opacity:.85,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
    geometries.push(geometry);materials.push(material);
    const points=new THREE.Points(geometry,material);points.frustumCulled=false;points.visible=false;treeBulbs.add(points);
    lightLeaders.push({geometry,positions,colors,points,strand,count});
  }
  // Dimmer lights inside the branches break up the silhouette of the strings.
  const innerCount=88,innerGeometry=new THREE.BufferGeometry();
  const innerPositions=new Float32Array(innerCount*3),innerColors=new Float32Array(innerCount*3),innerLights=[];
  for(let i=0;i<innerCount;i++){
    const hash=n=>{const v=Math.sin((i+1)*96.57+n*31.13)*43758.5453;return v-Math.floor(v);};
    const t=.035+hash(1)*.91,[x,y,z]=stringPoint(t,i%strandCount),depth=.77+hash(2)*.15,j=i*3;
    innerPositions[j]=x*depth;innerPositions[j+1]=y+(hash(3)-.5)*.14;innerPositions[j+2]=z*depth;
    innerLights.push({t,phase:hash(4)*Math.PI*2,warmth:hash(5)});
  }
  innerGeometry.setAttribute('position',new THREE.BufferAttribute(innerPositions,3));
  innerGeometry.setAttribute('color',new THREE.BufferAttribute(innerColors,3).setUsage(THREE.DynamicDrawUsage));
  const innerMaterial=new THREE.PointsMaterial({size:.043,sizeAttenuation:true,vertexColors:true,transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  geometries.push(innerGeometry);materials.push(innerMaterial);treeBulbs.add(new THREE.Points(innerGeometry,innerMaterial));
  let lastBulbUpdate=-Infinity,lastSocketProgress=-1;
  function updateTreeLights(progress,now,growing){
    for(const leader of lightLeaders){
      leader.points.visible=growing && progress>.002 && progress<.995;
      if(!leader.points.visible)continue;
      for(let i=0;i<leader.count;i++){
        const k=i/(leader.count-1),t=Math.max(0,progress-(1-k)*.075),[x,y,z]=stringPoint(t,leader.strand),j=i*3;
        const strength=t>0?k*k:0;
        leader.positions[j]=x;leader.positions[j+1]=y;leader.positions[j+2]=z;
        leader.colors[j]=strength;leader.colors[j+1]=strength*.72;leader.colors[j+2]=strength*.36;
      }
      leader.geometry.attributes.position.needsUpdate=true;leader.geometry.attributes.color.needsUpdate=true;
    }
    for(let i=0;i<innerLights.length;i++){
      const light=innerLights[i],j=i*3,reveal=smooth(light.t,Math.min(1.001,light.t+.08),progress);
      const glow=reveal*(.36+.30*(.5+.5*Math.sin(now*.0015+light.phase)));
      innerColors[j]=glow;innerColors[j+1]=glow*(.63+.16*light.warmth);innerColors[j+2]=glow*(.28+.12*light.warmth);
    }
    innerGeometry.attributes.color.needsUpdate=true;
    const time=now*.001;
    for(const layer of moteLayers){
      for(let i=0;i<layer.motes.length;i++){
        const mote=layer.motes[i],j=i*3,p=mote.phase*Math.PI*2;
        const reveal=smooth(mote.t,Math.min(1.001,mote.t+.075),progress);
        const age=(time*mote.speed+mote.phase)%1;
        const life=Math.pow(Math.sin(Math.PI*age),2);
        const twinkle=.55+.45*Math.sin(time*2.1+p)**2;
        const light=reveal*life*twinkle;
        layer.positions[j]=mote.x+.06*Math.sin(time*.48+p)*age;
        layer.positions[j+1]=mote.y+mote.drift*age;
        layer.positions[j+2]=mote.z+.06*Math.cos(time*.42+p)*age;
        layer.colors[j]=light;layer.colors[j+1]=light*(.54+.24*mote.warmth);layer.colors[j+2]=light*(.20+.23*mote.warmth);
      }
      layer.geometry.attributes.position.needsUpdate=true;
      layer.geometry.attributes.color.needsUpdate=true;
    }
    litOrnaments.visible=progress>0;
    for(const ornament of litOrnaments.children){
      const start=Math.max(0,Math.min(.92,(3.77-ornament.position.y)/3.10));
      ornament.scale.setScalar(smooth(start,start+.08,progress));
    }
    for(const string of strings){
      string.geo.setDrawRange(0,progress>0?Math.min(stringSegments+1,Math.floor(progress*stringSegments)+1):0);
      string.material.opacity=.23+.025*Math.sin(now*.0015+string.strand*.8);
    }
    for(const item of stringBaubles)item.holder.visible=progress>=item.t;
    for(const {sprite,t} of glimmers)sprite.visible=progress>=t;
    const revealChanged=progress!==lastSocketProgress;
    const updateBulbs=revealChanged || !mobilePerformance || now-lastBulbUpdate>=100;
    if(updateBulbs || revealChanged){
      for(let i=0;i<bulbs.length;i++){
        const item=bulbs[i],visible=progress>=item.t;
        if(updateBulbs){
          const size=visible?item.size*(.92+.08*Math.sin(now*.004+item.phase)):0;
          bulbPart.position.set(item.x,item.y-.030,item.z);bulbPart.scale.setScalar(size);bulbPart.updateMatrix();bulbMeshes.setMatrixAt(i,bulbPart.matrix);
        }
        if(revealChanged){
          socketPart.position.set(item.x,item.y-.012,item.z);socketPart.scale.set(visible?.009:0,visible?.024:0,visible?.009:0);socketPart.updateMatrix();socketMeshes.setMatrixAt(i,socketPart.matrix);
        }
      }
      if(updateBulbs){bulbMeshes.instanceMatrix.needsUpdate=true;lastBulbUpdate=now;}
      if(revealChanged){socketMeshes.instanceMatrix.needsUpdate=true;lastSocketProgress=progress;}
    }
  }
  // Three intertwined trails connect square particles into luminous filaments.
  // They are attached to the tree, so manual positioning moves the effect too.
  const spiralTrails=new THREE.Group();tree.add(spiralTrails);
  const trailSegments=96, trailLines=[];
  for(let strand=0;strand<3;strand++){
    const geo=new THREE.BufferGeometry();
    const positions=new Float32Array(trailSegments*3),colors=new Float32Array(trailSegments*3);
    geo.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3).setUsage(THREE.DynamicDrawUsage));
    const lineMat=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.58,depthWrite:false,blending:THREE.AdditiveBlending});
    const particleMat=new THREE.PointsMaterial({vertexColors:true,transparent:true,opacity:.90,size:.045,sizeAttenuation:true,depthWrite:false,blending:THREE.AdditiveBlending});
    geometries.push(geo);materials.push(lineMat,particleMat);
    const line=new THREE.Line(geo,lineMat),points=new THREE.Points(geo,particleMat);
    line.frustumCulled=false;points.frustumCulled=false;spiralTrails.add(line,points);
    trailLines.push({geo,positions,colors,strand});
  }
  spiralTrails.visible=false;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  let lastGrowth=-1;
  function updateFirGrowth(progress, growing){
    const leafProgress=mobilePerformance && progress<1?Math.floor(progress*60)/60:progress;
    if(leafProgress!==lastGrowth){
      for(let i=0;i<leaves.length;i++){
        const leaf=leaves[i], amount=smooth(leaf.start,leaf.start+.13,leafProgress);
        if(amount<=0){ob.position.set(0,0,0);ob.scale.setScalar(0);}
        else {
          const angle=leaf.a-(1-amount)*.42;
          const radius=leaf.rr*(.72+.28*amount),size=leaf.cell*amount;
          ob.position.set(Math.cos(angle)*radius,leaf.y-(1-amount)*.13,Math.sin(angle)*radius);
          ob.scale.set(size,size*.85,size);
        }
        ob.rotation.set(0,0,0);ob.updateMatrix();foliage.setMatrixAt(i,ob.matrix);
      }
      foliage.instanceMatrix.needsUpdate=true;
      const stem=smooth(0,.18,leafProgress);trunk.scale.y=.84*stem;trunk.position.y=.42*stem;
      for(const ornament of ornaments.children){
        const start=.055+.72*Math.max(0,Math.min(1,(ornament.position.y-treeBottom)/treeHeight));
        ornament.scale.setScalar(smooth(start,start+.16,leafProgress));
      }
      topper.scale.setScalar(smooth(.82,.98,leafProgress));
      lastGrowth=leafProgress;
    }
    spiralTrails.visible=growing && progress>.008 && progress<.995;
    if(!spiralTrails.visible)return;
    const head=Math.min(1,progress*1.12), tail=.27;
    const envelope=smooth(.01,.10,progress)*(1-smooth(.87,1,progress));
    for(const trail of trailLines){
      const direction=trail.strand===1?-1:1, phase=trail.strand*Math.PI*2/3;
      for(let i=0;i<trailSegments;i++){
        const k=i/(trailSegments-1), t=Math.max(0,Math.min(1,head-tail*(1-k)));
        const y=treeBottom+t*treeHeight, radius=firRadius(y)+.20+.035*Math.sin(t*18+phase);
        const angle=direction*t*Math.PI*7+phase;
        const j=i*3;trail.positions[j]=Math.cos(angle)*radius;trail.positions[j+1]=y;trail.positions[j+2]=Math.sin(angle)*radius;
        const intensity=envelope*Math.pow(k,1.25)*(t>0?1:0);
        trail.colors[j]=intensity;trail.colors[j+1]=intensity*.78;trail.colors[j+2]=intensity*.90;
      }
      trail.geo.attributes.position.needsUpdate=true;trail.geo.attributes.color.needsUpdate=true;
    }
  }
  const treeHalo=halo(2.05,2.0,.09,4.7,.08);treeHalo.visible=false;
  // Unevenly sized parcels are clustered around the skirt instead of forming a row.
  const gifts=new THREE.Group();gifts.position.set(1.45,0,.59);room.add(gifts);
  function present(x,z,w,h,d,col,asset,rotation=0){
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;gifts.add(g);
    const fallback=new THREE.Group();g.add(fallback);
    box(fallback,col,0,h/2,0,w,h,d);
    box(fallback,m.gold,0,h/2,d/2+.012,w*.13,h,.03);
    box(fallback,m.gold,0,h+.018,0,w*.13,.035,d);
    box(fallback,m.gold,0,h+.02,0,w,.04,d*.13);
    box(fallback,m.gold,-w*.13,h+.07,0,w*.19,.10,.09);
    box(fallback,m.gold,w*.13,h+.07,0,w*.19,.10,.09);
    loadModel('./assets/holiday/'+asset,g,model=>{keepVoxelPaletteCrisp(model);fitBox(model,w,h,d);},fallback);
  }
  // Ivory presentation boxes with gold ribbons and stepped bows.
  const giftWhite=mat(0xeee9e0),giftWhiteLid=mat(0xfff8eb),giftWhiteEdge=mat(0xd0c4b4);
  const giftGold=mat(0xc49b4d,{metalness:.45,roughness:.42}),giftGoldLight=mat(0xe6ca80,{metalness:.35,roughness:.4});
  function luxuryPresent(x,z,w,h,d,rotation=0){
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rotation;gifts.add(g);
    box(g,giftWhite,0,h*.48,0,w,h*.96,d);
    box(g,giftWhiteLid,0,h*.95,0,w*1.045,h*.10,d*1.045);
    box(g,giftWhiteEdge,0,h*.99,0,w*1.03,.012,d*1.03);
    for(const side of [-1,1]){
      box(g,giftGold,0,h*.48,side*(d*.5+.006),w*.105,h*.96,.012);
      box(g,giftGold,side*(w*.5+.006),h*.48,0,.012,h*.96,d*.105);
    }
    box(g,giftGold,0,h*1.01,0,w*.105,.018,d*1.05);
    box(g,giftGold,0,h*1.015,0,w*1.05,.018,d*.105);
    box(g,giftGoldLight,0,h*1.025,0,w*.045,.009,d*1.01);
    // The small open, stepped loops read as ribbon rather than a solid block.
    const bowY=h*1.025;
    for(const side of [-1,1]){
      box(g,giftGold,side*w*.12,bowY+.035,0,w*.16,.035,d*.08);
      box(g,giftGoldLight,side*w*.17,bowY+.073,0,w*.055,.075,d*.08);
      box(g,giftGold,side*w*.10,bowY+.108,0,w*.14,.025,d*.08);
    }
    box(g,giftGoldLight,0,bowY+.055,0,w*.085,.075,d*.095);
  }
  present(-.86,.22,.43,.48,.43,m.red,'gift_red_gold.glb',-.12);
  luxuryPresent(-.41,.68,.56,.28,.44,.12);
  luxuryPresent(.17,.52,.42,.57,.40,-.15);
  present(.68,.16,.37,.36,.38,m.red,'gift_red_gold.glb',.18);
  present(-.52,-.34,.33,.29,.31,m.blue,'gift_blue_dots.glb',.08);
  present(.39,-.36,.40,.27,.34,m.red,'gift_red_gold.glb',-.11);
  // Small, flat and tall parcels are loosely grouped around the tree skirt.
  luxuryPresent(.95,.38,.35,.22,.32,-.25);
  present(1.25,.04,.48,.34,.37,m.red,'gift_red_gold.glb',.15);
  present(.80,-.38,.30,.43,.28,m.cream,'gift_gold_long.glb',-.10);
  present(1.42,-.40,.29,.23,.28,m.blue,'gift_blue_dots.glb',.19);
  present(.32,.99,.38,.16,.31,m.red,'gift_red_gold.glb',.08);
  present(-.15,1.06,.26,.20,.25,m.green,'gift_green_stripes.glb',-.17);
  present(.76,.94,.26,.30,.25,m.cream,'gift_gold_long.glb',.22);
  luxuryPresent(1.34,.55,.24,.18,.24,-.12);
  // A small flat white-and-gold box sits to the left of the deer.
  luxuryPresent(-.94,-.20,.34,.16,.27,-.10);
  // Hand-drawn pixel deer: it pauses, lowers its head and takes a few steps.
  const deer=new THREE.Group();deer.position.set(.72,.02,.05);room.add(deer);
  const deerFallback=new THREE.Group();deer.add(deerFallback);
  box(deerFallback,m.deer,0,.46,0,.52,.40,.74);for(const x of [-.18,.18])for(const z of [-.25,.25])box(deerFallback,m.deer,x,.17,z,.13,.34,.14);
  box(deerFallback,m.deer,0,.74,.23,.30,.42,.28);const deerHead=new THREE.Group();deerHead.position.set(0,.96,.32);deerFallback.add(deerHead);
  box(deerHead,m.deer,0,0,0,.44,.36,.38);box(deerHead,m.deerLight,0,-.08,.22,.29,.15,.13);box(deerHead,m.black,0,-.05,.30,.07,.07,.05);
  for(const sign of [-1,1]){box(deerHead,m.black,sign*.14,.05,.20,.05,.05,.04);box(deerHead,m.deer,sign*.26,.11,-.04,.15,.15,.14);box(deerHead,m.bark,sign*.14,.34,-.03,.06,.34,.06);box(deerHead,m.bark,sign*.24,.44,-.03,.20,.06,.06);box(deerHead,m.bark,sign*.31,.51,-.03,.06,.17,.06);}
  const deerIdle=new THREE.TextureLoader().load('./assets/animals/Deer_Idle.png',()=>{if(!disposed){deerFallback.visible=false;deerSprite.visible=true;}});
  const deerWalk=new THREE.TextureLoader().load('./assets/animals/Deer_Walk.png');
  for(const texture of [deerIdle,deerWalk]){texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;texture.minFilter=THREE.NearestFilter;textures.push(texture);}
  const deerMaterial=new THREE.SpriteMaterial({map:deerIdle,transparent:true,alphaTest:.08,depthWrite:false});materials.push(deerMaterial);
  const deerSprite=new THREE.Sprite(deerMaterial);deerSprite.center.set(.5,0);deerSprite.scale.set(2.10,2.10*52/72,1);deerSprite.visible=false;deer.add(deerSprite);
  let deerTime=0,deerMap=deerIdle;
  function updateDeer(dt){
    if(!deer.visible)return;
    deerTime+=dt;const t=deerTime%12.4;let walk=false,flip=false,d=0,frame;
    if(t<4.8){frame=Math.floor(t*2.1)%10;}
    else if(t<6.3){walk=true;d=(t-4.8)/1.5;frame=Math.floor((t-4.8)*7)%8;}
    else if(t<10.9){d=1;frame=Math.floor((t-6.3)*2.1)%10;}
    else{walk=true;flip=true;d=1-(t-10.9)/1.5;frame=Math.floor((t-10.9)*7)%8;}
    const texture=walk?deerWalk:deerIdle,count=walk?8:10;
    if(texture!==deerMap){deerMap=texture;deerMaterial.map=texture;deerMaterial.needsUpdate=true;}
    texture.repeat.set((flip?-1:1)/count,1);texture.offset.set((frame+(flip?1:0))/count,0);
    deer.position.set(.72-d*.15,.02,.05-d*.10);
  }
  // CC0 pixel cat by LuizMelo. Atlas cells are 64px, ten columns by seven rows.
  const catTexture=new THREE.TextureLoader().load('./assets/cat/black-cat.png');
  catTexture.colorSpace=THREE.SRGBColorSpace;catTexture.magFilter=THREE.NearestFilter;
  catTexture.minFilter=THREE.NearestFilter;catTexture.repeat.set(.1,1/7);textures.push(catTexture);
  const catMaterial=new THREE.SpriteMaterial({map:catTexture,color:0x606060,transparent:true,alphaTest:.08,depthWrite:false});materials.push(catMaterial);
  const cat=new THREE.Group();cat.position.set(-.15,.02,-1.46);room.add(cat);
  const catSprite=new THREE.Sprite(catMaterial);catSprite.center.set(.5,0);catSprite.scale.set(2.35,2.35,1);cat.add(catSprite);
  cat.visible=false;
  // Pixel plush cat bed: a raised pink bolster around a soft white cushion.
  // The back is taller; the low front edge keeps the cat's paws unobscured.
  const catBed=new THREE.Group();catBed.name='cat-bed';catBed.position.set(cat.position.x-.20,0,cat.position.z);room.add(catBed);
  const bedPink=mat(0xf0adbf,{emissive:0x72344b,emissiveIntensity:.10});
  const bedPinkLight=mat(0xffcfda,{emissive:0x824051,emissiveIntensity:.10});
  const bedPinkShade=mat(0xc9899c),bedWhite=mat(0xfff2e9),bedWhiteShade=mat(0xdecbd0);
  const bedCell=.085;
  for(let iz=-6;iz<=6;iz++)for(let ix=-9;ix<=9;ix++){
    const x=ix*bedCell,z=iz*bedCell,r=(x/.67)**2+(z/.45)**2;
    if(r>1)continue;
    const rim=r>.54;
    // Positive x and negative z face away from the camera, so build that half up.
    const back=(.24*x/.67-.97*z/.45);
    const rear=Math.max(0,Math.min(1,(back+.12)*1.5));
    const height=rim?.065+.19*rear:.060;
    let material;
    if(rim)material=(ix+iz)%5===0?bedPinkLight:(ix-iz)%5===0?bedPinkShade:bedPink;
    else material=(ix+2*iz)%7===0?bedWhiteShade:bedWhite;
    box(catBed,material,x,height/2+.008,z,bedCell*1.04,height,bedCell*1.04);
  }
  catBed.visible=false;
  function updateCat(now){
    const time=(now*.001)%12;
    let column,row;
    if(time<6){column=Math.floor(time*5)%4;row=0;}
    else if(time<10){column=2+Math.floor((time-6)*4)%4;row=2;}
    else{column=4+Math.floor((time-10)*2)%2;row=1;}
    catTexture.offset.set(column/10,1-(row+1)/7);
  }
  // Batch only stationary voxels within their existing parent. Their material,
  // local transforms, visibility, animation and editor movement remain intact.
  function batchStaticVoxels(parent){
    const batches=new Map();
    for(const child of parent.children){
      if(!child.isMesh || child.isInstancedMesh || child.geometry!==cube)continue;
      const key=child.material.uuid+':'+child.castShadow+':'+child.receiveShadow;
      if(!batches.has(key))batches.set(key,[]);batches.get(key).push(child);
    }
    for(const boxes of batches.values()){
      if(boxes.length<2)continue;
      const batch=new THREE.InstancedMesh(cube,boxes[0].material,boxes.length);
      batch.castShadow=boxes[0].castShadow;batch.receiveShadow=boxes[0].receiveShadow;
      boxes.forEach((box,i)=>{box.updateMatrix();batch.setMatrixAt(i,box.matrix);});
      batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();
      parent.remove(...boxes);parent.add(batch);
    }
  }
  for(const group of [treeSkirt,catBed,topper,wreath,chair,shelfContents])batchStaticVoxels(group);
  for(const group of [...ornaments.children,...litOrnaments.children])batchStaticVoxels(group);
  for(const gift of gifts.children){batchStaticVoxels(gift);for(const child of gift.children)if(child.isGroup)batchStaticVoxels(child);}
  let target=0,treeProgress=0,lightProgress=0,giftProgress=0,deerProgress=0,last=performance.now(),frame=0,lightsWereActive=false;
  tree.scale.setScalar(.001);treeBulbs.visible=false;gifts.scale.setScalar(.001);deer.scale.setScalar(.001);
  let fovOffset=0;
  function resize(){const w=canvas.clientWidth||window.innerWidth,h=canvas.clientHeight||window.innerHeight;renderer.setSize(w,h,false);camera.aspect=w/Math.max(h,1);
    // Reset before each resize so orientation changes and editor adjustments do not accumulate movement.
    camera.position.set(-1.86,2.65,4.98);
    if(camera.aspect<.8){camera.fov=w<=650?(camera.aspect<.44?76:70):93;camera.lookAt(4.1,2.35,-3.15);}
    else if(camera.aspect<1.1){camera.fov=76;camera.lookAt(4.1,2.35,-3.15);}
    else {camera.fov=65;camera.lookAt(4.25,2.45,-3.15);}
    const mobile=window.matchMedia?.('(hover: none), (pointer: coarse)')?.matches ?? w<=650;
    if(mobile){camera.translateZ(-.35);camera.fov+=3;}else camera.translateZ(-.30);
    camera.fov=Math.max(25,Math.min(110,camera.fov+fovOffset));camera.updateProjectionMatrix();}
  function animate(now){
    if(disposed)return;
    // Leave time for camera inference; 30fps retains smooth pixel animation.
    if(mobilePerformance && now-last<30){frame=requestAnimationFrame(animate);return;}
    const dt=Math.min((now-last)/1000,.05);last=now;
    const ease=(v,to,speed)=>v+(to-v)*(1-Math.exp(-dt*speed));
    updateDeer(dt);
    treeProgress=target>=1?Math.min(1,treeProgress+dt*.27):Math.max(0,treeProgress-dt*.85);
    const treeReady=treeProgress>.82;
    lightProgress=target>=2 && treeProgress>=.995?Math.min(1,lightProgress+dt/2.7):Math.max(0,lightProgress-dt*1.2);giftProgress=ease(giftProgress,target>=3 && treeReady?1:0,3);deerProgress=ease(deerProgress,target>=4 && treeReady?1:0,3);
    tree.visible=treeProgress>.005;tree.scale.set(1.25,1.20,1.25);
    updateFirGrowth(treeProgress,target>=1);
    treeBulbs.visible=lightProgress>.001;
    if(lightProgress>0 || lightsWereActive)updateTreeLights(lightProgress,now,target>=2);
    lightsWereActive=lightProgress>0;
    gifts.visible=giftProgress>.005;gifts.scale.setScalar(Math.max(.001,giftProgress));catBed.visible=giftProgress>.005;catBed.scale.setScalar(Math.max(.001,giftProgress));deer.visible=deerProgress>.005;deer.scale.setScalar(Math.max(.001,deerProgress));cat.visible=deerProgress>.005;cat.scale.setScalar(Math.max(.001,deerProgress));updateCat(now);deerHead.rotation.y=Math.sin(now*.0012)*.09;
    treeHalo.visible=lightProgress>.1;treeHalo.material.opacity=lightProgress*(.014+.003*Math.sin(now*.002));treeLight.position.set(tree.position.x-.6,2.6,tree.position.z+2.0);treeLight.intensity=lightProgress*2.4;treeFloorLight.position.set(tree.position.x-.65,.9,tree.position.z+1.85);treeFloorLight.intensity=lightProgress*1.25;giftLight.position.set(tree.position.x-.45,1.65,tree.position.z+1.65);giftLight.intensity=lightProgress*(1.25+.06*Math.sin(now*.0018));
    const candleFlicker=Math.sin(now*.006)*.13+Math.sin(now*.013)*.06;
    tableLight.intensity=1.1+candleFlicker;tableHalo.material.opacity=.20+candleFlicker*.18;
    candleFlame.scale.y=1+candleFlicker*.65;candleFlame.position.y=.993+candleFlicker*.025;
    scentLight.intensity=.55+candleFlicker*.35;scentFlame.scale.y=.07*(1+candleFlicker*.5);
    fireLight.intensity=7+Math.sin(now*.006)*.7;for(const f of flames){f.o.position.y=f.baseY+.025*Math.sin(now*.008+f.phase);f.o.scale.y=f.baseScale*(.84+.16*Math.sin(now*.011+f.phase));}
    for(const f of flakes){
      f.o.position.y=wy-wh*.46+((f.y-(wy-wh*.46)-now*.001*f.speed+1000)%(wh*.92));
      f.o.position.x=f.x+.035*Math.sin(now*.00045+f.phase);
    }
    renderer.render(scene,camera);frame=requestAnimationFrame(animate);
  }
  resize();frame=requestAnimationFrame(animate);
  // Scene-owned edit state: all manual movement goes through these accessors.
  // The tree's separate gifts and halo keep their authored offsets as it moves.
  const layoutObjects={bookshelf,rightWindow:windowRight,plant:plantFallback,sofa:chair,tree};
  const vectorSnapshot=v=>({x:v.x,y:v.y,z:v.z});
  const initialTree=tree.position.clone(), initialGifts=gifts.position.clone(), initialHalo=treeHalo.position.clone();
  const initialSofa=chair.position.clone(), initialSofaFill=sofaFill.position.clone();
  function getLayout(){
    const result={};for(const [key,object] of Object.entries(layoutObjects))result[key]=vectorSnapshot(object.position);
    result.camera={fovOffset};return result;
  }
  function setLayout(next){
    if(!next || typeof next!=='object')return;
    for(const [key,object] of Object.entries(layoutObjects)){
      const values=next[key];if(!values || typeof values!=='object')continue;
      for(const axis of ['x','y','z']){
        const value=values[axis];
        if(typeof value==='number' && Number.isFinite(value))object.position[axis]=Math.max(-50,Math.min(50,value));
      }
    }
    const treeDelta=tree.position.clone().sub(initialTree);
    gifts.position.copy(initialGifts).add(treeDelta);treeHalo.position.copy(initialHalo).add(treeDelta);treeSkirt.position.copy(tree.position);
    sofaFill.position.copy(initialSofaFill).add(chair.position.clone().sub(initialSofa));
    const fov=next.camera?.fovOffset;
    if(typeof fov==='number' && Number.isFinite(fov)){const clamped=Math.max(-30,Math.min(30,fov));if(clamped!==fovOffset){fovOffset=clamped;resize();}}
  }
  // Drag only the explicitly exposed editable groups, using camera-relative
  // screen movement for predictable positioning.
  const editRaycaster=new THREE.Raycaster(),editPointer=new THREE.Vector2();
  let dragState=null;
  function setEditRay(clientX,clientY){
    const bounds=canvas.getBoundingClientRect();
    if(!bounds.width || !bounds.height)return false;
    editPointer.set((clientX-bounds.left)/bounds.width*2-1,-(clientY-bounds.top)/bounds.height*2+1);
    camera.updateMatrixWorld();editRaycaster.setFromCamera(editPointer,camera);return true;
  }
  function beginDrag(clientX,clientY){
    dragState=null;
    if(!setEditRay(clientX,clientY))return null;
    scene.updateMatrixWorld(true);
    const selectable=Object.entries(layoutObjects).filter(([key,object])=>object.visible && (key!=='tree' || treeProgress>.005));
    const hits=editRaycaster.intersectObjects(selectable.map(([,object])=>object),true);
    for(const hit of hits){
      let key=null;
      for(const [name,object] of selectable){for(let o=hit.object;o;o=o.parent)if(o===object){key=name;break;}if(key)break;}
      if(!key)continue;
      // Map screen movement to the camera's horizontal axes. A ground-plane
      // ray becomes nearly parallel near the top of tall objects and jumps.
      const right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);right.y=0;right.normalize();
      const forward=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);forward.y=0;forward.normalize();
      const bounds=canvas.getBoundingClientRect();
      const distance=camera.position.distanceTo(layoutObjects[key].position);
      const unitsPerPixel=2*distance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/bounds.height;
      dragState={key,startX:clientX,startY:clientY,right,forward,unitsPerPixel,position:layoutObjects[key].position.clone()};return key;
    }
    return null;
  }
  function dragTo(clientX,clientY){
    if(!dragState)return null;
    const dx=(clientX-dragState.startX)*dragState.unitsPerPixel;
    const dy=(clientY-dragState.startY)*dragState.unitsPerPixel;
    const moveX=dragState.right.x*dx-dragState.forward.x*dy;
    const moveZ=dragState.right.z*dx-dragState.forward.z*dy;
    // The window remains attached to its wall; the other objects move across the floor.
    setLayout({[dragState.key]:{x:dragState.position.x+(dragState.key==='rightWindow'?0:moveX),z:dragState.position.z+moveZ}});
    return getLayout();
  }
  function endDrag(){dragState=null;}
  return {setStage(value){target=Math.max(0,Math.min(4,Number(value)||0));if(target===0){treeProgress=0;lightProgress=0;giftProgress=0;deerProgress=0;deerTime=0;deer.position.set(.72,.02,.05);tree.visible=false;treeBulbs.visible=false;gifts.visible=false;catBed.visible=false;deer.visible=false;cat.visible=false;treeHalo.visible=false;treeLight.intensity=0;treeFloorLight.intensity=0;giftLight.intensity=0;spiralTrails.visible=false;updateFirGrowth(0,false);}},getLayout,setLayout,beginDrag,dragTo,endDrag,resize,dispose(){disposed=true;cancelAnimationFrame(frame);imported.forEach(disposeModel);for(const x of geometries)x.dispose();for(const x of textures)x.dispose();for(const x of materials)x.dispose();renderer.dispose();}};
}
