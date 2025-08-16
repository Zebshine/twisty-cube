import React, { useEffect, useRef } from "react";

// Twisty Cube — single-file React component
// - Correct per-layer animation around cube origin (no drift)
// - Orbit drag + wheel zoom; camera snap buttons
// - Auto-scramble loop
// - Solver: exact IDDFS (admissible, pruned) → LBL fallback
// - Pre-plan: shows move count before executing
// - Solve Steps panel + Undo

export default function TwistyCube() {
  const rootRef = useRef(null);
  const viewportRef = useRef(null);
  const scrambleBtnRef = useRef(null);
  const solveBtnRef = useRef(null);
  const undoBtnRef = useRef(null);
  const playBtnRef = useRef(null);
  const resetBtnRef = useRef(null);
  const autoBtnRef = useRef(null);
  const yawLBtnRef = useRef(null);
  const yawRBtnRef = useRef(null);
  const pitchUBtnRef = useRef(null);
  const pitchDBtnRef = useRef(null);
  const speedRef = useRef(null);
  const speedValRef = useRef(null);
  const scrambleTextRef = useRef(null);
  const historyTextRef = useRef(null);
  const stepsRef = useRef(null);

  useEffect(() => {
    // ===== CSS ============================================================
    const css = document.createElement("style");
    css.textContent = `:root { --size: 58; --gap: 4; --sticker: 54; --rx: -20deg; --ry: 30deg; --zoom: 1; --core: 34; }
    *{ box-sizing:border-box; }
    body{ margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif; color:#1f2937; }
    .wrap{ display:grid; grid-template-columns:1fr 360px; gap:16px; padding:0 16px 24px; }
    @media (max-width:980px){ .wrap{ grid-template-columns:1fr; } }
    .scene-wrap{ background:#fff; border-radius:16px; box-shadow:0 8px 24px rgba(15,23,42,.12); overflow:hidden; }
    .scene{ height:560px; display:grid; place-items:center; perspective:900px; background:radial-gradient(1200px 500px at 50% 0%, #eef2ff, #ffffff 40%, #f8fafc 75%); }
    .viewport{ width:520px; height:520px; position:relative; transform-style:preserve-3d; transform-origin:50% 50%; transform: rotateX(var(--rx)) rotateY(var(--ry)) scale(var(--zoom)); transition:transform 120ms ease-out; cursor:grab; }
    .root{ position:absolute; left:50%; top:50%; width:0; height:0; transform:translate3d(-50%, -50%, 0); transform-style:preserve-3d; }
    .cubie{ position:absolute; width:calc(var(--size)*1px); height:calc(var(--size)*1px); transform-style:preserve-3d; }
    .face{ position:absolute; inset:0; transform-style:preserve-3d; backface-visibility:hidden; border-radius:12px; }
    .sticker{ position:absolute; width:calc(var(--sticker)*1px); height:calc(var(--sticker)*1px); left:calc((var(--size)-var(--sticker))/2*1px); top:calc((var(--size)-var(--sticker))/2*1px); border-radius:10px; border:2px solid rgba(0,0,0,.14); box-shadow:inset 0 0 0 2px rgba(0,0,0,.06); transform:translateZ(.8px); }
    .face.px{ transform: rotateY( 90deg) translateZ(calc(var(--size)/2*1px)); }
    .face.nx{ transform: rotateY(-90deg) translateZ(calc(var(--size)/2*1px)); }
    .face.py{ transform: rotateX(-90deg) translateZ(calc(var(--size)/2*1px)); }
    .face.ny{ transform: rotateX( 90deg) translateZ(calc(var(--size)/2*1px)); }
    .face.pz{ transform: translateZ(calc(var(--size)/2*1px)); }
    .face.nz{ transform: rotateY(180deg) translateZ(calc(var(--size)/2*1px)); }
    .U{ background:#ffffff; } .D{ background:#ffd500; } .L{ background:#ff5800; } .R{ background:#b71234; } .F{ background:#009b48; } .B{ background:#0046ad; }
    .core{ position:absolute; width:calc(var(--core)*1px); height:calc(var(--core)*1px); transform-style:preserve-3d; }
    .cface{ position:absolute; inset:0; background:#cbd5e1; border-radius:10px; box-shadow:inset 0 0 0 2px rgba(0,0,0,.10); }
    .cface.px{ transform: rotateY( 90deg) translateZ(calc(var(--core)/2*1px)); }
    .cface.nx{ transform: rotateY(-90deg) translateZ(calc(var(--core)/2*1px)); }
    .cface.py{ transform: rotateX(-90deg) translateZ(calc(var(--core)/2*1px)); }
    .cface.ny{ transform: rotateX( 90deg) translateZ(calc(var(--core)/2*1px)); }
    .cface.pz{ transform: translateZ(calc(var(--core)/2*1px)); }
    .cface.nz{ transform: rotateY(180deg) translateZ(calc(var(--core)/2*1px)); }
    button{ padding:8px 12px; border-radius:12px; border:none; background:#4f46e5; color:white; font-weight:600; cursor:pointer; box-shadow:0 2px 6px rgba(0,0,0,.12);} button:hover{filter:brightness(.95)}
    .secondary{ background:#111827; } .danger{background:#dc2626;} .green{background:#059669}
    .control-row{ display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
    .speed{ display:flex; align-items:center; gap:6px; background:#fff; padding:6px 10px; border-radius:12px; box-shadow:0 1px 3px rgba(0,0,0,.1);} 
    .mini{ padding:6px 10px; border-radius:10px; font-weight:600; }
    code{ background:#f1f5f9; padding:1px 4px; border-radius:6px; }
    `;
    document.head.appendChild(css);

    // ===== Math ===========================================================
    const I = () => [[1,0,0],[0,1,0],[0,0,1]];
    const matMul = (A, B) => [
      [A[0][0]*B[0][0] + A[0][1]*B[1][0] + A[0][2]*B[2][0], A[0][0]*B[0][1] + A[0][1]*B[1][1] + A[0][2]*B[2][1], A[0][0]*B[0][2] + A[0][1]*B[1][2] + A[0][2]*B[2][2]],
      [A[1][0]*B[0][0] + A[1][1]*B[1][0] + A[1][2]*B[2][0], A[1][0]*B[0][1] + A[1][1]*B[1][1] + A[1][2]*B[2][1], A[1][0]*B[0][2] + A[1][1]*B[1][2] + A[1][2]*B[2][2]],
      [A[2][0]*B[0][0] + A[2][1]*B[1][0] + A[2][2]*B[2][0], A[2][0]*B[0][1] + A[2][1]*B[1][1] + A[2][2]*B[2][1], A[2][0]*B[0][2] + A[2][1]*B[1][2] + A[2][2]*B[2][2]],
    ];
    const rotTurns = (axis, turns) => {
      const t = ((turns%4)+4)%4; let c=1,s=0; if(t===1){c=0;s=1;} else if(t===2){c=-1;s=0;} else if(t===3){c=0;s=-1;}
      if(axis==='x') return [[1,0,0],[0,c,-s],[0,s,c]];
      if(axis==='y') return [[c,0,s],[0,1,0],[-s,0,c]];
      return [[c,-s,0],[s,c,0],[0,0,1]];
    };
    const rotAngle = (axis, theta) => {
      const c=Math.cos(theta), s=Math.sin(theta);
      if(axis==='x') return [[1,0,0],[0,c,-s],[0,s,c]];
      if(axis==='y') return [[c,0,s],[0,1,0],[-s,0,c]];
      return [[c,-s,0],[s,c,0],[0,0,1]];
    };
    const setMatrixTransform = (el, R, tx, ty, tz) => {
      const m = `matrix3d(${R[0][0]}, ${R[1][0]}, ${R[2][0]}, 0, ${R[0][1]}, ${R[1][1]}, ${R[2][1]}, 0, ${R[0][2]}, ${R[1][2]}, ${R[2][2]}, 0, ${tx}, ${ty}, ${tz}, 1)`;
      el.style.transform = m;
    };

    // ===== DOM ============================================================
    const root = rootRef.current;
    const viewport = viewportRef.current;
    const scrambleBtn = scrambleBtnRef.current;
    const solveBtn = solveBtnRef.current;
    const undoBtn = undoBtnRef.current;
    const playBtn = playBtnRef.current;
    const resetBtn = resetBtnRef.current;
    const autoBtn = autoBtnRef.current;
    const yawLBtn = yawLBtnRef.current;
    const yawRBtn = yawRBtnRef.current;
    const pitchUBtn = pitchUBtnRef.current;
    const pitchDBtn = pitchDBtnRef.current;
    const speed = speedRef.current;
    const speedVal = speedValRef.current;
    const scrambleText = scrambleTextRef.current;
    const historyText = historyTextRef.current;
    const stepsEl = stepsRef.current;

    // ===== Constants ======================================================
    const SIZE = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--size'));
    const GAP  = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap'));
    const STEP = SIZE + GAP;

    const MOVE_DEF = {
      U: { axis:[0,1,0], layer: 1, cwSign:-1 },
      D: { axis:[0,1,0], layer:-1, cwSign: 1 },
      L: { axis:[1,0,0], layer:-1, cwSign:-1 },
      R: { axis:[1,0,0], layer: 1, cwSign: 1 },
      F: { axis:[0,0,1], layer: 1, cwSign: 1 },
      B: { axis:[0,0,1], layer:-1, cwSign:-1 },
    };
    const FACES = ['U','D','L','R','F','B'];
    const invertMove = (m)=>{ const b=m[0], s=m[1]; if(s==="'") return b; if(s==='2') return b+'2'; return b+"'"; };

    // ===== Cubies =========================================================
    const cubies = [];
    const FACE_KEYS = ['px','nx','py','ny','pz','nz'];
    const LOCAL_NORMAL = { px:[1,0,0], nx:[-1,0,0], py:[0,1,0], ny:[0,-1,0], pz:[0,0,1], nz:[0,0,-1] };
    const setCubie = (c) => { setMatrixTransform(c.el, c.R, c.x*STEP, c.y*STEP, c.z*STEP); };
    const makeCubie = (x,y,z) => {
      const el=document.createElement('div'); el.className='cubie';
      const faces = {};
      FACE_KEYS.forEach(cls=>{
        const f=document.createElement('div'); f.className='face '+cls;
        const s=document.createElement('div'); s.className='sticker';
        const col=(cls==='px'&&x=== 1)?'R':(cls==='nx'&&x===-1)?'L':(cls==='py'&&y=== 1)?'U':(cls==='ny'&&y===-1)?'D':(cls==='pz'&&z=== 1)?'F':(cls==='nz'&&z===-1)?'B':null;
        if(col){ s.classList.add(col); } else { s.style.opacity='0'; s.style.borderColor='transparent'; }
        f.appendChild(s); el.appendChild(f);
        faces[cls] = { el:f, sticker:s, color: col };
      });
      root.appendChild(el);
      const c = { el, x, y, z, R: I(), faces };
      cubies.push(c); setCubie(c);
    };
    for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++) makeCubie(x,y,z);

    // core
    const core=document.createElement('div'); core.className='core';
    ;(['px','nx','py','ny','pz','nz']).forEach(cls=>{ const f=document.createElement('div'); f.className='cface '+cls; core.appendChild(f); });
    root.appendChild(core);

    // ===== Queue & animation =============================================
    let queue=[]; let isPlaying=false; let scrambleSeq=[]; let history=[]; let animating=false; let auto=false; let lastAuto='';

    const randomScramble=(n=25)=>{ const mods=['',"'",'2']; const seq=[]; let prev=''; for(let i=0;i<n;i++){ let b; do{ b=FACES[Math.floor(Math.random()*FACES.length)] } while(b===prev); prev=b; const m=mods[Math.floor(Math.random()*mods.length)]; seq.push(b+m);} return seq; };
    const randomSingle=()=>{ let b; do{ b=FACES[Math.floor(Math.random()*FACES.length)] } while(b===lastAuto); lastAuto=b; const m=['',"'",'2'][Math.floor(Math.random()*3)]; return b+m; };

    const enqueue=(moves)=>{ queue=queue.concat(moves); tick(); };
    const tick=()=>{ if(!isPlaying||animating) return; if(queue.length===0) return; applyMoveAnimated(queue.shift()); };

    function applyMoveAnimated(tok){
      const base=tok[0], mod=tok[1]; const def=MOVE_DEF[base];
      const qTurns=(mod==='2')?2:1; let sign=def.cwSign; if(mod==="'") sign*=-1; const tTurns=sign*qTurns;
      const axis=def.axis; const layer=def.layer;
      const sel=cubies.filter(c=> Math.abs((axis[0]?c.x:axis[1]?c.y:c.z) - layer) < 0.1);

      animating=true; const dur=Math.max(80, Math.min(1000, parseInt(speed.value))); const t0=performance.now();
      const step=(t)=>{
        const p=Math.min(1,(t-t0)/dur); const eased=1-Math.pow(1-p,3); const theta=(Math.PI/2)*tTurns*eased;
        const Ranim = axis[1]? rotAngle('y',theta) : axis[0]? rotAngle('x',theta) : rotAngle('z',theta);
        for(const c of sel){
          const vx=c.x, vy=c.y, vz=c.z;
          const ax = Ranim[0][0]*vx + Ranim[0][1]*vy + Ranim[0][2]*vz;
          const ay = Ranim[1][0]*vx + Ranim[1][1]*vy + Ranim[1][2]*vz;
          const az = Ranim[2][0]*vx + Ranim[2][1]*vy + Ranim[2][2]*vz;
          setMatrixTransform(c.el, matMul(Ranim,c.R), ax*STEP, ay*STEP, az*STEP);
        }
        if(p<1){ requestAnimationFrame(step); } else {
          const Rturn = axis[1]? rotTurns('y',tTurns) : axis[0]? rotTurns('x',tTurns) : rotTurns('z',tTurns);
          sel.forEach(c=>{ const v0=[c.x,c.y,c.z]; const nx=Rturn[0][0]*v0[0]+Rturn[0][1]*v0[1]+Rturn[0][2]*v0[2]; const ny=Rturn[1][0]*v0[0]+Rturn[1][1]*v0[1]+Rturn[1][2]*v0[2]; const nz=Rturn[2][0]*v0[0]+Rturn[2][1]*v0[1]+Rturn[2][2]*v0[2]; c.x=nx; c.y=ny; c.z=nz; c.R=matMul(Rturn,c.R); setCubie(c); });
          history.push(tok); historyText.textContent=history.join(' '); solveBtn.disabled=false;
          animating=false; tick();
        }
      };
      requestAnimationFrame(step);
    }

    // auto loop
    setInterval(()=>{ if(!auto) return; if(animating||!isPlaying) return; if(queue.length>0) return; enqueue([randomSingle()]); isPlaying=true; }, 220);

    // ===== Facelet reader =================================================
    const nearestAxis = (v) => {
      const ax = [Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2])];
      const i = ax[0] > ax[1] ? (ax[0] > ax[2] ? 0 : 2) : (ax[1] > ax[2] ? 1 : 2);
      const s = (i === 0 ? Math.sign(v[0]) : i === 1 ? Math.sign(v[1]) : Math.sign(v[2]));
      return [i, s >= 0 ? 1 : -1];
    };
    const readFacelets = () => {
      const faces = {U:Array(9).fill('?'), D:Array(9).fill('?'), L:Array(9).fill('?'), R:Array(9).fill('?'), F:Array(9).fill('?'), B:Array(9).fill('?')};
      for (const c of cubies) {
        const Rm = c.R;
        const world = (v)=>[ Rm[0][0]*v[0]+Rm[0][1]*v[1]+Rm[0][2]*v[2], Rm[1][0]*v[0]+Rm[1][1]*v[1]+Rm[1][2]*v[2], Rm[2][0]*v[0]+Rm[2][1]*v[1]+Rm[2][2]*v[2] ];
        for (const key of FACE_KEYS) {
          const info = c.faces[key]; const color = info.color; if(!color) continue;
          const n = world(LOCAL_NORMAL[key]);
          const [axis, sign] = nearestAxis(n);
          const atOuter = axis===0 ? (sign>0 ? c.x=== 1 : c.x===-1)
                         : axis===1 ? (sign>0 ? c.y=== 1 : c.y===-1)
                                    : (sign>0 ? c.z=== 1 : c.z===-1);
          if(!atOuter) continue;

          let face='U';
          if(axis===1 && sign>0) face='U'; else if(axis===1 && sign<0) face='D';
          else if(axis===0 && sign<0) face='L'; else if(axis===0 && sign>0) face='R';
          else if(axis===2 && sign>0) face='F'; else if(axis===2 && sign<0) face='B';

          const rowCol = (f)=>{
            if(f==='U' || f==='D'){ const r = f==='U' ? (1 - c.z) : (c.z + 1); const col = c.x + 1; return [r, col]; }
            if(f==='F' || f==='B'){ const r = f==='F' ? (1 - c.y) : (c.y + 1); const col = f==='F' ? (c.x + 1) : (1 - c.x); return [r, col]; }
            const r = f==='R' ? (1 - c.y) : (c.y + 1);
            const col = f==='R' ? (1 - c.z) : (c.z + 1);
            return [r, col];
          };
          const [r, co] = rowCol(face);
          faces[face][r*3 + co] = color;
        }
      }
      return faces;
    };
    const isSolved = ()=>{
      const f=readFacelets();
      return ['U','D','L','R','F','B'].every(F=> f[F].every(ch=> ch===F));
    };

    // ===== Exact solver (IDDFS) ==========================================
    const solvedSnapshot = ()=> cubies.map(c=>({x:Math.sign(c.x), y:Math.sign(c.y), z:Math.sign(c.z), R:[[1,0,0],[0,1,0],[0,0,1]]}));
    const takeSnapshot = ()=> cubies.map(c=>({x:c.x, y:c.y, z:c.z, R:[[c.R[0][0],c.R[0][1],c.R[0][2]],[c.R[1][0],c.R[1][1],c.R[1][2]],[c.R[2][0],c.R[2][1],c.R[2][2]]]}));
    const stateEqual = (A, B)=> A.every((a,i)=> a.x===B[i].x && a.y===B[i].y && a.z===B[i].z && a.R[0].join()==B[i].R[0].join() && a.R[1].join()==B[i].R[1].join() && a.R[2].join()==B[i].R[2].join());
    const applyTokInPlace = (state, tok)=>{
      const def = MOVE_DEF[tok[0]]; const mod=tok[1]; const qTurns=(mod==='2')?2:1; let sign=def.cwSign; if(mod==="'") sign*=-1; const tTurns=sign*qTurns;
      const axis=def.axis; const layer=def.layer;
      const Rturn = axis[1]? rotTurns('y',tTurns) : axis[0]? rotTurns('x',tTurns) : rotTurns('z',tTurns);
      for(const c of state){ const onLayer = Math.abs((axis[0]?c.x:axis[1]?c.y:c.z) - layer) < .1; if(!onLayer) continue;
        const v=[c.x,c.y,c.z]; const nx=Rturn[0][0]*v[0]+Rturn[0][1]*v[1]+Rturn[0][2]*v[2]; const ny=Rturn[1][0]*v[0]+Rturn[1][1]*v[1]+Rturn[1][2]*v[2]; const nz=Rturn[2][0]*v[0]+Rturn[2][1]*v[1]+Rturn[2][2]*v[2]; c.x=nx; c.y=ny; c.z=nz;
        const R=c.R; c.R = [
          [Rturn[0][0]*R[0][0]+Rturn[0][1]*R[1][0]+Rturn[0][2]*R[2][0], Rturn[0][0]*R[0][1]+Rturn[0][1]*R[1][1]+Rturn[0][2]*R[2][1], Rturn[0][0]*R[0][2]+Rturn[0][1]*R[1][2]+Rturn[0][2]*R[2][2]],
          [Rturn[1][0]*R[0][0]+Rturn[1][1]*R[1][0]+Rturn[1][2]*R[2][0], Rturn[1][0]*R[0][1]+Rturn[1][1]*R[1][1]+Rturn[1][2]*R[2][1], Rturn[1][0]*R[0][2]+Rturn[1][1]*R[1][2]+Rturn[1][2]*R[2][2]],
          [Rturn[2][0]*R[0][0]+Rturn[2][1]*R[1][0]+Rturn[2][2]*R[2][0], Rturn[2][0]*R[0][1]+Rturn[2][1]*R[1][1]+Rturn[2][2]*R[2][1], Rturn[2][0]*R[0][2]+Rturn[2][1]*R[1][2]+Rturn[2][2]*R[2][2]],
        ]; }
    };

    const cloneState = (s)=> JSON.parse(JSON.stringify(s));
    const moveBases = ['U','D','L','R','F','B'];
    const genMoves = (lastBase) => {
      const out=[]; for(const b of moveBases){ if(b===lastBase) continue; out.push(b,b+"'",b+'2'); } return out;
    };
    const dfs = (state, goal, depth, maxDepth, lastBase, path, deadline) => {
      if (Date.now() > deadline) return 'timeout';
      if (depth === maxDepth) return stateEqual(state, goal) ? path.slice() : null;
      for (const m of genMoves(lastBase)) {
        const ns = cloneState(state);
        applyTokInPlace(ns, m);
        path.push(m);
        const res = dfs(ns, goal, depth+1, maxDepth, m[0], path, deadline);
        path.pop();
        if (res === 'timeout') return 'timeout';
        if (res) return res;
      }
      return null;
    };
    const planSolveExact = (maxDepth=12, timeoutMs=1500) => {
      const goal = solvedSnapshot(); const start = takeSnapshot();
      if (stateEqual(start, goal)) return [];
      const deadline = Date.now() + timeoutMs;
      for (let d=0; d<=maxDepth; d++){
        const res = dfs(start, goal, 0, d, '', [], deadline);
        if (res === 'timeout') break;
        if (res) return res;
      }
      return null;
    };

    // ===== Steps helpers ==================================================
    const clearSteps = ()=>{ if(stepsEl) stepsEl.innerHTML=''; };
    const addStep = (title, seq)=>{
      if(!stepsEl) return; const row=document.createElement('div'); row.style.margin='6px 0';
      const h=document.createElement('div'); h.style.fontWeight='600'; h.style.fontSize='13px'; h.textContent=title; row.appendChild(h);
      if(seq){ const p=document.createElement('div'); p.style.fontFamily='ui-monospace,Menlo,Consolas,monospace'; p.style.fontSize='12px'; p.textContent=seq; row.appendChild(p); }
      stepsEl.appendChild(row);
    };
    const waitMoves = ()=> new Promise(res=>{ const check=()=>{ if(queue.length===0 && !animating) res(null); else requestAnimationFrame(check); }; check(); });

    // ===== Solver (hybrid) ===============================================
    const flushPlan = async (plan)=>{ if(plan.length===0) return; enqueue(plan); isPlaying=true; await waitMoves(); };

    const computeAndSolveLBL = async ()=>{
      let totalSteps = 0;
      const step = async (title, seq)=>{
        if (totalSteps > 220) { addStep('Stopping (guard)', 'exceeded step budget'); return; }
        totalSteps++;
        addStep(title, seq||'');
        if (!seq) return;
        const batch = seq.split(' ').filter(Boolean);
        await flushPlan(batch);
      };

      addStep('Phase 1: Make white cross (U)');
      let guard=0;
      const edgeSolved=()=>{ const ff=readFacelets(); return ff.U[1]==='U'&&ff.U[3]==='U'&&ff.U[5]==='U'&&ff.U[7]==='U'; };
      while(!edgeSolved() && guard++<80){
        const ff=readFacelets();
        if(ff.D[1]==='U'){ await step('Lift white edge (F)', 'F2'); continue; }
        if(ff.D[3]==='U'){ await step('Lift white edge (L)', 'L2'); continue; }
        if(ff.D[5]==='U'){ await step('Lift white edge (R)', 'R2'); continue; }
        if(ff.D[7]==='U'){ await step('Lift white edge (B)', 'B2'); continue; }
        if(ff.F[1]==='U'){ await step('Elevate side white (F)', "F U R U'"); continue; }
        if(ff.R[1]==='U'){ await step('Elevate side white (R)', "R U B U'"); continue; }
        if(ff.B[1]==='U'){ await step('Elevate side white (B)', "B U L U'"); continue; }
        if(ff.L[1]==='U'){ await step('Elevate side white (L)', "L U F U'"); continue; }
        await step('Search alignment', 'U');
      }

      addStep('Phase 2: Insert white corners (U)');
      guard=0; const cornerSet=()=>{ const ff=readFacelets(); return ff.U[0]==='U'&&ff.U[2]==='U'&&ff.U[6]==='U'&&ff.U[8]==='U'; };
      while(!cornerSet() && guard++<120){ await step('Beginner corner insert', "R U R' U'"); }

      addStep('Phase 3: Insert middle-layer edges');
      guard=0; const midDone=()=>{ const f=readFacelets(); return f.F[3]==='F'&&f.F[5]==='F'&&f.R[3]==='R'&&f.R[5]==='R'&&f.B[3]==='B'&&f.B[5]==='B'&&f.L[3]==='L'&&f.L[5]==='L'; };
      while(!midDone() && guard++<200){
        await step('Right insertion try', "U R U' R' U' F' U F");
        if(midDone()) break;
        await step('Left insertion try', "U' L' U L U F U' F'");
        if(midDone()) break;
        await step('Reorient top', 'U');
      }

      addStep('Phase 4: OLL (two-look)');
      const uEdges=(f)=>[f.U[1],f.U[3],f.U[5],f.U[7]].filter(x=>x==='U').length; const uCorners=(f)=>[0,2,6,8].filter(i=>f.U[i]==='U').length;
      let tries=0;
      while(tries++<12){
        const ff=readFacelets(); const e=uEdges(ff), c=uCorners(ff);
        if(e===4 && c===4) break;
        if(e===2){ await step('OLL: line/L', "F R U R' U' F'"); }
        else if(e===0){ await step('OLL: dot→line', "F R U R' U' F'"); }
        if(uCorners(readFacelets())<4){ await step('OLL: sune', "R U R' U R U2 R'"); }
      }

      addStep('Phase 5: PLL (two-look)');
      await step('PLL: corner cycle (A-perm starter)', "R' F R' B2 R F' R' B2 R2");
      await step('PLL: edge cycle (U-perm)', "R U' R U R U R U' R' U' R2");

      if(!isSolved()) addStep('Solver finished (beta)', '(state not fully solved). You can press Solve again or Undo.)');
      else addStep('Done ✅', 'Cube solved.');
    };

    const computeAndSolve = async ()=>{
      if (auto) { auto=false; autoBtn.textContent='Auto: Off'; }
      clearSteps();
      addStep('Path: exact search (IDDFS)', 'planning depth ≤ 12 (≈1.5s cap)');
      const plan = planSolveExact(12, 1500);
      if (plan && plan.length >= 0) {
        addStep('Planned solution', `${plan.length} move${plan.length===1?'':'s'}`);
        if (plan.length) { enqueue(plan); isPlaying=true; await waitMoves(); }
        return;
      }
      addStep('Fallback: Beginner LBL solver', 'running phases with guard');
      await computeAndSolveLBL();
    };

    // ===== Controls / keys / orbit / zoom ================================
    const doScramble=(n=25)=>{ scrambleSeq=randomScramble(n); scrambleText.textContent=scrambleSeq.join(' '); solveBtn.disabled=false; enqueue(scrambleSeq.slice()); isPlaying=true; tick(); };
    const doUndo=()=>{ const baseSeq = (scrambleSeq.length>0 ? scrambleSeq : history); if (baseSeq.length===0) return; const sol = baseSeq.slice().reverse().map(invertMove); enqueue(sol); isPlaying=true; tick(); };
    const doReset=()=>{ queue=[]; scrambleSeq=[]; history=[]; scrambleText.textContent=''; historyText.textContent=''; isPlaying=false; animating=false; cubies.forEach(c=>{ c.x=Math.sign(c.x); c.y=Math.sign(c.y); c.z=Math.sign(c.z); c.R=I(); setCubie(c); }); solveBtn.disabled=true; };

    scrambleBtn.onclick=()=>doScramble(25);
    solveBtn.onclick=()=>computeAndSolve();
    undoBtn.onclick=()=>doUndo();
    resetBtn.onclick=()=>doReset();
    playBtn.onclick=()=>{ isPlaying=!isPlaying; playBtn.textContent=isPlaying?'Pause':'Play'; tick(); };
    autoBtn.onclick=()=>{ auto=!auto; autoBtn.textContent=auto?'Auto: On':'Auto: Off'; if(auto){ isPlaying=true; } };

    speed.addEventListener('input', ()=>{ speedVal.textContent=speed.value+'ms'; });
    document.querySelectorAll('[data-scramble]').forEach(b=> b.addEventListener('click', ()=> doScramble(parseInt(b.dataset.scramble))));

    const onKey=(e)=>{ const k=e.key.toUpperCase(); if(FACES.includes(k)){ const tok=e.shiftKey?(k+"'"):k; enqueue([tok]); isPlaying=true; tick(); } else if(k==='C'){ doScramble(25);} else if(k==='S'){ computeAndSolve(); } else if(k==='Z'){ doUndo(); } else if(e.code==='Space'){ e.preventDefault(); isPlaying=!isPlaying; playBtn.textContent=isPlaying?'Pause':'Play'; tick(); } };
    window.addEventListener('keydown', onKey);

    // orbit + snaps
    let dragging=false, startX=0, startY=0, ry=30, rx=-20; const applyView=()=>{ document.documentElement.style.setProperty('--rx', rx+'deg'); document.documentElement.style.setProperty('--ry', ry+'deg'); }; applyView();
    const getPoint=(e)=> e.touches? e.touches[0] : e;
    const onDown=(e)=>{ dragging=true; viewport.style.cursor='grabbing'; const p=getPoint(e); startX=p.clientX; startY=p.clientY; };
    const onMove=(e)=>{ if(!dragging) return; const p=getPoint(e); const dx=p.clientX-startX; const dy=p.clientY-startY; startX=p.clientX; startY=p.clientY; ry+=dx*0.4; rx+=dy*0.4; rx=Math.max(-85, Math.min(85, rx)); applyView(); };
    const onUp=()=>{ dragging=false; viewport.style.cursor='grab'; };
    viewport.addEventListener('mousedown', onDown); window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp);
    viewport.addEventListener('touchstart', onDown, {passive:true}); window.addEventListener('touchmove', onMove, {passive:true}); window.addEventListener('touchend', onUp);

    yawLBtn.onclick=()=>{ ry -= 90; applyView(); };
    yawRBtn.onclick=()=>{ ry += 90; applyView(); };
    pitchUBtn.onclick=()=>{ rx -= 90; rx=Math.max(-85, rx); applyView(); };
    pitchDBtn.onclick=()=>{ rx += 90; rx=Math.min(85, rx); applyView(); };

    viewport.addEventListener('wheel', (e)=>{ e.preventDefault(); const cs=getComputedStyle(document.documentElement).getPropertyValue('--zoom'); let z=parseFloat(cs||'1')||1; z+=(e.deltaY<0?0.08:-0.08); z=Math.max(0.6, Math.min(1.7, z)); document.documentElement.style.setProperty('--zoom', String(z)); }, {passive:false});

    return ()=>{ window.removeEventListener('keydown', onKey); css.remove(); };
  }, []);

  return (
    <div style={{fontFamily:'system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif', color:'#1f2937'}}>
      <header style={{padding:'16px 20px', display:'flex', alignItems:'end', justifyContent:'space-between', gap:12, flexWrap:'wrap'}}>
        <div>
          <h1 style={{margin:0, fontSize:20}}>Twisty Cube</h1>
          <div style={{opacity:.7, fontSize:13}}>Keyboard: U D L R F B (Shift = prime), Space = play/pause, C = scramble, S = Solve, Z = Undo</div>
        </div>
        <div className="control-row">
          <button ref={scrambleBtnRef}>Scramble</button>
          <button ref={solveBtnRef} className="green">Solve</button>
          <button ref={undoBtnRef} className="secondary">Undo</button>
          <button ref={playBtnRef} className="secondary">Play</button>
          <button ref={resetBtnRef} className="danger">Reset</button>
          <div className="speed">
            <label htmlFor="speed">Speed</label>
            <input ref={speedRef} id="speed" type="range" min={80} max={900} defaultValue={260} />
            <span ref={speedValRef} style={{fontFamily:'ui-monospace,Menlo,Consolas,monospace', fontSize:12}}>260ms</span>
          </div>
        </div>
        <div className="control-row">
          <button ref={autoBtnRef} className="mini secondary">Auto: Off</button>
          <span style={{opacity:.6}}>Camera</span>
          <button ref={yawLBtnRef} className="mini">Yaw −90°</button>
          <button ref={yawRBtnRef} className="mini">Yaw +90°</button>
          <button ref={pitchUBtnRef} className="mini">Pitch −90°</button>
          <button ref={pitchDBtnRef} className="mini">Pitch +90°</button>
        </div>
      </header>

      <div style={{padding:'0 20px 8px', fontSize:12, opacity:.7}}>Tip: drag to rotate, scroll to zoom.</div>

      <div className="wrap">
        <div className="scene-wrap">
          <div className="scene">
            <div ref={viewportRef} className="viewport">
              <div ref={rootRef} className="root" />
            </div>
          </div>
        </div>

        <div style={{background:'#fff', borderRadius:16, boxShadow:'0 8px 24px rgba(15,23,42,.12)', padding:14}}>
          <h3 style={{margin:'6px 0'}}>Scramble</h3>
          <div style={{display:'flex', gap:6, marginBottom:8}}>
            <button data-scramble="15">15</button>
            <button data-scramble="25">25</button>
            <button data-scramble="40">40</button>
          </div>
          <div ref={scrambleTextRef} style={{minHeight:48, background:'#f8fafc', padding:8, borderRadius:8, overflow:'auto', fontFamily:'ui-monospace, Menlo, Consolas, monospace', fontSize:12}} />
          <h3 style={{margin:'12px 0 6px'}}>History</h3>
          <div ref={historyTextRef} style={{minHeight:72, background:'#f8fafc', padding:8, borderRadius:8, overflow:'auto', fontFamily:'ui-monospace, Menlo, Consolas, monospace', fontSize:12}} />

          <h3 style={{margin:'16px 0 6px'}}>Solve Steps</h3>
          <div ref={stepsRef} style={{minHeight:120, background:'#f8fafc', padding:8, borderRadius:8, overflow:'auto'}} />

          <h3 style={{margin:'16px 0 6px'}}>Key Guide</h3>
          <div style={{fontSize:13, lineHeight:1.5}}>
            <div><b>Moves:</b> <code>U D L R F B</code> (hold <b>Shift</b> for prime <code>'</code>; add <code>2</code> for double turn)</div>
            <div><b>Playback:</b> <code>Space</code> play/pause</div>
            <div><b>Scramble:</b> <code>C</code> (25 random moves)</div>
            <div><b>Solve:</b> <code>S</code> (plan + execute), <b>Undo:</b> <code>Z</code> (invert history)</div>
            <div><b>Camera:</b> Drag to orbit, wheel to zoom, or use the snap buttons above</div>
          </div>
        </div>
      </div>
    </div>
  );
}
