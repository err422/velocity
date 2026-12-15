// Main 3D render loop, pause-camera orbit, ghost visualization, and level/course activation.
// ---------- render ----------
var inLevel=false;
let lastHudSlot='';
let lastHudAmmo=-1;
let lastHudReloading=false;
let lastHudScopeKey='';
let lastHudHp=-1;
let lastHudWeaponSig='';
let lastSpeedDisp=-1;
let lastStateLabel='';
let lastChronoTier='';
let lastChronoOp='';
let lastSurfingAttr='';
let lastSurfHintOp='';
let lastRunStartedAttr='';
let shadowUpdateTimer=0;
let lastSunSnapX=NaN,lastSunSnapY=NaN,lastSunSnapZ=NaN;
const _rp=V3(),_right=V3();
let pauseWorldViewActive=false;
let pauseViewBlend=0;
let pauseAvatarVisual=null;
let lobbyOperatorGroup=null;
let lobbyOperatorRoot=null;
let lobbyOperatorSig='';
let lobbyKeyLight=null;
let lobbyRimLight=null;
let lobbyPointerX=0;
let lobbyPointerY=0;
let lobbySmoothX=0;
let lobbySmoothY=0;
let lobbyCameraFovPrev=null;
if(typeof window!=='undefined'){
  window.addEventListener('pointermove',(e)=>{
    if(inLevel)return;
    const w=Math.max(1,window.innerWidth);
    const h=Math.max(1,window.innerHeight);
    lobbyPointerX=(e.clientX/w-0.5)*2;
    lobbyPointerY=(e.clientY/h-0.5)*2;
  },{passive:true});
}
function getLobbyActiveWeaponSpec(){
  let weaponId='rifle';
  let attachments=null;
  let camoId='factory';
  try{
    if(window.LoadoutsSystem&&typeof window.LoadoutsSystem.getActiveLoadout==='function'&&window.activeLoadouts){
      const ld=window.LoadoutsSystem.getActiveLoadout(window.activeLoadouts);
      if(ld&&ld.primary){
        if(typeof ld.primary==='string'){
          weaponId=ld.primary;
          attachments=ld.primaryAttachments||null;
        }else{
          weaponId=ld.primary.weaponId||'rifle';
          attachments=ld.primary.attachments||null;
        }
      }
    }
    if(window.KnivesSystem&&typeof window.KnivesSystem.getEquippedWeapon==='function'&&window.activeInventory){
      const eq=window.KnivesSystem.getEquippedWeapon(window.activeInventory,weaponId);
      if(eq&&eq.camoId)camoId=eq.camoId;
    }
  }catch(_){}
  return {weaponId,camoId,attachments};
}
function ensureLobbyOperator(){
  const VI=window.VelocityInternal;
  if(!VI||typeof VI.buildTacticalOperatorModel!=='function')return null;
  const spec=getLobbyActiveWeaponSpec();
  const sig=`${spec.weaponId}:${spec.camoId}:${spec.attachments?JSON.stringify(spec.attachments):''}`;
  if(!lobbyOperatorGroup){
    lobbyOperatorGroup=new THREE.Group();
    lobbyOperatorGroup.name='lobbyOperatorStage';
    lobbyKeyLight=new THREE.PointLight(0xffe6bd,3.2,11,1.3);
    lobbyKeyLight.position.set(-0.9,2.25,2.55);
    lobbyOperatorGroup.add(lobbyKeyLight);
    lobbyRimLight=new THREE.PointLight(0x6ad4ff,2.1,9.5,1.4);
    lobbyRimLight.position.set(1.85,2.1,-1.55);
    lobbyOperatorGroup.add(lobbyRimLight);
    scene.add(lobbyOperatorGroup);
  }
  if(!lobbyOperatorRoot||lobbyOperatorSig!==sig){
    if(lobbyOperatorRoot){
      lobbyOperatorGroup.remove(lobbyOperatorRoot);
      lobbyOperatorRoot=null;
    }
    lobbyOperatorRoot=VI.buildTacticalOperatorModel({
      detail:'studio',
      accentColor:0xf5a623,
      teamRole:'ally',
      isBot:false,
      weaponId:spec.weaponId,
      camoId:spec.camoId,
      attachments:spec.attachments,
      targetRenderer:typeof renderer!=='undefined'?renderer:null
    });
    lobbyOperatorRoot.scale.setScalar(1.08);
    lobbyOperatorRoot.traverse((obj)=>{
      if(obj&&obj.isMesh){
        obj.castShadow=true;
        obj.receiveShadow=true;
      }
    });
    lobbyOperatorGroup.add(lobbyOperatorRoot);
    lobbyOperatorSig=sig;
  }
  return lobbyOperatorGroup;
}
window.refreshLobbyOperatorWeapon=function(){
  lobbyOperatorSig='';
  if(!inLevel)ensureLobbyOperator();
};
const pauseStartCameraPosition=V3();
const pauseStartCameraQuaternion=new THREE.Quaternion();
const pauseDesiredCameraPosition=V3();
const pauseCameraTarget=V3();
const pauseCameraRight=V3();
const pauseCameraForward=V3();
// A Camera's lookAt points its -Z axis at the target. Object3D.lookAt
// has the opposite facing convention, which made the pause view point away
// from the runner.
const pauseCameraLooker=new THREE.PerspectiveCamera(85,1,0.1,100);

function ensurePauseAvatarVisual(){
  if(pauseAvatarVisual)return;
  pauseAvatarVisual=CombatSystem.createPauseAvatar();
  pauseAvatarVisual.hpFill.visible=false;
  pauseAvatarVisual.hpBg.visible=false;
  pauseAvatarVisual.label.visible=false;
  pauseAvatarVisual.group.visible=false;
  pauseAvatarVisual.group.traverse(obj=>{
    if(obj.isMesh)obj.castShadow=true;
  });
  scene.add(pauseAvatarVisual.group);
}
const surfHintEl=$('surfHint');
const crosshairEl=$('crosshair');
const fpsCounterEl=$('fpsCounter');
const _prefersReducedMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
let _fpsAccumFrames=0;
let _fpsWindowStart=0;
let _lastFpsText='';
let _lastFpsTier='';
function syncFpsCounterVisibility(){
  const shown=!(window.activeSettings&&window.activeSettings.showFps===false);
  if(fpsCounterEl)fpsCounterEl.style.display=shown?'':'none';
  if(document.body)document.body.dataset.fpsVisible=shown?'1':'0';
}
window.syncFpsCounterVisibility=syncFpsCounterVisibility;
window.activeSettings=VelocitySettings.loadLocal();
if(typeof applyGraphicsSettings==='function')applyGraphicsSettings(window.activeSettings,levelGroup);
syncFpsCounterVisibility();
window.activeInventory=KnivesSystem.loadLocal();

// VELOCITY_TEST is a disposable local sandbox. Snapshot every inventory-owned
// storage key before entering so test purchases/drops/sales never touch the
// normal local profile or the signed-in cloud inventory.
const VELOCITY_TEST_SNAPSHOT_KEY='velocity_test_inventory_snapshot_v1';
const VELOCITY_TEST_COINS=9999999;
function syncVelocityTestMode(refreshUi=true){
  const wantsTest=String(window.activeSettings&&window.activeSettings.displayName||'').trim().toUpperCase()==='VELOCITY_TEST';
  const keys=[KnivesSystem.STORAGE_KEY,KnivesSystem.BACKUP_STORAGE_KEY,KnivesSystem.SOLD_IDS_STORAGE_KEY,KnivesSystem.DIRTY_STORAGE_KEY];
  if(wantsTest){
    if(!window.VELOCITY_TEST_MODE){
      try{
        // Keep the original snapshot across reloads while the test username is active.
        if(!localStorage.getItem(VELOCITY_TEST_SNAPSHOT_KEY)){
          const snapshot={};
          for(const key of keys)snapshot[key]=localStorage.getItem(key);
          localStorage.setItem(VELOCITY_TEST_SNAPSHOT_KEY,JSON.stringify(snapshot));
        }
      }catch(err){
        console.warn('Could not snapshot the normal inventory before entering test mode:',err);
      }
    }
    window.VELOCITY_TEST_MODE=true;
    window.activeInventory.coins=VELOCITY_TEST_COINS;
    window.activeInventory=KnivesSystem.saveLocal(window.activeInventory);
    KnivesSystem.setLocalDirty(false);
    if(refreshUi){
      updateArmorySyncLabel('TEST MODE · LOCAL ONLY');
      updateArmoryBadges();
    }
    return;
  }
  if(window.VELOCITY_TEST_MODE){
    window.VELOCITY_TEST_MODE=false;
    try{
      const raw=localStorage.getItem(VELOCITY_TEST_SNAPSHOT_KEY);
      if(raw){
        const snapshot=JSON.parse(raw);
        for(const key of keys){
          if(Object.prototype.hasOwnProperty.call(snapshot,key)){
            if(snapshot[key]===null)localStorage.removeItem(key);
            else localStorage.setItem(key,snapshot[key]);
          }
        }
        localStorage.removeItem(VELOCITY_TEST_SNAPSHOT_KEY);
      }
    }catch(err){
      console.warn('Could not restore the normal inventory after test mode:',err);
    }
    window.activeInventory=KnivesSystem.loadLocal();
    if(refreshUi){
      updateArmorySyncLabel('LOCAL ONLY');
      updateArmoryBadges();
    }
  }
}
syncVelocityTestMode(false);
window.activeLoadouts=LoadoutsSystem.loadLocal();
window.isRebindingInput=false;
window.isScoreboardHeld=false;
ghostVisual=GhostSystem.createGhostMesh(THREE,scene);
CombatSystem.ensureInit(scene);
ViewmodelSystem.init(renderer);
ViewmodelSystem.applySettings(window.activeSettings);
const ALL_WEAPON_TYPES=(window.KnivesSystem&&Array.isArray(KnivesSystem.WEAPON_TYPE_IDS))
  ?KnivesSystem.WEAPON_TYPE_IDS
  :['rifle','smg','shotgun','awp','revolver','deagle','pistol'];
function syncEquippedWeaponsToViewmodel(){
  const camos=(window.activeLoadouts&&window.activeLoadouts.equippedWeaponCamos)||{};
  for(const wt of ALL_WEAPON_TYPES){
    const skinItem=KnivesSystem.getEquippedWeapon(window.activeInventory,wt);
    if(skinItem){
      const camoId=camos[wt];
      ViewmodelSystem.equipWeaponSkin(camoId?{...skinItem,skinId:camoId,floatValue:0.01,patternSeed:42}:skinItem);
    }
  }
}
function applyActiveLoadoutToRuntime(opts){
  const activeLd=LoadoutsSystem.getActiveLoadout(window.activeLoadouts);
  if(activeLd&&activeLd.melee&&activeLd.melee.knifeItemId){
    const meleeKnife=(window.activeInventory.knives||[]).find(k=>k.id===activeLd.melee.knifeItemId);
    if(meleeKnife){
      window.activeInventory.equippedKnifeId=meleeKnife.id;
      ViewmodelSystem.equipKnife(meleeKnife,false);
    }
  }
  CombatSystem.applyLoadout(activeLd,window.activeInventory,window.activeLoadouts.equippedWeaponSkins,window.activeLoadouts.equippedWeaponCamos);
  if(!opts||!opts.keepSlot){
    CombatSystem.switchSlot(CombatSystem.getState().activeSlot,false);
  }
  lastHudSlot='';
  lastHudAmmo=-1;
  lastHudWeaponSig='';
}
function applySavedLoadoutByIndex(idx){
  if(!window.activeLoadouts||!Array.isArray(window.activeLoadouts.loadouts))return false;
  const cleanIdx=Math.max(0,Math.min(window.activeLoadouts.loadouts.length-1,Math.floor(Number(idx)||0)));
  const slot=window.activeLoadouts.loadouts[cleanIdx];
  if(!slot)return false;
  window.activeLoadouts.activeIndex=cleanIdx;
  if(window.LoadoutsSystem&&typeof window.LoadoutsSystem.saveLocal==='function'){
    window.activeLoadouts=window.LoadoutsSystem.saveLocal(window.activeLoadouts,undefined,{markDirty:true});
  }
  if(typeof window.scheduleCloudLoadoutsSave==='function'){
    window.scheduleCloudLoadoutsSave();
  }
  applyActiveLoadoutToRuntime({keepSlot:false});
  if(window.CombatSystem){
    window.CombatSystem.resetAmmo();
    window.CombatSystem.switchSlot('primary',true);
  }
  if(window.ViewmodelSystem)window.ViewmodelSystem.triggerDraw();
  return true;
}
window.applySavedLoadoutByIndex=applySavedLoadoutByIndex;

let _vmCosmeticsSynced=false;
function syncInventoryCosmeticsToViewmodel(){
  ViewmodelSystem.equipGlove(KnivesSystem.getEquippedGlove(window.activeInventory));
  ViewmodelSystem.equipKnife(KnivesSystem.getEquippedKnife(window.activeInventory),false);
  syncEquippedWeaponsToViewmodel();
  applyActiveLoadoutToRuntime();
  _vmCosmeticsSynced=true;
}

// Pending mid-match loadout switch (applied immediately on respawn or within spawn grace window)
let pendingLoadoutIndex=-1;
let lastLocalRespawnAtMs=0;
window.queueRespawnLoadout=function(idx){
  const cleanIdx=Math.max(0,Math.min((window.activeLoadouts&&window.activeLoadouts.loadouts?window.activeLoadouts.loadouts.length-1:4),Math.floor(Number(idx)||0)));
  const now=performance.now();
  const inGrace=(now-lastLocalRespawnAtMs)<=3500;
  if(inGrace){
    pendingLoadoutIndex=-1;
    applySavedLoadoutByIndex(cleanIdx);
    return {appliedImmediately:true,index:cleanIdx};
  }
  pendingLoadoutIndex=cleanIdx;
  return {appliedImmediately:false,index:cleanIdx};
};
window.getPendingLoadoutIndex=function(){return pendingLoadoutIndex;};
window.applyPendingLoadoutIfAny=function(){
  lastLocalRespawnAtMs=performance.now();
  if(pendingLoadoutIndex>=0){
    const idx=pendingLoadoutIndex;
    pendingLoadoutIndex=-1;
    applySavedLoadoutByIndex(idx);
    if(typeof showToast==='function'){
      const ld=window.activeLoadouts&&window.activeLoadouts.loadouts&&window.activeLoadouts.loadouts[idx];
      showToast(`LOADOUT EQUIPPED · ${((ld&&ld.name)||('LOADOUT '+(idx+1))).toUpperCase()}`);
    }
  }
};

function updateGhostVisual(dt){
  if(!course){
    GhostSystem.updateGhostMesh(ghostVisual,null);
    document.body.dataset.ghostActive='0';
    return;
  }
  const sel=GhostSystem.selectGhostEntry(ghostMode,ghostPb,ghostLast);
  if(!sel.ghost){
    GhostSystem.updateGhostMesh(ghostVisual,null);
    document.body.dataset.ghostActive='0';
    return;
  }
  const t=player.runStarted?player.runTime:(player.runTime>0?player.runTime:0);
  const pose=GhostSystem.sampleGhost(sel.ghost,t);
  GhostSystem.updateGhostMesh(ghostVisual,pose,_rp,dt,sel.kind);
  document.body.dataset.ghostActive=pose?'1':'0';
}

function render(dt){
  const p=player,C=CFG,a=acc/TICK;
  _rp.lerpVectors(p.prev,p.pos,a);                      // interpolate between physics ticks
  if(renderer.shadowMap.enabled){
    shadowUpdateTimer+=dt;
    const gfxProf=window.__velocityGfxProfile;
    const snapStep=(gfxProf&&gfxProf.shadowSnap)||6;
    const invSnap=1/snapStep;
    const minInterval=(gfxProf&&gfxProf.shadowInterval)||0.25;
    const snapX=Math.round(_rp.x*invSnap)*snapStep;
    const snapY=Math.round(_rp.y*invSnap)*snapStep;
    const snapZ=Math.round(_rp.z*invSnap)*snapStep;
    const movedSnap=snapX!==lastSunSnapX||snapY!==lastSunSnapY||snapZ!==lastSunSnapZ;
    if(movedSnap||shadowUpdateTimer>=minInterval){
      lastSunSnapX=snapX;lastSunSnapY=snapY;lastSunSnapZ=snapZ;
      shadowUpdateTimer=0;
      sun.position.set(snapX-45,snapY+75,snapZ+30);
      sun.target.position.set(snapX,snapY,snapZ);
      sun.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate=true;
    }
  }
  p.eye+=((p.low?C.eyeLow:C.eyeStand)-p.eye)*Math.min(1,dt*14);
  _right.set(Math.cos(p.yaw),0,-Math.sin(p.yaw));
  const isSurfDisplay=p.surfing||p.surfGrace>0.04;
  const rollT=p.wallrun?-C.wallRoll*Math.sign(_right.dot(p.wallN)):(isSurfDisplay?-C.surfRoll*Math.sign(_right.dot(p.surfN)):0);
  p.roll+=(rollT-p.roll)*Math.min(1,dt*8);
  const killcamActive=Boolean(inLevel&&!pauseWorldViewActive&&window.KillcamSystem&&typeof window.KillcamSystem.isActive==='function'&&window.KillcamSystem.isActive());
  if(!inLevel){
    pauseViewBlend=0;
    if(pauseAvatarVisual)pauseAvatarVisual.group.visible=false;
    const opStage=ensureLobbyOperator();
    if(opStage&&lobbyOperatorRoot){
      opStage.visible=true;
      // Place hero operator on the Nuketown mid-street facing the camera with the iconic bus, truck & houses behind
      const opX=0,opY=0.02,opZ=17.5;
      opStage.position.set(opX,opY,opZ);
      opStage.rotation.y=0.22;
      const nowS=performance.now()*0.001;
      const VI=window.VelocityInternal;
      if(VI&&typeof VI.updateOperatorAnimation==='function'){
        VI.updateOperatorAnimation(lobbyOperatorRoot,{
          speed:0,
          grounded:true,
          sliding:false,
          crouching:false,
          wallrun:false,
          sprinting:false,
          aimPitch:0.02+Math.sin(nowS*0.9)*0.025,
          weaponId:getLobbyActiveWeaponSpec().weaponId
        },dt);
      }
      // Subtle heroic idle breathing & mouse-parallax cinematic camera framing
      const motionScale=_prefersReducedMotion?0:1;
      lobbySmoothX+=(lobbyPointerX-lobbySmoothX)*Math.min(1,dt*4.5);
      lobbySmoothY+=(lobbyPointerY-lobbySmoothY)*Math.min(1,dt*4.5);
      const swayX=Math.sin(nowS*0.42)*0.14*motionScale+lobbySmoothX*0.28*motionScale;
      const swayY=Math.sin(nowS*0.65)*0.035*motionScale-lobbySmoothY*0.10*motionScale;
      if(lobbyCameraFovPrev===null)lobbyCameraFovPrev=camera.fov;
      if(Math.abs(camera.fov-44)>0.1){
        camera.fov=44;
        camera.updateProjectionMatrix();
      }
      // Position camera in front of the operator (+Z) looking back toward -Z (Nuketown center)
      // Slight left offset on target places operator cleanly right-of-center for CoD lobby balance
      camera.position.set(opX+0.55+swayX,opY+1.52+swayY,opZ+3.35);
      camera.lookAt(opX-0.32,opY+1.26,opZ);
    }else{
      const t=_prefersReducedMotion?0.65:performance.now()*0.00011;
      const r=78;
      camera.position.set(Math.cos(t)*r,34+Math.sin(t*1.6)*3.2,Math.sin(t)*r);
      camera.lookAt(0,12,0);
    }
  }else if(pauseWorldViewActive&&inLevel){
    if(lobbyOperatorGroup)lobbyOperatorGroup.visible=false;
    if(lobbyCameraFovPrev!==null){
      camera.fov=(window.activeSettings&&window.activeSettings.baseFov)||lobbyCameraFovPrev||C.fovBase;
      camera.updateProjectionMatrix();
      lobbyCameraFovPrev=null;
    }
    ensurePauseAvatarVisual();
    pauseAvatarVisual.group.visible=true;
    pauseAvatarVisual.group.position.copy(_rp);
    pauseAvatarVisual.group.rotation.y=p.yaw;
    if(CombatSystem&&typeof CombatSystem.updateAvatarChronoVisual==='function'){
      const csNow=CombatSystem.getChronoState();
      CombatSystem.updateAvatarChronoVisual(pauseAvatarVisual,csNow?csNow.tier:0,dt);
    }

    // Camera moves in front of the runner and slightly to one side, looking
    // back toward their face so the character reads clearly beside the panel.
    pauseCameraForward.set(-Math.sin(p.yaw),0,-Math.cos(p.yaw));
    pauseCameraRight.set(Math.cos(p.yaw),0,-Math.sin(p.yaw));
    pauseCameraTarget.set(_rp.x,_rp.y+1.08,_rp.z);
    pauseDesiredCameraPosition.copy(_rp)
      .addScaledVector(pauseCameraForward,4.45)
      .addScaledVector(pauseCameraRight,1.15);
    pauseDesiredCameraPosition.y+=2.12;
    pauseCameraLooker.position.copy(pauseDesiredCameraPosition);
    pauseCameraLooker.lookAt(pauseCameraTarget);

    pauseViewBlend=Math.min(1,pauseViewBlend+dt*4.6);
    const eased=pauseViewBlend*pauseViewBlend*(3-2*pauseViewBlend);
    camera.position.lerpVectors(pauseStartCameraPosition,pauseDesiredCameraPosition,eased);
    camera.quaternion.slerpQuaternions(
      pauseStartCameraQuaternion,
      pauseCameraLooker.quaternion,
      eased
    );
  }else if(killcamActive){
    if(lobbyOperatorGroup)lobbyOperatorGroup.visible=false;
    pauseViewBlend=0;
    if(pauseAvatarVisual)pauseAvatarVisual.group.visible=false;
    const kcBaseFov=(window.activeSettings&&window.activeSettings.baseFov)||C.fovBase;
    window.KillcamSystem.update(dt,camera,scene,kcBaseFov);
  }else{
    if(lobbyOperatorGroup)lobbyOperatorGroup.visible=false;
    if(lobbyCameraFovPrev!==null){
      camera.fov=(window.activeSettings&&window.activeSettings.baseFov)||lobbyCameraFovPrev||C.fovBase;
      camera.updateProjectionMatrix();
      lobbyCameraFovPrev=null;
    }
    pauseViewBlend=0;
    if(pauseAvatarVisual)pauseAvatarVisual.group.visible=false;
    camera.position.set(_rp.x,_rp.y+p.eye,_rp.z);
    camera.rotation.set(p.pitch,p.yaw,p.roll);
  }
  const sp=Math.hypot(p.vel.x,p.vel.z);
  // Advance combat first so the world camera and viewmodel consume the same ADS snapshot.
  let combatFrameState=null;
  if(inLevel){
    const botTargetState=NetcodeSystem.getState();
    const arenaCourseMeta=window.CourseCatalog&&typeof window.CourseCatalog.getCourseMeta==='function'
      ?window.CourseCatalog.getCourseMeta(level.id):null;
    const botMovementContext={
      config:CFG,
      solids,
      solidMeshes,
      pads,
      boosters,
      teleporters,
      killY:level&&typeof level.killY==='number'?level.killY:-18,
      mapId:botTargetState.mapId||level.id,
      abilitiesAllowed:!(arenaCourseMeta&&arenaCourseMeta.category==='surf'),
      arenaSpawns:botTargetState.players
    };
    CombatSystem.update(dt,{
      uid:botTargetState.localUid,
      localTeam:botTargetState.localTeam,
      position:_rp,
      yaw:p.yaw,
      pitch:p.pitch,
      eye:p.eye,
      velocity:p.vel,
      playerObj:p,
      hp:botTargetState.localHp,
      alive:botTargetState.localAlive!==false,
      isHost:botTargetState.role==='host',
      phase:botTargetState.phase,
      mode:botTargetState.mode,
      players:botTargetState.players
    },solidMeshes,botMovementContext);
    if(typeof CombatSystem.consumeChargedShot==='function'&&CombatSystem.consumeChargedShot()){
      performFire(false);
    }
    if(typeof CombatSystem.consumeBurstShot==='function'&&CombatSystem.consumeBurstShot()){
      performFire(false,{isBurstFollowup:true});
    }
    combatFrameState=CombatSystem.getState();
  }
  if(inLevel&&!killcamActive){
    const baseFov=(window.activeSettings&&window.activeSettings.baseFov)||C.fovBase;
    const scopeMul=CombatSystem.getScopeFovMultiplier();
    const sprintFov=(p.sprintRaise||0)*5.2*(1-(combatFrameState?combatFrameState.adsProgress:0));
    const speedFov=Math.min(sp*C.fovPerSpeed,C.fovMax);
    const targetFov=(baseFov+speedFov+sprintFov)*scopeMul;
    const fovRate=5+13*(combatFrameState?combatFrameState.adsProgress:0);
    const nextFov=camera.fov+(targetFov-camera.fov)*Math.min(1,dt*fovRate);
    if(Math.abs(nextFov-camera.fov)>0.004){
      camera.fov=nextFov;
      camera.updateProjectionMatrix();
    }
  }
  if(inLevel&&!pauseWorldViewActive&&combatFrameState&&combatFrameState.nuke&&combatFrameState.nuke.shake>0.01){
    const sh=combatFrameState.nuke.shake;
    const amp=sh*sh*0.18;
    camera.position.x+=(Math.random()-0.5)*amp*2;
    camera.position.y+=(Math.random()-0.5)*amp*2;
    camera.rotation.z+=(Math.random()-0.5)*sh*0.032;
  }
  const spDisp=Math.round(sp);
  if(spDisp!==lastSpeedDisp){lastSpeedDisp=spDisp;speedEl.textContent=spDisp;}
  if(p.runStarted)timerEl.textContent=fmt(p.runTime);
  const chronoOn=Boolean(inLevel&&combatFrameState&&combatFrameState.chronoActive);
  const chronoPhase=chronoOn&&combatFrameState.chronoTier>=2;
  const stateLabel=!inLevel?'READY':chronoOn?`${chronoPhase?'PHASE':'CHRONO'} ${combatFrameState.chronoTimeScale.toFixed(2)}×`:p.vaulting?'VAULT':p.wallrun?'WALLRUN':p.grapple?'TETHER':isSurfDisplay?'SURFING':p.low&&p.grounded?'SLIDE':p.sprinting?'SPRINTING':p.grounded?'GROUNDED':'AIRBORNE';
  if(crosshairEl&&inLevel){
    const adsP=combatFrameState?(combatFrameState.adsProgress||0):0;
    const fireRec=combatFrameState&&combatFrameState.fireKick?combatFrameState.fireKick:0;
    const speedBloom=Math.min(18,sp*0.62);
    const airBloom=!p.grounded?10:0;
    const slideBloom=(p.low&&p.grounded)?5:0;
    const spreadPx=Math.round((speedBloom+airBloom+slideBloom+fireRec*22)*(1-adsP*0.85));
    crosshairEl.style.setProperty('--ch-spread',spreadPx+'px');
    crosshairEl.dataset.sprinting=(p.sprintRaise>0.35&&adsP<0.05)?'1':'0';
  }
  if(stateLabel!==lastStateLabel){
    lastStateLabel=stateLabel;
    stateEl.textContent=stateLabel;
    stateEl.classList.toggle('surfing',!chronoOn&&stateLabel==='SURFING');
    stateEl.classList.toggle('chrono',chronoOn&&!chronoPhase);
    stateEl.classList.toggle('chrono-phase',chronoPhase);
  }
  if(chronoVignetteEl){
    const cw=inLevel&&combatFrameState?combatFrameState.chronoWeight:0;
    const tierStr=chronoPhase?'2':'1';
    const opStr=cw>0.02?cw.toFixed(2):'0';
    if(tierStr!==lastChronoTier){lastChronoTier=tierStr;chronoVignetteEl.dataset.tier=tierStr;}
    if(opStr!==lastChronoOp){lastChronoOp=opStr;chronoVignetteEl.style.opacity=opStr;}
  }
  const surfAttr=isSurfDisplay?'1':'0';
  if(surfAttr!==lastSurfingAttr){lastSurfingAttr=surfAttr;document.body.dataset.surfing=surfAttr;}
  if(surfHintEl){
    const hintOp=(inLevel&&overlay.style.display==='none'&&!!level.surfHint&&p.surfTime<1.2)?'1':'0';
    if(hintOp!==lastSurfHintOp){lastSurfHintOp=hintOp;surfHintEl.style.opacity=hintOp;}
  }
  if(p.grapple){
    if(!p.grappleLine){
      p.grappleLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(),V3()]),new THREE.LineBasicMaterial({color:0x65e7ff}));
      p.grappleLine.frustumCulled=false;scene.add(p.grappleLine);
    }
    const pos=p.grappleLine.geometry.attributes.position;
    pos.setXYZ(0,_rp.x,_rp.y+1.2,_rp.z);pos.setXYZ(1,p.grapple.x,p.grapple.y,p.grapple.z);pos.needsUpdate=true;
  }else if(p.grappleLine){scene.remove(p.grappleLine);p.grappleLine=null;}
  updateGhostVisual(dt);
  if(inLevel){
    NetcodeSystem.update(dt,{x:_rp.x,y:_rp.y,z:_rp.z,yaw:p.yaw,slot:combatFrameState.activeSlot,ct:combatFrameState.chronoTier||0});
    const nsNow=NetcodeSystem.getState();
    if(nsNow&&nsNow.isArena&&nsNow.mapId!=='sandbox'&&window.KillcamSystem&&typeof window.KillcamSystem.recordSnapshot==='function'&&!killcamActive){
      const localEq=typeof CombatSystem.getLocalEquippedBuild==='function'?CombatSystem.getLocalEquippedBuild():null;
      window.KillcamSystem.recordSnapshot(performance.now()*0.001,{
        uid:nsNow.localUid,
        x:_rp.x,
        y:_rp.y,
        z:_rp.z,
        yaw:p.yaw,
        pitch:p.pitch,
        eye:p.eye,
        ads:combatFrameState?combatFrameState.adsProgress:0,
        posture:!p.grounded?'airborne':(p.low?'crouching':'standing'),
        weaponId:(localEq&&localEq.weaponId)||(combatFrameState?combatFrameState.weaponId:'rifle'),
        camoId:(localEq&&localEq.camoId)||'factory',
        alive:nsNow.localAlive!==false
      },nsNow.players);
    }
    ViewmodelSystem.update(dt,p,combatFrameState.adsProgress,combatFrameState.chronoWeight||0);
    updateCombatHud();
    if(window.TdmHud&&typeof window.TdmHud.update==='function'){
      window.TdmHud.update(nsNow,dt,p,level);
    }
  }
  if(window.MobileControls){
    const overlayHidden=overlay.style.display==='none';
    const voting=typeof isMatchOverVoting==='function'&&isMatchOverVoting();
    const touchVis=window.MobileControls.updateVisibility({inLevel,overlayHidden,voting});
    if(touchVis&&inLevel){
      window.MobileControls.syncHudState({
        combat:combatFrameState,
        netcode:NetcodeSystem.getState(),
        isDedicatedSurf:isDedicatedSurfMap(),
        hasCourse:Boolean(course),
        burstCd,
        grappleActive:Boolean(p.grapple)
      });
    }
  }
  if(window.DevMode&&typeof window.DevMode.isCombatCheatActive==='function'&&window.DevMode.isCombatCheatActive('zeroCooldowns')){
    burstCd=0;
  }
  const runAttr=p.runStarted?'1':'0';
  if(runAttr!==lastRunStartedAttr){lastRunStartedAttr=runAttr;document.body.dataset.runStarted=runAttr;}
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)toast.style.opacity=0;}
  if(weaponXpToastTimer>0){weaponXpToastTimer-=dt;if(weaponXpToastTimer<=0&&weaponXpToastEl)weaponXpToastEl.style.opacity='0';}
}
window.devBoostPlayerVelocity=function(extra){
  if(!inLevel||!p||!p.vel)return;
  const spd=Number(extra)||18;
  p.vel.x+=-Math.sin(p.yaw)*spd;
  p.vel.z+=-Math.cos(p.yaw)*spd;
  p.vel.y=Math.max(p.vel.y,5.5);
  p.grounded=false;
};

let frameId=0;
function afterDraw(cb){
  const gl=renderer.getContext();
  if(!gl||typeof gl.fenceSync!=='function'){frameId=setTimeout(()=>cb(performance.now()),80);return;}
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  gl.flush();
  const poll=()=>{
    const st=sync&&gl.getSyncParameter(sync,gl.SYNC_STATUS);
    if(st===gl.UNSIGNALED){frameId=setTimeout(poll,5);}
    else{if(sync)gl.deleteSync(sync);frameId=setTimeout(()=>cb(performance.now()),80);}
  };
  frameId=setTimeout(poll,5);
}

let _lastMenuRenderAt=0;
function isOpaqueModalOpen(){
  return Boolean(
    (typeof armoryPanelEl!=='undefined'&&armoryPanelEl&&armoryPanelEl.style.display!=='none')||
    (typeof loadoutsPanelEl!=='undefined'&&loadoutsPanelEl&&loadoutsPanelEl.style.display!=='none')||
    (typeof serversPanelEl!=='undefined'&&serversPanelEl&&serversPanelEl.style.display!=='none')||
    (typeof courseBrowserPanelEl!=='undefined'&&courseBrowserPanelEl&&courseBrowserPanelEl.style.display!=='none')||
    (typeof dailyHubEl!=='undefined'&&dailyHubEl&&dailyHubEl.style.display!=='none')||
    (typeof settingsPanelEl!=='undefined'&&settingsPanelEl&&settingsPanelEl.style.display!=='none')
  );
}

function frame(now){
  const rawDtMs=now-last;
  const dt=Math.min(rawDtMs/1000,.1);last=now;
  const activePlay=locked||(inLevel&&overlay.style.display==='none');
  if(fpsCounterEl&&(!window.activeSettings||window.activeSettings.showFps!==false)){
    if(_fpsWindowStart===0)_fpsWindowStart=now;
    _fpsAccumFrames++;
    const elapsed=now-_fpsWindowStart;
    if(elapsed>=400){
      const fps=Math.round((_fpsAccumFrames*1000)/elapsed);
      const ms=Math.max(1,Math.round(elapsed/_fpsAccumFrames));
      const txt=`${fps} FPS · ${ms}ms`;
      if(txt!==_lastFpsText){
        _lastFpsText=txt;
        fpsCounterEl.textContent=txt;
      }
      const tier=fps>=50?'good':(fps>=30?'mid':'low');
      if(tier!==_lastFpsTier){
        _lastFpsTier=tier;
        fpsCounterEl.dataset.tier=tier;
      }
      _fpsAccumFrames=0;
      _fpsWindowStart=now;
    }
  }
  const worldNow=typeof getSyncedWorldTimeSec==='function'?getSyncedWorldTimeSec(now):now*0.001;
  if(activePlay){
    acc+=dt;
    const steps=Math.min(20,Math.floor(acc/TICK));
    for(let n=0;n<steps;n++){
      step(TICK,worldNow-(steps-1-n)*TICK);
      acc-=TICK;
    }
    if(steps===20)acc=0;
  }else{
    acc=0;
    if(inLevel&&typeof updateLevelDynamics==='function')updateLevelDynamics(worldNow,true);
  }
  render(dt);
  const skipBgRender=!activePlay&&isOpaqueModalOpen();
  const isLowMenu=!activePlay&&((window.__velocityGfxProfile&&window.__velocityGfxProfile.resolved==='low')||isLowEndGpu||isSoftwareGl);
  const shouldRenderScene=!skipBgRender&&(!isLowMenu||(now-_lastMenuRenderAt)>=66);
  if(shouldRenderScene){
    if(!activePlay)_lastMenuRenderAt=now;
    renderer.render(scene,camera);
    const kcPlaying=Boolean(window.KillcamSystem&&typeof window.KillcamSystem.isActive==='function'&&window.KillcamSystem.isActive());
    if(inLevel&&!pauseWorldViewActive){
      if(kcPlaying&&typeof window.KillcamSystem.renderKillerViewmodel==='function'){
        window.KillcamSystem.renderKillerViewmodel(renderer);
      }else if(!kcPlaying){
        ViewmodelSystem.render(renderer);
      }
    }
  }
  if(isSoftwareGl)afterDraw(frame);
  else frameId=requestAnimationFrame(frame);
}
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  if((loadoutsPanelEl&&loadoutsPanelEl.style.display!=='none')||(armoryPanelEl&&armoryPanelEl.style.display!=='none')){
    ArmoryPreview.resize();
  }
  if(serversPanelEl&&serversPanelEl.style.display!=='none'&&typeof ArenaPreview3D!=='undefined'){
    ArenaPreview3D.resize();
  }
  if(courseBrowserPanelEl&&courseBrowserPanelEl.style.display!=='none'&&typeof CoursePreview3D!=='undefined'){
    CoursePreview3D.resize();
  }
});

// ---------- levels + seeded daily courses + 8 competitive PvP arenas ----------
const LEVELS={
  sandbox:{name:'SANDBOX',build:buildSandbox}
};
if(typeof ArenaCatalog!=='undefined'&&Array.isArray(ArenaCatalog.ARENA_CATALOG)){
  for(const a of ArenaCatalog.ARENA_CATALOG){
    LEVELS[a.id]={
      name:`ARENA · ${a.shortName}`,
      build:()=>a.build(),
      meta:a
    };
  }
}else{
  if(typeof buildArenaNuketown==='function')LEVELS.arena_nuketown={name:'ARENA · NUKETOWN',build:buildArenaNuketown};
  if(typeof buildArenaRust==='function')LEVELS.arena_rust={name:'ARENA · RUST',build:buildArenaRust};
}
if(typeof CourseCatalog!=='undefined'&&Array.isArray(CourseCatalog.COURSE_CATALOG)){
  for(const c of CourseCatalog.COURSE_CATALOG){
    LEVELS[c.id]={
      name:`${c.category==='surf'?'SURF':'TIME TRIAL'} · ${c.name.toUpperCase()}`,
      build:()=>c.build(),
      meta:c
    };
  }
}else{
  LEVELS.course1={name:'COURSE 01',build:buildCourse1};
  LEVELS.surf1={name:'SURF 01',build:buildSurfMap1};
}
const worldBuildApi={
  slab,
  addBox,
  addRamp,
  addSurfWedge,
  addSurfCurve,
  addLaunchPad,
  buildGates,
  gateText,
  V3,
  materials:{concrete,cyan,orange,dark,floorMat,surfMat}
};

function clearWorldGroup(){
  scene.remove(levelGroup);
  const disposed=new Set();
  levelGroup.traverse(o=>{
    if(o.geometry&&!disposed.has(o.geometry)){
      disposed.add(o.geometry);
      o.geometry.dispose();
    }
  });
  if(typeof disposeDetachedLevelGeometries==='function')disposeDetachedLevelGeometries();
  levelGroup=new THREE.Group();
  scene.add(levelGroup);
  solids.length=0;solidMeshes.length=0;pads=[];
  if(typeof boosters!=='undefined')boosters=[];
  if(typeof teleporters!=='undefined')teleporters=[];
  if(typeof failZones!=='undefined')failZones=[];
  if(typeof levelUpdaters!=='undefined')levelUpdaters=[];
  if(typeof CombatSystem!=='undefined'&&typeof CombatSystem.clearCombatFx==='function')CombatSystem.clearCombatFx();
}

function activateLoadedLevel(built,displayName,opts){
  const o=opts||{};
  level=built;
  course=level.course||null;
  SPAWN=level.spawn&&typeof level.spawn.clone==='function'?level.spawn:V3(level.spawn?level.spawn.x:0,level.spawn?level.spawn.y:0,level.spawn?level.spawn.z:0);
  SPAWN_YAW=Number.isFinite(level.yaw)?level.yaw:(Number.isFinite(level.spawnYaw)?level.spawnYaw:Math.PI);
  const id=level.id;
  if(typeof optimizeStaticLevelMeshes==='function'){
    optimizeStaticLevelMeshes(levelGroup);
  }
  if(typeof applyLevelTheme==='function'){
    applyLevelTheme(built.theme||'slate');
  }
  if(typeof applyGraphicsSettings==='function'){
    applyGraphicsSettings(window.activeSettings,levelGroup);
  }
  PB_KEY='velocity_pb_'+id;
  SPL_KEY='velocity_splits_'+id;
  GHOST_PB_KEY='velocity_ghost_pb_'+id;
  GHOST_LAST_KEY='velocity_ghost_last_'+id;
  player.best=Number(localStorage.getItem(PB_KEY)||0);
  try{bestSplits=JSON.parse(localStorage.getItem(SPL_KEY)||'[]');}catch(_){bestSplits=[];}
  if(course){loadCourseGhosts(id);}
  else{ghostPb=null;ghostLast=null;updateGhostHud();}
  pbEl.textContent=course?(player.best>0?'PERSONAL BEST '+fmt(player.best):'PERSONAL BEST —:—.---'):'';
  document.querySelector('.rightstats').style.display=course?'':'none';
  $('levelName').textContent=displayName;
  const courseMeta=typeof CourseCatalog!=='undefined'?CourseCatalog.getCourseMeta(id):null;
  let pauseSub=displayName;
  if(courseMeta){
    const fmtLabel=courseMeta.format==='staged'?`STAGED (${courseMeta.cpCount} STAGES)`:`LINEAR (${courseMeta.cpCount} CPs)`;
    pauseSub=`${displayName} · T${courseMeta.tier} ${fmtLabel}`;
  }else if(level.meta){
    pauseSub=`${displayName} · ${level.meta.lengthLabel} (${level.meta.segmentCount} SEGMENTS)`;
  }
  $('pauseCourseLabel').textContent=pauseSub;
  const pauseChangeMapBtn=$('pauseChangeMap');
  if(pauseChangeMapBtn){
    pauseChangeMapBtn.style.display=courseMeta?'':'none';
    if(courseMeta){
      pauseChangeMapBtn.textContent=courseMeta.category==='surf'?'CHANGE SURF MAP':'CHANGE TIME TRIAL';
    }
  }
  const pauseSandboxBotsBtn=$('pauseSandboxBots');
  if(pauseSandboxBotsBtn){
    pauseSandboxBotsBtn.style.display=id==='sandbox'?'':'none';
    pauseSandboxBotsBtn.textContent='SPAWN BOTS';
  }
  document.body.dataset.level=id;

  // Set up targets & arena spawns
  CombatSystem.clearTargets();
  CombatSystem.clearWarmupBots();
  if(built.targets&&built.targets.length>0){
    CombatSystem.setupTargets(built.targetMode||'gauntlet',built.targets,built.rangeMeta||null);
  }
  if(o.menuBackdrop){
    if(typeof NetcodeSystem.setArenaLevelData==='function')NetcodeSystem.setArenaLevelData(null);
    resetPlayer();
    toast.style.opacity=0;
    lastSunSnapX=NaN;
    if(renderer&&renderer.shadowMap&&renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;
    return;
  }
  if(built.isArena){
    if(typeof CombatSystem.resetMatchStreaks==='function')CombatSystem.resetMatchStreaks();
    const arenaSpawns=built.arenaSpawns||built.spawns||[];
    NetcodeSystem.setArenaSpawns(arenaSpawns);
    if(typeof NetcodeSystem.setArenaLevelData==='function')NetcodeSystem.setArenaLevelData(built);
    if(!o.keepSession&&!NetcodeSystem.getState().isArena){
      const startMode=(o.mode==='ffa_4p'||o.mode==='gun_game')?o.mode:'tdm_5v5';
      if(typeof NetcodeSystem.startSoloArena==='function'){
        NetcodeSystem.startSoloArena(id,startMode);
      }else{
        NetcodeSystem.startSoloWarmup(id,startMode);
      }
    }
    const ns=NetcodeSystem.getState();
    CombatSystem.setWarmupBotsVisible(false);
    CombatSystem.switchSlot('primary');
    if(ns&&ns.role==='host'){
      CombatSystem.syncArenaBots(ns.players||[],true);
    }
  }else{
    if(typeof NetcodeSystem.setArenaLevelData==='function')NetcodeSystem.setArenaLevelData(null);
    if(NetcodeSystem.getState().isArena)NetcodeSystem.leaveSession();
    CombatSystem.switchSlot(id==='sandbox'?'primary':'melee');
  }
  if(window.TdmHud&&typeof window.TdmHud.closeLoadoutPicker==='function'){
    window.TdmHud.closeLoadoutPicker();
  }
  if(!_vmCosmeticsSynced||!o.menuBackdrop){
    syncInventoryCosmeticsToViewmodel();
  }
  resetPlayer();
  ViewmodelSystem.triggerDraw();
  renderArenaHudStatic();
  toast.style.opacity=0;
  lastSunSnapX=NaN;
  if(renderer&&renderer.shadowMap&&renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;
}

function loadLevel(id,opts){
  clearWorldGroup();
  const built=LEVELS[id].build();
  activateLoadedLevel(built,LEVELS[id].name,opts);
}

function loadDailyCourse(dateKey,seedOverride){
  const dk=DailyCourseGen.isValidDateKey(dateKey)?dateKey:DailyCourseGen.getTodayDateKey();
  const seed=seedOverride||DailyCourseGen.canonicalDailySeed(dk);
  const id=DailyCourseGen.courseIdForDaily(dk);
  clearWorldGroup();
  const built=DailyCourseGen.buildSeededCourseInWorld(seed,{id,dateKey:dk},worldBuildApi);
  activateLoadedLevel(built,`DAILY · ${DailyCourseGen.formatDateDisplay(dk)}`);
  if(window.DailyBackend){
    window.DailyBackend.ensureDailyCourseRegistered(dk).catch(()=>{});
  }
}

function loadCustomSeedCourse(rawSeed){
  const norm=DailyCourseGen.normalizeCustomSeed(rawSeed)||DailyCourseGen.randomSeedCode();
  const id=DailyCourseGen.courseIdForSeed(norm);
  clearWorldGroup();
  const built=DailyCourseGen.buildSeededCourseInWorld(norm,{id,dateKey:null},worldBuildApi);
  activateLoadedLevel(built,`SEED · ${norm}`);
}

