import{a as Zt,b as T,d as $t,e as Xt}from"./chunk-TXKF4YVB.js";import{a as zt,b as Q,c as w,d as pe,e as v,f as me,g as Tt,h as b,i as E,j as P,k as xe,l as Qt,m as Ht,o as Yt,p as H,q as Gt,r as _t,t as St}from"./chunk-SHZU33KZ.js";import{a as Jt}from"./chunk-NS7WM7BV.js";import"./chunk-ZRDN4WKC.js";import"./chunk-6C3IN4OW.js";import{e as C,f as Ut,h as qt,i as Wt,j as He,m as Ye}from"./chunk-QDMXJ4KB.js";import"./chunk-REJGHR4C.js";import{a as O,b as Ft,c as Vt,e as qe,f as We,g as yt,h as Mt,i as Qe,j as W,k as ce,m as I,n as ue,o as Bt,p as xt,q as Me,r as de,s as he,t as S}from"./chunk-U56JBMCS.js";import{a as s,b as o,c as h,d as f,e as k}from"./chunk-DC7S76ZX.js";function J(t){switch(Math.abs(t)){case 0:return 0;case 1:return 1e3;case 2:return 1500;default:return 2e3}}var Or=class extends de{constructor(e=J){super();s(this,"durationForAmount",J);this.durationForAmount=e}traverseAlg(e){let r=0;for(let i of e.childAlgNodes())r+=this.traverseAlgNode(i);return r}traverseGrouping(e){return e.amount*this.traverseAlg(e.alg)}traverseMove(e){return this.durationForAmount(e.amount)}traverseCommutator(e){return 2*(this.traverseAlg(e.A)+this.traverseAlg(e.B))}traverseConjugate(e){return 2*this.traverseAlg(e.A)+this.traverseAlg(e.B)}traversePause(e){return this.durationForAmount(1)}traverseNewline(e){return this.durationForAmount(1)}traverseLineComment(e){return this.durationForAmount(0)}},pi=class{constructor(t,e){s(this,"moves");s(this,"durationFn",new Or(J));s(this,"kpuzzle");this.kpuzzle=t,this.moves=new S(e.experimentalExpand())}getAnimLeaf(t){return Array.from(this.moves.childAlgNodes())[t]}indexToMoveStartTimestamp(t){let e=new S(Array.from(this.moves.childAlgNodes()).slice(0,t));return this.durationFn.traverseAlg(e)}timestampToIndex(t){let e=0,r;for(r=0;r<this.numAnimatedLeaves();r++)if(e+=this.durationFn.traverseMove(this.getAnimLeaf(r)),e>=t)return r;return r}patternAtIndex(t){return this.kpuzzle.defaultPattern().applyTransformation(this.transformationAtIndex(t))}transformationAtIndex(t){let e=this.kpuzzle.identityTransformation();for(let r of Array.from(this.moves.childAlgNodes()).slice(0,t))e=e.applyMove(r);return e}algDuration(){return this.durationFn.traverseAlg(this.moves)}numAnimatedLeaves(){return Zt(this.moves)}moveDuration(t){return this.durationFn.traverseMove(this.getAnimLeaf(t))}},te=class{constructor(t,e,r,i,n=[]){s(this,"moveCount");s(this,"duration");s(this,"forward");s(this,"backward");s(this,"children",[]);this.moveCount=t,this.duration=e,this.forward=r,this.backward=i,this.children=n}},mi=class extends de{constructor(e){super();s(this,"identity");s(this,"dummyLeaf");s(this,"durationFn",new Or(J));s(this,"cache",{});s(this,"kpuzzle");this.kpuzzle=e,this.identity=e.identityTransformation(),this.dummyLeaf=new te(0,0,this.identity,this.identity,[])}traverseAlg(e){let r=0,i=0,n=this.identity,a=[];for(let l of e.childAlgNodes()){let c=this.traverseAlgNode(l);r+=c.moveCount,i+=c.duration,n===this.identity?n=c.forward:n=n.applyTransformation(c.forward),a.push(c)}return new te(r,i,n,n.invert(),a)}traverseGrouping(e){let r=this.traverseAlg(e.alg);return this.mult(r,e.amount,[r])}traverseMove(e){let r=e.toString(),i=this.cache[r];if(i)return i;let n=this.kpuzzle.moveToTransformation(e);return i=new te(1,this.durationFn.traverseAlgNode(e),n,n.invert()),this.cache[r]=i,i}traverseCommutator(e){let r=this.traverseAlg(e.A),i=this.traverseAlg(e.B),n=r.forward.applyTransformation(i.forward),a=r.backward.applyTransformation(i.backward),l=n.applyTransformation(a),c=new te(2*(r.moveCount+i.moveCount),2*(r.duration+i.duration),l,l.invert(),[r,i]);return this.mult(c,1,[c,r,i])}traverseConjugate(e){let r=this.traverseAlg(e.A),i=this.traverseAlg(e.B),a=r.forward.applyTransformation(i.forward).applyTransformation(r.backward),l=new te(2*r.moveCount+i.moveCount,2*r.duration+i.duration,a,a.invert(),[r,i]);return this.mult(l,1,[l,r,i])}traversePause(e){return e.experimentalNISSGrouping?this.dummyLeaf:new te(1,this.durationFn.traverseAlgNode(e),this.identity,this.identity)}traverseNewline(e){return this.dummyLeaf}traverseLineComment(e){return this.dummyLeaf}mult(e,r,i){let n=Math.abs(r),a=e.forward.selfMultiply(r);return new te(e.moveCount*n,e.duration*n,a,a.invert(),i)}},x=class{constructor(t,e){s(this,"apd");s(this,"back");this.apd=t,this.back=e}},gi=class extends Me{constructor(e,r,i){super();s(this,"move");s(this,"moveDuration");s(this,"back");s(this,"st");s(this,"root");s(this,"i");s(this,"dur");s(this,"goalIndex");s(this,"goalDuration");s(this,"kpuzzle");s(this,"algOrAlgNode");s(this,"apd");this.kpuzzle=e,this.algOrAlgNode=r,this.apd=i,this.i=-1,this.dur=-1,this.goalIndex=-1,this.goalDuration=-1,this.move=void 0,this.back=!1,this.moveDuration=0,this.st=this.kpuzzle.identityTransformation(),this.root=new x(this.apd,!1)}moveByIndex(e){return this.i>=0&&this.i===e?this.move!==void 0:this.dosearch(e,1/0)}moveByDuration(e){return this.dur>=0&&this.dur<e&&this.dur+this.moveDuration>=e?this.move!==void 0:this.dosearch(1/0,e)}dosearch(e,r){return this.goalIndex=e,this.goalDuration=r,this.i=0,this.dur=0,this.move=void 0,this.moveDuration=0,this.back=!1,this.st=this.kpuzzle.identityTransformation(),this.algOrAlgNode.is(S)?this.traverseAlg(this.algOrAlgNode,this.root):this.traverseAlgNode(this.algOrAlgNode,this.root)}traverseAlg(e,r){if(!this.firstcheck(r))return!1;let i=r.back?e.experimentalNumChildAlgNodes()-1:0;for(let n of Vt(e.childAlgNodes(),r.back?O.Backwards:O.Forwards)){if(this.traverseAlgNode(n,new x(r.apd.children[i],r.back)))return!0;i+=r.back?-1:1}return!1}traverseGrouping(e,r){if(!this.firstcheck(r))return!1;let i=this.domult(r,e.amount);return this.traverseAlg(e.alg,new x(r.apd.children[0],i))}traverseMove(e,r){return this.firstcheck(r)?(this.move=e,this.moveDuration=r.apd.duration,this.back=r.back,!0):!1}traverseCommutator(e,r){if(!this.firstcheck(r))return!1;let i=this.domult(r,1);return i?this.traverseAlg(e.B,new x(r.apd.children[2],!i))||this.traverseAlg(e.A,new x(r.apd.children[1],!i))||this.traverseAlg(e.B,new x(r.apd.children[2],i))||this.traverseAlg(e.A,new x(r.apd.children[1],i)):this.traverseAlg(e.A,new x(r.apd.children[1],i))||this.traverseAlg(e.B,new x(r.apd.children[2],i))||this.traverseAlg(e.A,new x(r.apd.children[1],!i))||this.traverseAlg(e.B,new x(r.apd.children[2],!i))}traverseConjugate(e,r){if(!this.firstcheck(r))return!1;let i=this.domult(r,1);return i?this.traverseAlg(e.A,new x(r.apd.children[1],!i))||this.traverseAlg(e.B,new x(r.apd.children[2],i))||this.traverseAlg(e.A,new x(r.apd.children[1],i)):this.traverseAlg(e.A,new x(r.apd.children[1],i))||this.traverseAlg(e.B,new x(r.apd.children[2],i))||this.traverseAlg(e.A,new x(r.apd.children[1],!i))}traversePause(e,r){return this.firstcheck(r)?(this.move=e,this.moveDuration=r.apd.duration,this.back=r.back,!0):!1}traverseNewline(e,r){return!1}traverseLineComment(e,r){return!1}firstcheck(e){return e.apd.moveCount+this.i<=this.goalIndex&&e.apd.duration+this.dur<this.goalDuration?this.keepgoing(e):!0}domult(e,r){let i=e.back;if(r===0)return i;r<0&&(i=!i,r=-r);let n=e.apd.children[0],a=Math.min(Math.floor((this.goalIndex-this.i)/n.moveCount),Math.ceil((this.goalDuration-this.dur)/n.duration-1));return a>0&&this.keepgoing(new x(n,i),a),i}keepgoing(e,r=1){return this.i+=r*e.apd.moveCount,this.dur+=r*e.apd.duration,r!==1?e.back?this.st=this.st.applyTransformation(e.apd.backward.selfMultiply(r)):this.st=this.st.applyTransformation(e.apd.forward.selfMultiply(r)):e.back?this.st=this.st.applyTransformation(e.apd.backward):this.st=this.st.applyTransformation(e.apd.forward),!1}},fi=16;function wi(t,e){let r=new We,i=new We;for(let n of t.childAlgNodes())i.push(n),i.experimentalNumAlgNodes()>=e&&(r.push(new ue(i.toAlg())),i.reset());return r.push(new ue(i.toAlg())),r.toAlg()}var vi=class extends de{traverseAlg(t){let e=t.experimentalNumChildAlgNodes();return e<fi?t:wi(t,Math.ceil(Math.sqrt(e)))}traverseGrouping(t){return new ue(this.traverseAlg(t.alg),t.amount)}traverseMove(t){return t}traverseCommutator(t){return new qe(this.traverseAlg(t.A),this.traverseAlg(t.B))}traverseConjugate(t){return new qe(this.traverseAlg(t.A),this.traverseAlg(t.B))}traversePause(t){return t}traverseNewline(t){return t}traverseLineComment(t){return t}},yi=he(vi),Kt=class{constructor(t,e){s(this,"decoration");s(this,"walker");s(this,"kpuzzle");this.kpuzzle=t;let r=new mi(this.kpuzzle),i=yi(e);this.decoration=r.traverseAlg(i),this.walker=new gi(this.kpuzzle,i,this.decoration)}getAnimLeaf(t){if(this.walker.moveByIndex(t)){if(!this.walker.move)throw new Error("`this.walker.mv` missing");let e=this.walker.move;return this.walker.back?e.invert():e}return null}indexToMoveStartTimestamp(t){if(this.walker.moveByIndex(t)||this.walker.i===t)return this.walker.dur;throw new Error(`Out of algorithm: index ${t}`)}indexToMovesInProgress(t){if(this.walker.moveByIndex(t)||this.walker.i===t)return this.walker.dur;throw new Error(`Out of algorithm: index ${t}`)}patternAtIndex(t,e){return this.walker.moveByIndex(t),(e??this.kpuzzle.defaultPattern()).applyTransformation(this.walker.st)}transformationAtIndex(t){return this.walker.moveByIndex(t),this.walker.st}numAnimatedLeaves(){return this.decoration.moveCount}timestampToIndex(t){return this.walker.moveByDuration(t),this.walker.i}algDuration(){return this.decoration.duration}moveDuration(t){return this.walker.moveByIndex(t),this.walker.moveDuration}};var Mi=class extends w{getDefaultValue(){return"auto"}},Ge="http://www.w3.org/2000/svg",er="data-copy-id",tr=0;function xi(){return tr+=1,`svg${tr.toString()}`}var zi={dim:{white:"#dddddd",orange:"#884400",limegreen:"#008800",red:"#660000","rgb(34, 102, 255)":"#000088",yellow:"#888800","rgb(102, 0, 153)":"rgb(50, 0, 76)",purple:"#3f003f"},oriented:"#44ddcc",ignored:"#555555",invisible:"#00000000"},Ti=class{constructor(t,e,r,i=!1){s(this,"wrapperElement");s(this,"svgElement");s(this,"gradientDefs");s(this,"originalColors",{});s(this,"gradients",{});s(this,"svgID");s(this,"kpuzzle");s(this,"showUnknownOrientations",!1);if(this.kpuzzle=t,this.showUnknownOrientations=i,!e)throw new Error(`No SVG definition for puzzle type: ${t.name()}`);this.svgID=xi(),this.wrapperElement=document.createElement("div"),this.wrapperElement.classList.add("svg-wrapper"),this.wrapperElement.innerHTML=e;let n=this.wrapperElement.querySelector("svg");if(!n)throw new Error("Could not get SVG element");if(this.svgElement=n,Ge!==n.namespaceURI)throw new Error("Unexpected XML namespace");n.style.maxWidth="100%",n.style.maxHeight="100%",this.gradientDefs=document.createElementNS(Ge,"defs"),n.insertBefore(this.gradientDefs,n.firstChild);for(let a of t.definition.orbits)for(let l=0;l<a.numPieces;l++)for(let c=0;c<a.numOrientations;c++){let d=this.elementID(a.orbitName,l,c),u=this.elementByID(d),g=u?.style.fill;r?(()=>{let p=r.orbits;if(!p)return;let z=p[a.orbitName];if(!z)return;let M=z.pieces[l];if(!M)return;let D=M.facelets[c];if(!D)return;let Be=typeof D=="string"?D:D?.mask,R=zi[Be];typeof R=="string"?g=R:R&&(g=R[g])})():g=u?.style.fill,this.originalColors[d]=g,this.gradients[d]=this.newGradient(d,g),this.gradientDefs.appendChild(this.gradients[d]),u?.setAttribute("style",`fill: url(#grad-${this.svgID}-${d})`)}for(let a of Array.from(n.querySelectorAll(`[${er}]`))){let l=a.getAttribute(er);a.setAttribute("style",`fill: url(#grad-${this.svgID}-${l})`)}this.showUnknownOrientations&&this.drawPattern(this.kpuzzle.defaultPattern())}drawPattern(t,e,r){this.draw(t,e,r)}draw(t,e,r){let i=e?.experimentalToTransformation();if(!t)throw new Error("Distinguishable pieces are not handled for SVG yet!");for(let n of t.kpuzzle.definition.orbits){let a=t.patternData[n.orbitName],l=i?i.transformationData[n.orbitName]:null;for(let c=0;c<n.numPieces;c++)for(let d=0;d<n.numOrientations;d++){let u=this.elementID(n.orbitName,c,d),g=this.elementID(n.orbitName,a.pieces[c],(n.numOrientations-a.orientation[c]+d)%n.numOrientations),p=!1;if(l){let z=this.elementID(n.orbitName,l.permutation[c],(n.numOrientations-l.orientationDelta[c]+d)%n.numOrientations);g===z&&(p=!0),r=r||0;let M=100*(1-r*r*(2-r*r));this.gradients[u].children[0].setAttribute("stop-color",this.originalColors[g]),this.gradients[u].children[0].setAttribute("offset",`${Math.max(M-5,0)}%`),this.gradients[u].children[1].setAttribute("offset",`${Math.max(M-5,0)}%`),this.gradients[u].children[2].setAttribute("offset",`${M}%`),this.gradients[u].children[3].setAttribute("offset",`${M}%`),this.gradients[u].children[3].setAttribute("stop-color",this.originalColors[z])}else p=!0;p&&(this.showUnknownOrientations&&a.orientationMod?.[c]===1?(this.gradients[u].children[0].setAttribute("stop-color","#000"),this.gradients[u].children[0].setAttribute("offset","5%"),this.gradients[u].children[1].setAttribute("offset","5%"),this.gradients[u].children[2].setAttribute("offset","20%"),this.gradients[u].children[3].setAttribute("offset","20%"),this.gradients[u].children[3].setAttribute("stop-color",this.originalColors[g])):(this.gradients[u].children[0].setAttribute("stop-color",this.originalColors[g]),this.gradients[u].children[0].setAttribute("offset","100%"),this.gradients[u].children[1].setAttribute("offset","100%"),this.gradients[u].children[2].setAttribute("offset","100%"),this.gradients[u].children[3].setAttribute("offset","100%")))}}}newGradient(t,e){let r=document.createElementNS(Ge,"radialGradient");r.setAttribute("id",`grad-${this.svgID}-${t}`),r.setAttribute("r","70.7107%");let i=[{offset:0,color:e},{offset:0,color:"black"},{offset:0,color:"black"},{offset:0,color:e}];for(let n of i){let a=document.createElementNS(Ge,"stop");a.setAttribute("offset",`${n.offset}%`),a.setAttribute("stop-color",n.color),a.setAttribute("stop-opacity","1"),r.appendChild(a)}return r}elementID(t,e,r){return`${t}-l${e}-o${r}`}elementByID(t){return this.wrapperElement.querySelector(`#${t}`)}},Y,Mr,Fe=(Mr=class{constructor(t,e,r){h(this,Y,null);s(this,"elem");s(this,"prefix");s(this,"validSuffixes");this.elem=t,this.prefix=e,this.validSuffixes=r}clearValue(){o(this,Y)&&this.elem.contentWrapper.classList.remove(o(this,Y)),f(this,Y,null)}setValue(t){if(!this.validSuffixes.includes(t))throw new Error(`Invalid suffix: ${t}`);let e=`${this.prefix}${t}`,r=o(this,Y)!==e;return r&&(this.clearValue(),this.elem.contentWrapper.classList.add(e),f(this,Y,e)),r}},Y=new WeakMap,Mr);function Lt(t,e){if(t===e)return!0;if(t.length!==e.length)return!1;for(let r=0;r<t.length;r++)if(t[r]!==e[r])return!1;return!0}function rr(t,e,r){if(t===e)return!0;if(t.length!==e.length)return!1;for(let i=0;i<t.length;i++)if(!r(t[i],e[i]))return!1;return!0}function Dt(t,e,r){return Bt(t,r-e,e)}var A={Forwards:1,Paused:0,Backwards:-1};var K={Move:"move",EntireTimeline:"entire-timeline"},Si=class{constructor(t){s(this,"catchingUp",!1);s(this,"pendingFrame",!1);s(this,"tempoScale",1);s(this,"model");s(this,"scheduler",new xe(this.animFrame.bind(this)));s(this,"catchUpMs",500);s(this,"lastTimestamp",0);this.model=t,t.tempoScale.addFreshListener(e=>{this.tempoScale=e})}start(){this.catchingUp||(this.lastTimestamp=performance.now()),this.catchingUp=!0,this.pendingFrame=!0,this.scheduler.requestAnimFrame()}stop(){this.catchingUp=!1,this.scheduler.cancelAnimFrame()}animFrame(t){this.scheduler.requestAnimFrame();let e=this.tempoScale*(t-this.lastTimestamp)/this.catchUpMs;this.lastTimestamp=t,this.model.catchUpMove.set((async()=>{let r=await this.model.catchUpMove.get();if(r.move===null)return r;let i=r.amount+e;return i>=1?(this.pendingFrame=!0,this.stop(),this.model.timestampRequest.set("end"),{move:null,amount:0}):(this.pendingFrame=!1,{move:r.move,amount:i})})())}},Te,Ct,it,xr,ki=(xr=class{constructor(t,e){h(this,Te);s(this,"playing",!1);s(this,"direction",A.Forwards);s(this,"catchUpHelper");s(this,"model");s(this,"lastDatestamp",0);s(this,"lastTimestampPromise");s(this,"scheduler",new xe(this.animFrame.bind(this)));s(this,"delegate");h(this,it,new zt);this.delegate=e,this.model=t,this.lastTimestampPromise=k(this,Te,Ct).call(this),this.model.playingInfo.addFreshListener(this.onPlayingProp.bind(this)),this.catchUpHelper=new Si(this.model),this.model.catchUpMove.addFreshListener(this.onCatchUpMoveProp.bind(this))}async onPlayingProp(t){t.playing!==this.playing&&(t.playing?this.play(t):this.pause())}async onCatchUpMoveProp(t){let e=t.move!==null;e!==this.catchUpHelper.catchingUp&&(e?this.catchUpHelper.start():this.catchUpHelper.stop()),this.scheduler.requestAnimFrame()}jumpToStart(t){this.model.timestampRequest.set("start"),this.pause(),t?.flash&&this.delegate.flash()}jumpToEnd(t){this.model.timestampRequest.set("end"),this.pause(),t?.flash&&this.delegate.flash()}playPause(){this.playing?this.pause():this.play()}play(t){(async()=>{let e=t?.direction??A.Forwards,r=await this.model.coarseTimelineInfo.get();(t?.autoSkipToOtherEndIfStartingAtBoundary??!0)&&(e===A.Forwards&&r.atEnd&&(this.model.timestampRequest.set("start"),this.delegate.flash()),e===A.Backwards&&r.atStart&&(this.model.timestampRequest.set("end"),this.delegate.flash())),this.model.playingInfo.set({playing:!0,direction:e,untilBoundary:t?.untilBoundary??K.EntireTimeline,loop:t?.loop??!1}),this.playing=!0,this.lastDatestamp=performance.now(),this.lastTimestampPromise=k(this,Te,Ct).call(this),this.scheduler.requestAnimFrame()})()}pause(){this.playing=!1,this.scheduler.cancelAnimFrame(),this.model.playingInfo.set({playing:!1,untilBoundary:K.EntireTimeline})}async animFrame(t){this.playing&&this.scheduler.requestAnimFrame();let e=this.lastDatestamp,r=await o(this,it).queue(Promise.all([this.model.playingInfo.get(),this.lastTimestampPromise,this.model.timeRange.get(),this.model.tempoScale.get(),this.model.currentMoveInfo.get()])),[i,n,a,l,c]=r;if(!i.playing){this.playing=!1;return}let d=c.earliestEnd;(c.currentMoves.length===0||i.untilBoundary===K.EntireTimeline)&&(d=a.end);let u=c.latestStart;(c.currentMoves.length===0||i.untilBoundary===K.EntireTimeline)&&(u=a.start);let g=(t-e)*this.direction*l;g=Math.max(g,1),g*=i.direction;let p=n+g,z=null;p>=d?i.loop?p=Dt(p,a.start,a.end):(p===a.end?z="end":p=d,this.playing=!1,this.model.playingInfo.set({playing:!1})):p<=u&&(i.loop?p=Dt(p,a.start,a.end):(p===a.start?z="start":p=u,this.playing=!1,this.model.playingInfo.set({playing:!1}))),this.lastDatestamp=t,this.lastTimestampPromise=Promise.resolve(p),this.model.timestampRequest.set(z??p)}},Te=new WeakSet,Ct=async function(){return(await this.model.detailedTimelineInfo.get()).timestamp},it=new WeakMap,xr),bi=class{constructor(t,e){s(this,"animationController");s(this,"model");this.model=t,this.animationController=new ki(t,e)}jumpToStart(t){this.animationController.jumpToStart(t)}jumpToEnd(t){this.animationController.jumpToEnd(t)}togglePlay(t){typeof t>"u"&&this.animationController.playPause(),t?this.animationController.play():this.animationController.pause()}async visitTwizzleLink(){let t=document.createElement("a");t.href=await this.model.twizzleLink(),t.target="_blank",t.click()}},Ai={"bottom-row":!0,none:!0},Ii=class extends w{getDefaultValue(){return"auto"}},jt=new E;jt.replaceSync(`
:host {
  width: 384px;
  height: 256px;
  display: grid;
}

.wrapper {
  width: 100%;
  height: 100%;
  display: grid;
  overflow: hidden;
}

.wrapper > * {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.wrapper.back-view-side-by-side {
  grid-template-columns: 1fr 1fr;
}

.wrapper.back-view-top-right {
  grid-template-columns: 3fr 1fr;
  grid-template-rows: 1fr 3fr;
}

.wrapper.back-view-top-right > :nth-child(1) {
  grid-row: 1 / 3;
  grid-column: 1 / 3;
}

.wrapper.back-view-top-right > :nth-child(2) {
  grid-row: 1 / 2;
  grid-column: 2 / 3;
}
`);var jr=new E;jr.replaceSync(`
:host {
  width: 384px;
  height: 256px;
  display: grid;
}

.wrapper {
  width: 100%;
  height: 100%;
  display: grid;
  overflow: hidden;
}

.svg-wrapper,
twisty-2d-svg,
svg {
  width: 100%;
  height: 100%;
  display: grid;
  min-height: 0;
}

svg {
  animation: fade-in 0.25s ease-in;
}

@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

.hint-facelets-none .hint-facelet {
  display: none;
}
`);var we,re,zr,Fr=(zr=class extends P{constructor(e,r,i,n,a){super();s(this,"svgWrapper");s(this,"scheduler",new xe(this.render.bind(this)));h(this,we,null);s(this,"model");s(this,"kpuzzle");s(this,"svgSource");s(this,"options");s(this,"puzzleLoader");h(this,re,new me);s(this,"hintFaceletsClassListManager",new Fe(this,"hint-facelets-",Object.keys(Qt)));this.model=e,this.kpuzzle=r,this.svgSource=i,this.options=n,this.addCSS(jr),this.resetSVG(),o(this,re).addListener(this.model.puzzleID,l=>{a?.id!==l&&this.disconnect()}),o(this,re).addListener(this.model.twistySceneModel.hintFacelet,l=>{this.setHintFacelet(l)}),o(this,re).addListener(this.model.legacyPosition,this.onPositionChange.bind(this)),this.options?.experimentalStickeringMask&&this.experimentalSetStickeringMask(this.options.experimentalStickeringMask)}disconnect(){o(this,re).disconnect()}onPositionChange(e){try{if(e.movesInProgress.length>0){let r=e.movesInProgress[0].move,i=r;e.movesInProgress[0].direction===A.Backwards&&(i=r.invert());let n=e.pattern.applyMove(i);this.svgWrapper?.draw(e.pattern,n,e.movesInProgress[0].fraction)}else this.svgWrapper?.draw(e.pattern),f(this,we,e)}catch(r){console.warn("Bad position (this doesn't necessarily mean something is wrong). Pre-emptively disconnecting:",this.puzzleLoader?.id,r),this.disconnect()}}scheduleRender(){this.scheduler.requestAnimFrame()}experimentalSetStickeringMask(e){this.resetSVG(e)}resetSVG(e){this.svgWrapper&&this.removeElement(this.svgWrapper.wrapperElement),this.kpuzzle&&(this.svgWrapper=new Ti(this.kpuzzle,this.svgSource,e),this.addElement(this.svgWrapper.wrapperElement),o(this,we)&&this.onPositionChange(o(this,we)))}setHintFacelet(e){this.hintFaceletsClassListManager.setValue(e==="auto"?"floating":e)}render(){}},we=new WeakMap,re=new WeakMap,zr);b.define("twisty-2d-puzzle",Fr);var Se,nt,Tr,Li=(Tr=class{constructor(t,e,r,i){s(this,"model");s(this,"schedulable");s(this,"puzzleLoader");s(this,"effectiveVisualization");h(this,Se,new me);h(this,nt,null);this.model=t,this.schedulable=e,this.puzzleLoader=r,this.effectiveVisualization=i,this.twisty2DPuzzle(),o(this,Se).addListener(this.model.twistySceneModel.stickeringMask,async n=>{(await this.twisty2DPuzzle()).experimentalSetStickeringMask(n)})}disconnect(){o(this,Se).disconnect()}scheduleRender(){}async twisty2DPuzzle(){return o(this,nt)??f(this,nt,(async()=>{let t=this.effectiveVisualization==="experimental-2D-LL-face"?this.puzzleLoader.llFaceSVG():this.effectiveVisualization==="experimental-2D-LL"?this.puzzleLoader.llSVG():this.puzzleLoader.svg();return new Fr(this.model,await this.puzzleLoader.kpuzzle(),await t,{},this.puzzleLoader)})())}},Se=new WeakMap,nt=new WeakMap,Tr),ke,st,G,Sr,Vr=(Sr=class extends P{constructor(e,r){super();h(this,ke,new me);s(this,"model");s(this,"effectiveVisualization");h(this,st);h(this,G);this.model=e,this.effectiveVisualization=r}disconnect(){o(this,ke).disconnect()}async connectedCallback(){this.addCSS(jt),this.model&&o(this,ke).addListener(this.model.twistyPlayerModel.puzzleLoader,this.onPuzzleLoader.bind(this))}async scene(){return o(this,st)??f(this,st,(async()=>new(await H).ThreeScene)())}scheduleRender(){o(this,G)?.scheduleRender()}currentTwisty2DPuzzleWrapper(){return o(this,G)}async setCurrentTwisty2DPuzzleWrapper(e){let r=o(this,G);f(this,G,e),r?.disconnect();let i=e.twisty2DPuzzle();this.contentWrapper.textContent="",this.addElement(await i)}async onPuzzleLoader(e){o(this,G)?.disconnect();let r=new Li(this.model.twistyPlayerModel,this,e,this.effectiveVisualization);this.setCurrentTwisty2DPuzzleWrapper(r)}},ke=new WeakMap,st=new WeakMap,G=new WeakMap,Sr);b.define("twisty-2d-scene-wrapper",Vr);var be,kr,Br=(kr=class{constructor(){h(this,be);s(this,"reject");s(this,"promise");this.promise=new Promise((t,e)=>{f(this,be,t),this.reject=e})}handleNewValue(t){o(this,be).call(this,t)}},be=new WeakMap,kr),L,at,br,Ur=(br=class extends EventTarget{constructor(e,r,i,n){super();s(this,"model");s(this,"schedulable");s(this,"puzzleLoader");s(this,"visualizationStrategy");h(this,L,new me);h(this,at,null);this.model=e,this.schedulable=r,this.puzzleLoader=i,this.visualizationStrategy=n,this.twisty3DPuzzle(),o(this,L).addListener(this.model.puzzleLoader,a=>{this.puzzleLoader.id!==a.id&&this.disconnect()}),o(this,L).addListener(this.model.legacyPosition,async a=>{try{(await this.twisty3DPuzzle()).onPositionChange(a),this.scheduleRender()}catch{this.disconnect()}}),o(this,L).addListener(this.model.twistySceneModel.hintFacelet,async a=>{(await this.twisty3DPuzzle()).experimentalUpdateOptions({hintFacelets:a==="auto"?"floating":a}),this.scheduleRender()}),o(this,L).addListener(this.model.twistySceneModel.foundationDisplay,async a=>{(await this.twisty3DPuzzle()).experimentalUpdateOptions({showFoundation:a!=="none"}),this.scheduleRender()}),o(this,L).addListener(this.model.twistySceneModel.stickeringMask,async a=>{(await this.twisty3DPuzzle()).setStickeringMask(a),this.scheduleRender()}),o(this,L).addListener(this.model.twistySceneModel.faceletScale,async a=>{(await this.twisty3DPuzzle()).experimentalUpdateOptions({faceletScale:a}),this.scheduleRender()}),o(this,L).addListener(this.model.twistySceneModel.hintFaceletsElevation,async a=>{(await this.twisty3DPuzzle()).experimentalUpdateOptions({hintFaceletsElevation:a}),this.scheduleRender()}),o(this,L).addMultiListener3([this.model.twistySceneModel.stickeringMask,this.model.twistySceneModel.foundationStickerSprite,this.model.twistySceneModel.hintStickerSprite],async a=>{"experimentalUpdateTexture"in await this.twisty3DPuzzle()&&((await this.twisty3DPuzzle()).experimentalUpdateTexture(a[0].specialBehaviour==="picture",a[1],a[2]),this.scheduleRender())})}disconnect(){o(this,L).disconnect()}scheduleRender(){this.schedulable.scheduleRender(),this.dispatchEvent(new CustomEvent("render-scheduled"))}async twisty3DPuzzle(){return o(this,at)??f(this,at,(async()=>{if(this.puzzleLoader.id==="3x3x3"&&this.visualizationStrategy==="Cube3D"){let[e,r,i,n,a,l]=await Promise.all([this.model.twistySceneModel.foundationStickerSprite.get(),this.model.twistySceneModel.hintStickerSprite.get(),this.model.twistySceneModel.stickeringMask.get(),this.model.twistySceneModel.initialHintFaceletsAnimation.get(),this.model.twistySceneModel.faceletScale.get(),this.model.twistySceneModel.hintFaceletsElevation.get()]);return(await H).cube3DShim(()=>this.schedulable.scheduleRender(),{foundationSprite:e,hintSprite:r,experimentalStickeringMask:i,initialHintFaceletsAnimation:n,faceletScale:a,hintFaceletsElevation:l})}else{let[e,r,i,n]=await Promise.all([this.model.twistySceneModel.hintFacelet.get(),this.model.twistySceneModel.foundationStickerSprite.get(),this.model.twistySceneModel.hintStickerSprite.get(),this.model.twistySceneModel.faceletScale.get()]),a=(await H).pg3dShim(()=>this.schedulable.scheduleRender(),this.puzzleLoader,e==="auto"?"floating":e,n,this.puzzleLoader.id==="kilominx");return a.then(l=>l.experimentalUpdateTexture(!0,r??void 0,i??void 0)),a}})())}async raycastMove(e,r){let i=await this.twisty3DPuzzle();if(!("experimentalGetControlTargets"in i)){console.info("not PG3D! skipping raycast");return}let n=i.experimentalGetControlTargets(),[a,l]=await Promise.all([e,this.model.twistySceneModel.movePressCancelOptions.get()]),c=a.intersectObjects(n);if(c.length>0){let d=i.getClosestMoveToAxis(c[0].point,r);d?this.model.experimentalAddMove(d.move,{cancel:l}):console.info("Skipping move!")}}},L=new WeakMap,at=new WeakMap,br),ot,ve,j,lt,ie,F,Ae,ct,Ar,Et=(Ar=class extends P{constructor(e){super();h(this,ot,new Fe(this,"back-view-",["auto","none","side-by-side","top-right"]));h(this,ve,new me);s(this,"model");h(this,j,null);h(this,lt);h(this,ie,new Set);h(this,F,null);h(this,Ae,new Br);h(this,ct,new zt);this.model=e}disconnect(){o(this,ve).disconnect()}async connectedCallback(){this.addCSS(jt);let e=new St(this.model,this);this.addVantage(e),this.model&&(o(this,ve).addMultiListener([this.model.puzzleLoader,this.model.visualizationStrategy],this.onPuzzle.bind(this)),o(this,ve).addListener(this.model.backView,this.setBackView.bind(this))),this.scheduleRender()}setBackView(e){let r=["side-by-side","top-right"].includes(e),i=o(this,j)!==null;o(this,ot).setValue(e),r?i||(f(this,j,new St(this.model,this,{backView:!0})),this.addVantage(o(this,j)),this.scheduleRender()):o(this,j)&&(this.removeVantage(o(this,j)),f(this,j,null))}async onPress(e){let r=o(this,F);if(!r){console.info("no wrapper; skipping scene wrapper press!");return}let i=(async()=>{let[n,{ThreeRaycaster:a,ThreeVector2:l}]=await Promise.all([e.detail.cameraPromise,(async()=>{let{ThreeRaycaster:u,ThreeVector2:g}=await H;return{ThreeRaycaster:u,ThreeVector2:g}})()]),c=new a,d=new l(e.detail.pressInfo.normalizedX,e.detail.pressInfo.normalizedY);return c.setFromCamera(d,n),c})();await r.raycastMove(i,{invert:!e.detail.pressInfo.rightClick,depth:e.detail.pressInfo.keys.ctrlOrMetaKey?"rotation":e.detail.pressInfo.keys.shiftKey?"secondSlice":"none"})}async scene(){return o(this,lt)??f(this,lt,(async()=>new(await H).ThreeScene)())}addVantage(e){e.addEventListener("press",this.onPress.bind(this)),o(this,ie).add(e),this.contentWrapper.appendChild(e)}removeVantage(e){o(this,ie).delete(e),e.remove(),e.disconnect(),o(this,F)?.disconnect()}experimentalVantages(){return o(this,ie).values()}scheduleRender(){for(let e of o(this,ie))e.scheduleRender()}async setCurrentTwisty3DPuzzleWrapper(e,r){let i=o(this,F);try{f(this,F,r),i?.disconnect(),e.add(await r.twisty3DPuzzle())}finally{i&&e.remove(await i.twisty3DPuzzle())}o(this,Ae).handleNewValue(r)}async experimentalTwisty3DPuzzleWrapper(){return o(this,F)||o(this,Ae).promise}async onPuzzle(e){if(e[1]==="2D")return;o(this,F)?.disconnect();let[r,i]=await o(this,ct).queue(Promise.all([this.scene(),new Ur(this.model,this,e[0],e[1])]));this.setCurrentTwisty3DPuzzleWrapper(r,i)}},ot=new WeakMap,ve=new WeakMap,j=new WeakMap,lt=new WeakMap,ie=new WeakMap,F=new WeakMap,Ae=new WeakMap,ct=new WeakMap,Ar);b.define("twisty-3d-scene-wrapper",Et);var ee=typeof document>"u"?null:document,Di=ee?.fullscreenEnabled||!!ee?.webkitFullscreenEnabled;function Ci(){return document.exitFullscreen?document.exitFullscreen():document.webkitExitFullscreen()}function ir(){return document.fullscreenElement?document.fullscreenElement:document.webkitFullscreenElement??null}function Ei(t){return t.requestFullscreen?t.requestFullscreen():t.webkitRequestFullscreen()}var Pi=["skip-to-start","skip-to-end","step-forward","step-backward","pause","play","enter-fullscreen","exit-fullscreen","twizzle-tw"],Ni=class extends v{derive(t){return{fullscreen:{enabled:Di,icon:document.fullscreenElement===null?"enter-fullscreen":"exit-fullscreen",title:"Enter fullscreen"},"jump-to-start":{enabled:!t.coarseTimelineInfo.atStart,icon:"skip-to-start",title:"Restart"},"play-step-backwards":{enabled:!t.coarseTimelineInfo.atStart,icon:"step-backward",title:"Step backward"},"play-pause":{enabled:!(t.coarseTimelineInfo.atStart&&t.coarseTimelineInfo.atEnd),icon:t.coarseTimelineInfo.playing?"pause":"play",title:t.coarseTimelineInfo.playing?"Pause":"Play"},"play-step":{enabled:!t.coarseTimelineInfo.atEnd,icon:"step-forward",title:"Step forward"},"jump-to-end":{enabled:!t.coarseTimelineInfo.atEnd,icon:"skip-to-end",title:"Skip to End"},"twizzle-link":{enabled:!0,icon:"twizzle-tw",title:"View at Twizzle",hidden:t.viewerLink==="none"}}}},qr=new E;qr.replaceSync(`
:host {
  width: 384px;
  height: 24px;
  display: grid;
}

.wrapper {
  width: 100%;
  height: 100%;
  display: grid;
  overflow: hidden;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}

.wrapper {
  grid-auto-flow: column;
}

.viewer-link-none .twizzle-link-button {
  display: none;
}

.wrapper twisty-button,
.wrapper twisty-control-button {
  width: inherit;
  height: inherit;
}
`);var Wr=new E;Wr.replaceSync(`
:host:not([hidden]) {
  display: grid;
}

:host {
  width: 48px;
  height: 24px;
}

.wrapper {
  width: 100%;
  height: 100%;
}

button {
  width: 100%;
  height: 100%;
  border: none;
  
  background-position: center;
  background-repeat: no-repeat;
  background-size: contain;

  background-color: rgba(196, 196, 196, 0.75);
}

button:enabled {
  background-color: rgba(196, 196, 196, 0.75)
}

.dark-mode button:enabled {
  background-color: #88888888;
}

button:disabled {
  background-color: rgba(0, 0, 0, 0.4);
  opacity: 0.25;
  pointer-events: none;
}

.dark-mode button:disabled {
  background-color: #ffffff44;
}

button:enabled:hover {
  background-color: rgba(255, 255, 255, 0.75);
  box-shadow: 0 0 1em rgba(0, 0, 0, 0.25);
  cursor: pointer;
}

/* TODO: fullscreen icons have too much padding?? */
.svg-skip-to-start button,
button.svg-skip-to-start {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNTg0IiBoZWlnaHQ9IjM1ODQiIHZpZXdCb3g9IjAgMCAzNTg0IDM1ODQiPjxwYXRoIGQ9Ik0yNjQzIDEwMzdxMTktMTkgMzItMTN0MTMgMzJ2MTQ3MnEwIDI2LTEzIDMydC0zMi0xM2wtNzEwLTcxMHEtOS05LTEzLTE5djcxMHEwIDI2LTEzIDMydC0zMi0xM2wtNzEwLTcxMHEtOS05LTEzLTE5djY3OHEwIDI2LTE5IDQ1dC00NSAxOUg5NjBxLTI2IDAtNDUtMTl0LTE5LTQ1VjEwODhxMC0yNiAxOS00NXQ0NS0xOWgxMjhxMjYgMCA0NSAxOXQxOSA0NXY2NzhxNC0xMSAxMy0xOWw3MTAtNzEwcTE5LTE5IDMyLTEzdDEzIDMydjcxMHE0LTExIDEzLTE5eiIvPjwvc3ZnPg==");
}

.svg-skip-to-end button,
button.svg-skip-to-end {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNTg0IiBoZWlnaHQ9IjM1ODQiIHZpZXdCb3g9IjAgMCAzNTg0IDM1ODQiPjxwYXRoIGQ9Ik05NDEgMjU0N3EtMTkgMTktMzIgMTN0LTEzLTMyVjEwNTZxMC0yNiAxMy0zMnQzMiAxM2w3MTAgNzEwcTggOCAxMyAxOXYtNzEwcTAtMjYgMTMtMzJ0MzIgMTNsNzEwIDcxMHE4IDggMTMgMTl2LTY3OHEwLTI2IDE5LTQ1dDQ1LTE5aDEyOHEyNiAwIDQ1IDE5dDE5IDQ1djE0MDhxMCAyNi0xOSA0NXQtNDUgMTloLTEyOHEtMjYgMC00NS0xOXQtMTktNDV2LTY3OHEtNSAxMC0xMyAxOWwtNzEwIDcxMHEtMTkgMTktMzIgMTN0LTEzLTMydi03MTBxLTUgMTAtMTMgMTl6Ii8+PC9zdmc+");
}

.svg-step-forward button,
button.svg-step-forward {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNTg0IiBoZWlnaHQ9IjM1ODQiIHZpZXdCb3g9IjAgMCAzNTg0IDM1ODQiPjxwYXRoIGQ9Ik0yNjg4IDE1NjhxMCAyNi0xOSA0NWwtNTEyIDUxMnEtMTkgMTktNDUgMTl0LTQ1LTE5cS0xOS0xOS0xOS00NXYtMjU2aC0yMjRxLTk4IDAtMTc1LjUgNnQtMTU0IDIxLjVxLTc2LjUgMTUuNS0xMzMgNDIuNXQtMTA1LjUgNjkuNXEtNDkgNDIuNS04MCAxMDF0LTQ4LjUgMTM4LjVxLTE3LjUgODAtMTcuNSAxODEgMCA1NSA1IDEyMyAwIDYgMi41IDIzLjV0Mi41IDI2LjVxMCAxNS04LjUgMjV0LTIzLjUgMTBxLTE2IDAtMjgtMTctNy05LTEzLTIydC0xMy41LTMwcS03LjUtMTctMTAuNS0yNC0xMjctMjg1LTEyNy00NTEgMC0xOTkgNTMtMzMzIDE2Mi00MDMgODc1LTQwM2gyMjR2LTI1NnEwLTI2IDE5LTQ1dDQ1LTE5cTI2IDAgNDUgMTlsNTEyIDUxMnExOSAxOSAxOSA0NXoiLz48L3N2Zz4=");
}

.svg-step-backward button,
button.svg-step-backward {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNTg0IiBoZWlnaHQ9IjM1ODQiIHZpZXdCb3g9IjAgMCAzNTg0IDM1ODQiPjxwYXRoIGQ9Ik0yNjg4IDIwNDhxMCAxNjYtMTI3IDQ1MS0zIDctMTAuNSAyNHQtMTMuNSAzMHEtNiAxMy0xMyAyMi0xMiAxNy0yOCAxNy0xNSAwLTIzLjUtMTB0LTguNS0yNXEwLTkgMi41LTI2LjV0Mi41LTIzLjVxNS02OCA1LTEyMyAwLTEwMS0xNy41LTE4MXQtNDguNS0xMzguNXEtMzEtNTguNS04MC0xMDF0LTEwNS41LTY5LjVxLTU2LjUtMjctMTMzLTQyLjV0LTE1NC0yMS41cS03Ny41LTYtMTc1LjUtNmgtMjI0djI1NnEwIDI2LTE5IDQ1dC00NSAxOXEtMjYgMC00NS0xOWwtNTEyLTUxMnEtMTktMTktMTktNDV0MTktNDVsNTEyLTUxMnExOS0xOSA0NS0xOXQ0NSAxOXExOSAxOSAxOSA0NXYyNTZoMjI0cTcxMyAwIDg3NSA0MDMgNTMgMTM0IDUzIDMzM3oiLz48L3N2Zz4=");
}

.svg-pause button,
button.svg-pause {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNTg0IiBoZWlnaHQ9IjM1ODQiIHZpZXdCb3g9IjAgMCAzNTg0IDM1ODQiPjxwYXRoIGQ9Ik0yNTYwIDEwODh2MTQwOHEwIDI2LTE5IDQ1dC00NSAxOWgtNTEycS0yNiAwLTQ1LTE5dC0xOS00NVYxMDg4cTAtMjYgMTktNDV0NDUtMTloNTEycTI2IDAgNDUgMTl0MTkgNDV6bS04OTYgMHYxNDA4cTAgMjYtMTkgNDV0LTQ1IDE5aC01MTJxLTI2IDAtNDUtMTl0LTE5LTQ1VjEwODhxMC0yNiAxOS00NXQ0NS0xOWg1MTJxMjYgMCA0NSAxOXQxOSA0NXoiLz48L3N2Zz4=");
}

.svg-play button,
button.svg-play {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzNTg0IiBoZWlnaHQ9IjM1ODQiIHZpZXdCb3g9IjAgMCAzNTg0IDM1ODQiPjxwYXRoIGQ9Ik0yNDcyLjUgMTgyM2wtMTMyOCA3MzhxLTIzIDEzLTM5LjUgM3QtMTYuNS0zNlYxMDU2cTAtMjYgMTYuNS0zNnQzOS41IDNsMTMyOCA3MzhxMjMgMTMgMjMgMzF0LTIzIDMxeiIvPjwvc3ZnPg==");
}

.svg-enter-fullscreen button,
button.svg-enter-fullscreen {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIGhlaWdodD0iMjgiIHZpZXdCb3g9IjAgMCAyOCAyOCIgd2lkdGg9IjI4Ij48cGF0aCBkPSJNMiAyaDI0djI0SDJ6IiBmaWxsPSJub25lIi8+PHBhdGggZD0iTTkgMTZIN3Y1aDV2LTJIOXYtM3ptLTItNGgyVjloM1Y3SDd2NXptMTIgN2gtM3YyaDV2LTVoLTJ2M3pNMTYgN3YyaDN2M2gyVjdoLTV6Ii8+PC9zdmc+");
}

.svg-exit-fullscreen button,
button.svg-exit-fullscreen {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIGhlaWdodD0iMjgiIHZpZXdCb3g9IjAgMCAyOCAyOCIgd2lkdGg9IjI4Ij48cGF0aCBkPSJNMiAyaDI0djI0SDJ6IiBmaWxsPSJub25lIi8+PHBhdGggZD0iTTcgMThoM3YzaDJ2LTVIN3Yyem0zLThIN3YyaDVWN2gtMnYzem02IDExaDJ2LTNoM3YtMmgtNXY1em0yLTExVjdoLTJ2NWg1di0yaC0zeiIvPjwvc3ZnPg==");
}

.svg-twizzle-tw button,
button.svg-twizzle-tw {
  background-image: url("data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODY0IiBoZWlnaHQ9IjYwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cGF0aCBkPSJNMzk3LjU4MSAxNTEuMTh2NTcuMDg0aC04OS43MDN2MjQwLjM1MmgtNjYuOTU1VjIwOC4yNjRIMTUxLjIydi01Ny4wODNoMjQ2LjM2MXptNTQuMzEgNzEuNjc3bDcuNTEyIDMzLjY5MmMyLjcxOCAxMi4xNiA1LjU4IDI0LjY4IDguNTg0IDM3LjU1NWEyMTgwLjc3NSAyMTgwLjc3NSAwIDAwOS40NDIgMzguODQzIDEyNjYuMyAxMjY2LjMgMCAwMDEwLjA4NiAzNy41NTVjMy43Mi0xMi41OSA3LjM2OC0yNS40NjYgMTAuOTQ1LTM4LjYyOCAzLjU3Ni0xMy4xNjIgNy4wMS0yNi4xMSAxMC4zLTM4Ljg0M2w1Ljc2OS0yMi40NTZjMS4yNDgtNC44ODcgMi40NzItOS43MDUgMy42NzQtMTQuNDU1IDMuMDA0LTExLjg3NSA1LjY1MS0yMi45NjIgNy45NC0zMy4yNjNoNDYuMzU0bDIuMzg0IDEwLjU2M2EyMDAwLjc3IDIwMDAuNzcgMCAwMDMuOTM1IDE2LjgyOGw2LjcxMSAyNy43MWMxLjIxMyA0Ljk1NiAyLjQ1IDkuOTggMy43MDkgMTUuMDczYTMxMTkuNzc3IDMxMTkuNzc3IDAgMDA5Ljg3MSAzOC44NDMgMTI0OS4yMjcgMTI0OS4yMjcgMCAwMDEwLjczIDM4LjYyOCAxOTA3LjYwNSAxOTA3LjYwNSAwIDAwMTAuMzAxLTM3LjU1NSAxMzk3Ljk0IDEzOTcuOTQgMCAwMDkuNjU3LTM4Ljg0M2w0LjQtMTkuMDQ2Yy43MTUtMy4xMyAxLjQyMS02LjIzNiAyLjExOC05LjMyMWw5LjU3Ny00Mi44OGg2Ni41MjZhMjk4OC43MTggMjk4OC43MTggMCAwMS0xOS41MjkgNjYuMzExbC01LjcyOCAxOC40ODJhMzIzNy40NiAzMjM3LjQ2IDAgMDEtMTQuMDE1IDQzLjc1MmMtNi40MzggMTkuNi0xMi43MzMgMzcuNjk4LTE4Ljg4NSA1NC4yOTRsLTMuMzA2IDguODI1Yy00Ljg4NCAxMi44OTgtOS40MzMgMjQuMjYzLTEzLjY0NyAzNC4wOTVoLTQ5Ljc4N2E4NDE3LjI4OSA4NDE3LjI4OSAwIDAxLTIxLjAzMS02NC44MDkgMTI4OC42ODYgMTI4OC42ODYgMCAwMS0xOC44ODUtNjQuODEgMTk3Mi40NDQgMTk3Mi40NDQgMCAwMS0xOC4yNCA2NC44MSAyNTc5LjQxMiAyNTc5LjQxMiAwIDAxLTIwLjM4OCA2NC44MWgtNDkuNzg3Yy00LjY4Mi0xMC45MjYtOS43Mi0yMy43NDMtMTUuMTEtMzguNDUxbC0xLjYyOS00LjQ3Yy01LjI1OC0xNC41MjEtMTAuNjgtMzAuMTkyLTE2LjI2Ni00Ny4wMTRsLTIuNDA0LTcuMjhjLTYuNDM4LTE5LjYtMTMuMDItNDAuMzQ0LTE5Ljc0My02Mi4yMzRhMjk4OC43MDcgMjk4OC43MDcgMCAwMS0xOS41MjktNjYuMzExaDY3LjM4NXoiIGZpbGw9IiM0Mjg1RjQiIGZpbGwtcnVsZT0ibm9uemVybyIvPjwvc3ZnPg==");
}
`);var nr={fullscreen:!0,"jump-to-start":!0,"play-step-backwards":!0,"play-pause":!0,"play-step":!0,"jump-to-end":!0,"twizzle-link":!0},ut,Hr,Ir,Qr=(Ir=class extends P{constructor(e,r,i){super();h(this,ut);s(this,"buttons",null);s(this,"model");s(this,"controller");s(this,"defaultFullscreenElement");this.model=e,this.controller=r,this.defaultFullscreenElement=i}connectedCallback(){this.addCSS(qr);let e={};for(let r in nr){let i=new Yr;e[r]=i,i.htmlButton.addEventListener("click",()=>k(this,ut,Hr).call(this,r)),this.addElement(i)}this.buttons=e,this.model?.buttonAppearance.addFreshListener(this.update.bind(this)),this.model?.twistySceneModel.colorScheme.addFreshListener(this.updateColorScheme.bind(this))}async onFullscreenButton(){if(!this.defaultFullscreenElement)throw new Error("Attempted to go fullscreen without an element.");if(ir()===this.defaultFullscreenElement)Ci();else{this.buttons?.fullscreen.setIcon("exit-fullscreen"),Ei(await this.model?.twistySceneModel.fullscreenElement.get()??this.defaultFullscreenElement);let e=()=>{ir()!==this.defaultFullscreenElement&&(this.buttons?.fullscreen.setIcon("enter-fullscreen"),globalThis.removeEventListener("fullscreenchange",e))};globalThis.addEventListener("fullscreenchange",e)}}async update(e){for(let r in nr){let i=this.buttons[r],n=e[r];i.htmlButton.disabled=!n.enabled,i.htmlButton.title=n.title,i.setIcon(n.icon),i.hidden=!!n.hidden}}updateColorScheme(e){for(let r of Object.values(this.buttons??{}))r.updateColorScheme(e)}},ut=new WeakSet,Hr=function(e){switch(e){case"fullscreen":{this.onFullscreenButton();break}case"jump-to-start":{this.controller?.jumpToStart({flash:!0});break}case"play-step-backwards":{this.controller?.animationController.play({direction:A.Backwards,untilBoundary:K.Move});break}case"play-pause":{this.controller?.togglePlay();break}case"play-step":{this.controller?.animationController.play({direction:A.Forwards,untilBoundary:K.Move});break}case"jump-to-end":{this.controller?.jumpToEnd({flash:!0});break}case"twizzle-link":{this.controller?.visitTwizzleLink();break}default:throw new Error("Missing command")}},Ir);b.define("twisty-buttons",Qr);var dt,Lr,Yr=(Lr=class extends P{constructor(){super(...arguments);s(this,"htmlButton",document.createElement("button"));h(this,dt,new Fe(this,"svg-",Pi))}updateColorScheme(e){this.contentWrapper.classList.toggle("dark-mode",e==="dark")}connectedCallback(){this.addCSS(Wr),this.addElement(this.htmlButton)}setIcon(e){o(this,dt).setValue(e)}},dt=new WeakMap,Lr);b.define("twisty-button",Yr);var Gr=new E;Gr.replaceSync(`
:host {
  width: 384px;
  height: 16px;
  display: grid;
}

.wrapper {
  width: 100%;
  height: 100%;
  display: grid;
  overflow: hidden;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  background: rgba(196, 196, 196, 0.75);
}

input:not(:disabled) {
  cursor: ew-resize;
}

.wrapper.dark-mode {
  background: #666666;
}
`);var Ri=!1,tt=!1;ee?.addEventListener("mousedown",t=>{t.which&&(tt=!0)},!0);ee?.addEventListener("mouseup",t=>{t.which&&(tt=!1)},!0);var Pt=0,Xe=0;ee?.addEventListener("mousedown",()=>{Xe++},!1);ee?.addEventListener("mousemove",_r,!1);ee?.addEventListener("mouseenter",_r,!1);function _r(t){Pt=t.pageY}var sr=0,ar=0,kt=!1,bt=0,ht,Dr,Zr=(Dr=class extends P{constructor(e,r){super();s(this,"model");s(this,"controller");h(this,ht,null);this.model=e,this.controller=r}async onDetailedTimelineInfo(e){let r=await this.inputElem();r.min=e.timeRange.start.toString(),r.max=e.timeRange.end.toString(),r.disabled=r.min===r.max,r.value=e.timestamp.toString()}async connectedCallback(){this.addCSS(Gr),this.addElement(await this.inputElem()),this.model?.twistySceneModel.colorScheme.addFreshListener(this.updateColorScheme.bind(this))}updateColorScheme(e){this.contentWrapper.classList.toggle("dark-mode",e==="dark")}async inputElem(){return o(this,ht)??f(this,ht,(async()=>{let e=document.createElement("input");return e.type="range",e.disabled=!0,this.model?.detailedTimelineInfo.addFreshListener(this.onDetailedTimelineInfo.bind(this)),e.addEventListener("input",this.onInput.bind(this)),e.addEventListener("keydown",this.onKeypress.bind(this)),e})())}async onInput(e){if(kt)return;let r=await this.inputElem();await this.slowDown(e,r);let i=parseInt(r.value,10);this.model?.playingInfo.set({playing:!1}),this.model?.timestampRequest.set(i)}onKeypress(e){switch(e.key){case"ArrowLeft":case"ArrowRight":{this.controller?.animationController.play({direction:e.key==="ArrowLeft"?A.Backwards:A.Forwards,untilBoundary:K.Move}),e.preventDefault();break}case" ":{this.controller?.togglePlay(),e.preventDefault();break}}}async slowDown(e,r){if(Ri&&tt){let i=r.getBoundingClientRect(),n=i.top+i.height/2;console.log(n,e,Pt,tt);let a=Math.abs(n-Pt),l=1;a>64&&(l=Math.max(2**(-(a-64)/64),1/32));let c=parseInt(r.value,10);if(console.log("cl",bt,Xe,c),bt===Xe){let d=(c-ar)*l;console.log("delta",d,a),kt=!0;let u=c;u=sr+d*l+(c-sr)*Math.min(1,(1/2)**(a*a/64)),r.value=u.toString(),console.log(l),kt=!1,this.contentWrapper.style.opacity=l.toString()}else bt=Xe;ar=c}}},ht=new WeakMap,Dr);b.define("twisty-scrubber",Zr);var Oi=null;async function or(t,e){let[{ThreePerspectiveCamera:r,ThreeScene:i},n,a,l,c,d,u]=await Promise.all([(async()=>{let{ThreePerspectiveCamera:le,ThreeScene:hi}=await H;return{ThreePerspectiveCamera:le,ThreeScene:hi}})(),await t.puzzleLoader.get(),await t.visualizationStrategy.get(),await t.twistySceneModel.stickeringRequest.get(),await t.twistySceneModel.stickeringMaskRequest.get(),await t.legacyPosition.get(),await t.twistySceneModel.orbitCoordinates.get()]),g=e?.width??2048,p=e?.height??2048,z=g/p,M=Oi??(Oi=await(async()=>new r(20,z,.1,20))()),D=new i,Be=new Ur(t,{scheduleRender:()=>{}},n,a);D.add(await Be.twisty3DPuzzle()),await _t(M,u);let oe=(await Gt(g,p,D,M)).toDataURL(),Ue=await $r(t);return{dataURL:oe,download:async le=>{Xr(oe,le??Ue)}}}async function $r(t){let[e,r]=await Promise.all([t.puzzleID.get(),t.alg.get()]);return`[${e}]${r.alg.experimentalNumChildAlgNodes()===0?"":` ${r.alg.toString()}`}`}function Xr(t,e,r="png"){let i=document.createElement("a");i.href=t,i.download=`${e}.${r}`,i.click()}var Jr=new E;Jr.replaceSync(`
:host {
  width: 384px;
  height: 256px;
  display: grid;

  -webkit-user-select: none;
  user-select: none;
}

.wrapper {
  display: grid;
  overflow: hidden;
  contain: size;
  grid-template-rows: 7fr minmax(1.5em, 0.5fr) minmax(2em, 1fr);
}

.wrapper > * {
  width: inherit;
  height: inherit;
  overflow: hidden;
}

.wrapper.controls-none {
  grid-template-rows: 7fr;
}

.wrapper.controls-none twisty-scrubber,
.wrapper.controls-none twisty-control-button-panel ,
.wrapper.controls-none twisty-scrubber,
.wrapper.controls-none twisty-buttons {
  display: none;
}

twisty-scrubber {
  background: rgba(196, 196, 196, 0.5);
}

.wrapper.checkered,
.wrapper.checkered-transparent {
  background-color: #EAEAEA;
  background-image: linear-gradient(45deg, #DDD 25%, transparent 25%, transparent 75%, #DDD 75%, #DDD),
    linear-gradient(45deg, #DDD 25%, transparent 25%, transparent 75%, #DDD 75%, #DDD);
  background-size: 32px 32px;
  background-position: 0 0, 16px 16px;
}

.wrapper.checkered-transparent {
  background-color: #F4F4F4;
  background-image: linear-gradient(45deg, #DDDDDD88 25%, transparent 25%, transparent 75%, #DDDDDD88 75%, #DDDDDD88),
    linear-gradient(45deg, #DDDDDD88 25%, transparent 25%, transparent 75%, #DDDDDD88 75%, #DDDDDD88);
}

.wrapper.dark-mode {
  background-color: #444;
  background-image: linear-gradient(45deg, #DDDDDD0b 25%, transparent 25%, transparent 75%, #DDDDDD0b 75%, #DDDDDD0b),
    linear-gradient(45deg, #DDDDDD0b 25%, transparent 25%, transparent 75%, #DDDDDD0b 75%, #DDDDDD0b);
}

.visualization-wrapper > * {
  width: 100%;
  height: 100%;
}

.error-elem {
  width: 100%;
  height: 100%;
  display: none;
  place-content: center;
  font-family: sans-serif;
  box-shadow: inset 0 0 2em rgb(255, 0, 0);
  color: red;
  text-shadow: 0 0 0.2em white;
  background: rgba(255, 255, 255, 0.25);
}

.wrapper.error .visualization-wrapper {
  display: none;
}

.wrapper.error .error-elem {
  display: grid;
}
`);var lr=class extends w{getDefaultValue(){return null}},Nt=class extends Q{getDefaultValue(){return null}derive(t){return typeof t=="string"?new URL(t,location.href):t}},ze=class Kr{constructor(e){s(this,"warnings");s(this,"errors");this.warnings=Object.freeze(e?.warnings??[]),this.errors=Object.freeze(e?.errors??[]),Object.freeze(this)}add(e){return new Kr({warnings:this.warnings.concat(e?.warnings??[]),errors:this.errors.concat(e?.errors??[])})}log(){this.errors.length>0?console.error(`\u{1F6A8} ${this.errors[0]}`):this.warnings.length>0?console.warn(`\u26A0\uFE0F ${this.warnings[0]}`):console.info("\u{1F60E} No issues!")}};function ei(t){try{let e=S.fromString(t),r=[];return e.toString()!==t&&r.push("Alg is non-canonical!"),{alg:e,issues:new ze({warnings:r})}}catch(e){return{alg:new S,issues:new ze({errors:[`Malformed alg: ${e.toString()}`]})}}}function ji(t,e){return t.alg.isIdentical(e.alg)&&Lt(t.issues.warnings,e.issues.warnings)&&Lt(t.issues.errors,e.issues.errors)}var cr=class extends Q{getDefaultValue(){return{alg:new S,issues:new ze}}canReuseValue(t,e){return ji(t,e)}async derive(t){return typeof t=="string"?ei(t):{alg:t,issues:new ze}}},Fi=class extends v{derive(t){return t.kpuzzle.algToTransformation(t.setupAlg.alg)}},Vi=class extends v{derive(t){if(t.setupTransformation)return t.setupTransformation;switch(t.setupAnchor){case"start":return t.setupAlgTransformation;case"end":{let r=t.indexer.transformationAtIndex(t.indexer.numAnimatedLeaves()).invert();return t.setupAlgTransformation.applyTransformation(r)}default:throw new Error("Unimplemented!")}}},Bi=class extends w{getDefaultValue(){return null}},Ui=class extends w{getDefaultValue(){return{move:null,amount:0}}canReuseValue(t,e){return t.move===e.move&&t.amount===e.amount}},qi=class extends v{derive(t){return{patternIndex:t.currentMoveInfo.patternIndex,movesFinishing:t.currentMoveInfo.movesFinishing.map(e=>e.move),movesFinished:t.currentMoveInfo.movesFinished.map(e=>e.move)}}canReuseValue(t,e){return t.patternIndex===e.patternIndex&&rr(t.movesFinishing,e.movesFinishing,(r,i)=>r.isIdentical(i))&&rr(t.movesFinished,e.movesFinished,(r,i)=>r.isIdentical(i))}},Wi=class extends v{derive(t){function e(r){return t.detailedTimelineInfo.atEnd&&t.catchUpMove.move!==null&&r.currentMoves.push({move:t.catchUpMove.move,direction:A.Backwards,fraction:1-t.catchUpMove.amount,startTimestamp:-1,endTimestamp:-1}),r}if(t.indexer.currentMoveInfo)return e(t.indexer.currentMoveInfo(t.detailedTimelineInfo.timestamp));{let r=t.indexer.timestampToIndex(t.detailedTimelineInfo.timestamp),i={patternIndex:r,currentMoves:[],movesFinishing:[],movesFinished:[],movesStarting:[],latestStart:-1/0,earliestEnd:1/0};if(t.indexer.numAnimatedLeaves()>0){let n=t.indexer.getAnimLeaf(r)?.as(I);if(!n)return e(i);let a=t.indexer.indexToMoveStartTimestamp(r),l=t.indexer.moveDuration(r),c=l?(t.detailedTimelineInfo.timestamp-a)/l:0,d=a+l,u={move:n,direction:A.Forwards,fraction:c,startTimestamp:a,endTimestamp:d};c===0?i.movesStarting.push(u):c===1?i.movesFinishing.push(u):(i.currentMoves.push(u),i.latestStart=Math.max(i.latestStart,a),i.earliestEnd=Math.min(i.earliestEnd,d))}return e(i)}}},Qi=class extends v{derive(t){let e=t.indexer.transformationAtIndex(t.currentLeavesSimplified.patternIndex);e=t.anchoredStart.applyTransformation(e);for(let r of t.currentLeavesSimplified.movesFinishing)e=e.applyMove(r);for(let r of t.currentLeavesSimplified.movesFinished)e=e.applyMove(r);return e.toKPattern()}},ur={u:"y",l:"x",f:"z",r:"x",b:"z",d:"y",m:"x",e:"y",s:"z",x:"x",y:"y",z:"z"};function Hi(t,e){return ur[t.family[0].toLowerCase()]===ur[e.family[0].toLowerCase()]}var Yi=class extends de{traverseAlg(t){let e=[];for(let r of t.childAlgNodes())e.push(this.traverseAlgNode(r));return Array.prototype.concat(...e)}traverseGroupingOnce(t){if(t.experimentalIsEmpty())return[];let e=[];for(let n of t.childAlgNodes()){if(!(n.is(I)||n.is(yt)||n.is(Mt)))return this.traverseAlg(t);let a=n.as(I);a&&e.push(a)}let r=J(e[0].amount);for(let n=0;n<e.length-1;n++){for(let a=1;a<e.length;a++)if(!Hi(e[n],e[a]))return this.traverseAlg(t);r=Math.max(r,J(e[n].amount))}let i=e.map(n=>({animLeafAlgNode:n,msUntilNext:0,duration:r}));return i[i.length-1].msUntilNext=r,i}traverseGrouping(t){let e=[],r=t.amount>0?t.alg:t.alg.invert();for(let i=0;i<Math.abs(t.amount);i++)e.push(this.traverseGroupingOnce(r));return Array.prototype.concat(...e)}traverseMove(t){let e=J(t.amount);return[{animLeafAlgNode:t,msUntilNext:e,duration:e}]}traverseCommutator(t){let e=[],r=[t.A,t.B,t.A.invert(),t.B.invert()];for(let i of r)e.push(this.traverseGroupingOnce(i));return Array.prototype.concat(...e)}traverseConjugate(t){let e=[],r=[t.A,t.B,t.A.invert()];for(let i of r)e.push(this.traverseGroupingOnce(i));return Array.prototype.concat(...e)}traversePause(t){if(t.experimentalNISSGrouping)return[];let e=J(1);return[{animLeafAlgNode:t,msUntilNext:e,duration:e}]}traverseNewline(t){return[]}traverseLineComment(t){return[]}},Gi=he(Yi);function _i(t){let e=0;return Gi(t).map(i=>{let n={animLeaf:i.animLeafAlgNode,start:e,end:e+i.duration};return e+=i.msUntilNext,n})}var At=class{constructor(t,e,r){s(this,"animLeaves");s(this,"kpuzzle");this.kpuzzle=t,this.animLeaves=r?.animationTimelineLeaves??_i(e)}getAnimLeaf(t){return this.animLeaves[Math.min(t,this.animLeaves.length-1)]?.animLeaf??null}getAnimationTimelineLeaf(t){return this.animLeaves[Math.min(t,this.animLeaves.length-1)]}indexToMoveStartTimestamp(t){let e=0;return this.animLeaves.length>0&&(e=this.animLeaves[Math.min(t,this.animLeaves.length-1)].start),e}timestampToIndex(t){let e=0;for(e=0;e<this.animLeaves.length;e++)if(this.animLeaves[e].start>=t)return Math.max(0,e-1);return Math.max(0,e-1)}timestampToPosition(t,e){let r=this.currentMoveInfo(t),i=e??this.kpuzzle.identityTransformation().toKPattern();for(let n of this.animLeaves.slice(0,r.patternIndex)){let a=n.animLeaf.as(I);a!==null&&(i=i.applyMove(a))}return{pattern:i,movesInProgress:r.currentMoves}}currentMoveInfo(t){let e=1/0;for(let u of this.animLeaves)if(u.start<=t&&u.end>=t)e=Math.min(e,u.start);else if(u.start>t)break;let r=[],i=[],n=[],a=[],l=-1/0,c=1/0,d=0;for(let u of this.animLeaves)if(u.end<=e){if(!isFinite(e)&&u.start>t)break;d++}else{if(u.start>t)break;{let g=u.animLeaf.as(I);if(g!==null){let p=(t-u.start)/(u.end-u.start),z=!1;p>1&&(p=1,z=!0);let M={move:g,direction:A.Forwards,fraction:p,startTimestamp:u.start,endTimestamp:u.end};switch(p){case 0:{i.push(M);break}case 1:{z?a.push(M):n.push(M);break}default:r.push(M),l=Math.max(l,u.start),c=Math.min(c,u.end)}}}}return{patternIndex:d,currentMoves:r,latestStart:l,earliestEnd:c,movesStarting:i,movesFinishing:n,movesFinished:a}}patternAtIndex(t,e){let r=e??this.kpuzzle.defaultPattern();for(let i=0;i<this.animLeaves.length&&i<t;i++){let a=this.animLeaves[i].animLeaf.as(I);a!==null&&(r=r.applyMove(a))}return r}transformationAtIndex(t){let e=this.kpuzzle.identityTransformation();for(let r of this.animLeaves.slice(0,t)){let i=r.animLeaf.as(I);i!==null&&(e=e.applyMove(i))}return e}algDuration(){let t=0;for(let e of this.animLeaves)t=Math.max(t,e.end);return t}numAnimatedLeaves(){return this.animLeaves.length}moveDuration(t){let e=this.getAnimationTimelineLeaf(t);return e.end-e.start}},Zi=1024,$i=class extends v{derive(t){switch(t.indexerConstructorRequest){case"auto":return t.animationTimelineLeaves!==null||$t(t.alg.alg)<=Zi&&t.puzzle==="3x3x3"&&t.visualizationStrategy==="Cube3D"?At:Kt;case"tree":return Kt;case"simple":return pi;case"simultaneous":return At;default:throw new Error("Invalid indexer request!")}}},Xi=class extends w{getDefaultValue(){return"auto"}},Ji=class extends v{derive(t){return new t.indexerConstructor(t.kpuzzle,t.algWithIssues.alg,{animationTimelineLeaves:t.animationTimelineLeaves})}},Ki=class extends v{derive(t){return{pattern:t.currentPattern,movesInProgress:t.currentMoveInfo.currentMoves}}},en=!0,dr=class extends v{async derive(t){try{return en&&t.kpuzzle.algToTransformation(t.algWithIssues.alg),t.algWithIssues}catch(e){return{alg:new S,issues:new ze({errors:[`Invalid alg for puzzle: ${e.toString()}`]})}}}},tn=class extends w{getDefaultValue(){return"start"}},rn=class extends w{getDefaultValue(){return null}},nn=class extends v{async derive(t){return t.puzzleLoader.kpuzzle()}},sn=class extends w{getDefaultValue(){return pe}},an=class extends v{async derive(t){return t.puzzleLoader.id}},on=class extends w{getDefaultValue(){return pe}},ln=class extends v{derive(t){if(t.puzzleIDRequest&&t.puzzleIDRequest!==pe){let e=Ye[t.puzzleIDRequest];return e||this.userVisibleErrorTracker.set({errors:[`Invalid puzzle ID: ${t.puzzleIDRequest}`]}),e}return t.puzzleDescriptionRequest&&t.puzzleDescriptionRequest!==pe?Wt(t.puzzleDescriptionRequest):He}},cn=class extends v{derive(t){return{playing:t.playingInfo.playing,atStart:t.detailedTimelineInfo.atStart,atEnd:t.detailedTimelineInfo.atEnd}}canReuseValue(t,e){return t.playing===e.playing&&t.atStart===e.atStart&&t.atEnd===e.atEnd}},pt,ti,Cr,un=(Cr=class extends v{constructor(){super(...arguments);h(this,pt)}derive(e){let r=k(this,pt,ti).call(this,e),i=!1,n=!1;return r>=e.timeRange.end&&(n=!0,r=Math.min(e.timeRange.end,r)),r<=e.timeRange.start&&(i=!0,r=Math.max(e.timeRange.start,r)),{timestamp:r,timeRange:e.timeRange,atStart:i,atEnd:n}}canReuseValue(e,r){return e.timestamp===r.timestamp&&e.timeRange.start===r.timeRange.start&&e.timeRange.end===r.timeRange.end&&e.atStart===r.atStart&&e.atEnd===r.atEnd}},pt=new WeakSet,ti=function(e){switch(e.timestampRequest){case"auto":return e.setupAnchor==="start"&&e.setupAlg.alg.experimentalIsEmpty()?e.timeRange.end:e.timeRange.start;case"start":return e.timeRange.start;case"end":return e.timeRange.end;case"anchor":return e.setupAnchor==="start"?e.timeRange.start:e.timeRange.end;case"opposite-anchor":return e.setupAnchor==="start"?e.timeRange.end:e.timeRange.start;default:return e.timestampRequest}},Cr),dn=class extends Q{async getDefaultValue(){return{direction:A.Forwards,playing:!1,untilBoundary:K.EntireTimeline,loop:!1}}async derive(t,e){let r=await e,i=Object.assign({},r);return Object.assign(i,t),i}canReuseValue(t,e){return t.direction===e.direction&&t.playing===e.playing&&t.untilBoundary===e.untilBoundary&&t.loop===e.loop}},hn=class extends Q{getDefaultValue(){return 1}derive(t){return t<0?1:t}},pn={auto:!0,start:!0,end:!0,anchor:!0,"opposite-anchor":!0},mn=class extends w{getDefaultValue(){return"auto"}set(t){let e=this.get();super.set((async()=>this.validInput(await t)?t:e)())}validInput(t){return!!(typeof t=="number"||pn[t])}},gn=class extends v{derive(t){return{start:0,end:t.indexer.algDuration()}}},fn=class extends w{getDefaultValue(){return"auto"}},wn=class extends w{getDefaultValue(){return"auto"}},vn=class extends v{derive(t){switch(t.puzzleID){case"clock":case"square1":case"redi_cube":case"melindas2x2x2x2":case"tri_quad":case"loopover":return"2D";case"3x3x3":switch(t.visualizationRequest){case"auto":case"3D":return"Cube3D";default:return t.visualizationRequest}default:switch(t.visualizationRequest){case"auto":case"3D":return"PG3D";case"experimental-2D-LL":case"experimental-2D-LL-face":return["2x2x2","4x4x4","megaminx"].includes(t.puzzleID)?"experimental-2D-LL":"2D";default:return t.visualizationRequest}}}},yn=class extends w{getDefaultValue(){return"auto"}},Mn=class extends w{getDefaultValue(){return"auto"}},xn=class extends w{getDefaultValue(){return"auto"}},zn=class extends w{getDefaultValue(){return"auto"}},Tn=null;async function Sn(){return Tn??(Tn=new(await H).ThreeTextureLoader)}var hr=class extends v{async derive(t){let{spriteURL:e}=t;return e===null?null:new Promise(async(r,i)=>{let n=()=>{console.warn("Could not load sprite:",e.toString()),r(null)};try{(await Sn()).load(e.toString(),r,n,n)}catch{n()}})}},kn={facelets:["regular","regular","regular","regular","regular"]};async function bn(t){let{definition:e}=await t.kpuzzle(),r={orbits:{}};for(let i of e.orbits)r.orbits[i.orbitName]={pieces:new Array(i.numPieces).fill(kn)};return r}var An=class extends v{getDefaultValue(){return{orbits:{}}}async derive(t){return t.stickeringMaskRequest?t.stickeringMaskRequest:t.stickeringRequest==="picture"?{specialBehaviour:"picture",orbits:{}}:t.puzzleLoader.stickeringMask?.(t.stickeringRequest??"full")??bn(t.puzzleLoader)}},In={"-":C.Regular,D:C.Dim,I:C.Ignored,X:C.Invisible,O:C.IgnoreNonPrimary,P:C.PermuteNonPrimary,o:C.Ignoriented,"?":C.OrientationWithoutPermutation,M:C.Mystery,"@":C.Regular};function Ln(t){let e={orbits:{}},r=t.split(",");for(let i of r){let[n,a,...l]=i.split(":");if(l.length>0)throw new Error(`Invalid serialized orbit stickering mask (too many colons): \`${i}\``);let c=[];e.orbits[n]={pieces:c};for(let d of a){let u=In[d];c.push(Ut(u))}}return e}var Dn=class extends Q{getDefaultValue(){return null}derive(t){return t===null?null:typeof t=="string"?Ln(t):t}},Cn=class extends w{getDefaultValue(){return null}},En=class extends w{getDefaultValue(){return"auto"}},Pn=class extends w{getDefaultValue(){return{}}},Nn=class extends w{getDefaultValue(){return"auto"}},Rn=class extends w{getDefaultValue(){return"auto"}},On=class extends v{derive(t){return t.colorSchemeRequest==="dark"?"dark":"light"}},jn=class extends w{getDefaultValue(){return"auto"}},Fn=class extends w{getDefaultValue(){return null}},Vn=35,Bn=class extends w{getDefaultValue(){return Vn}};function ri(t,e){return t.latitude===e.latitude&&t.longitude===e.longitude&&t.distance===e.distance}var Un=class extends Q{getDefaultValue(){return"auto"}canReuseValue(t,e){return t===e||ri(t,e)}async derive(t,e){if(t==="auto")return"auto";let r=await e;r==="auto"&&(r={});let i=Object.assign({},r);return Object.assign(i,t),typeof i.latitude<"u"&&(i.latitude=Math.min(Math.max(i.latitude,-90),90)),typeof i.longitude<"u"&&(i.longitude=Dt(i.longitude,180,-180)),i}},qn=class extends v{canReuseValue(t,e){return ri(t,e)}async derive(t){if(t.orbitCoordinatesRequest==="auto")return mr(t.puzzleID,t.strategy);let e=Object.assign(Object.assign({},mr(t.puzzleID,t.strategy),t.orbitCoordinatesRequest));if(Math.abs(e.latitude)<=t.latitudeLimit)return e;{let{latitude:r,longitude:i,distance:n}=e;return{latitude:t.latitudeLimit*Math.sign(r),longitude:i,distance:n}}}},Wn={latitude:31.717474411461005,longitude:0,distance:5.877852522924731},Qn={latitude:35,longitude:30,distance:6},pr={latitude:35,longitude:30,distance:6.25},Hn={latitude:Math.atan(1/2)*Yt,longitude:0,distance:6.7},Yn={latitude:26.56505117707799,longitude:0,distance:6};function mr(t,e){if(t[1]==="x")return e==="Cube3D"?Qn:pr;switch(t){case"megaminx":case"gigaminx":return Hn;case"pyraminx":case"master_tetraminx":return Yn;case"skewb":return pr;default:return Wn}}var Gn=class{constructor(t){s(this,"background",new Rn);s(this,"colorSchemeRequest",new jn);s(this,"dragInput",new En);s(this,"foundationDisplay",new Mn);s(this,"foundationStickerSpriteURL",new Nt);s(this,"fullscreenElement",new Fn);s(this,"hintFacelet",new Ht);s(this,"hintStickerSpriteURL",new Nt);s(this,"initialHintFaceletsAnimation",new zn);s(this,"hintFaceletsElevation",new xn);s(this,"latitudeLimit",new Bn);s(this,"movePressInput",new Nn);s(this,"movePressCancelOptions",new Pn);s(this,"orbitCoordinatesRequest",new Un);s(this,"stickeringMaskRequest",new Dn);s(this,"stickeringRequest",new Cn);s(this,"faceletScale",new yn);s(this,"colorScheme",new On({colorSchemeRequest:this.colorSchemeRequest}));s(this,"foundationStickerSprite",new hr({spriteURL:this.foundationStickerSpriteURL}));s(this,"hintStickerSprite",new hr({spriteURL:this.hintStickerSpriteURL}));s(this,"orbitCoordinates");s(this,"stickeringMask");s(this,"twistyPlayerModel");this.twistyPlayerModel=t,this.orbitCoordinates=new qn({orbitCoordinatesRequest:this.orbitCoordinatesRequest,latitudeLimit:this.latitudeLimit,puzzleID:t.puzzleID,strategy:t.visualizationStrategy}),this.stickeringMask=new An({stickeringMaskRequest:this.stickeringMaskRequest,stickeringRequest:this.stickeringRequest,puzzleLoader:t.puzzleLoader})}},_n={errors:[]},Zn=class extends w{getDefaultValue(){return _n}reset(){this.set(this.getDefaultValue())}canReuseValue(t,e){return Lt(t.errors,e.errors)}},$n=class{constructor(){s(this,"userVisibleErrorTracker",new Zn);s(this,"alg",new cr);s(this,"backView",new Mi);s(this,"controlPanel",new Ii);s(this,"catchUpMove",new Ui);s(this,"indexerConstructorRequest",new Xi);s(this,"playingInfo",new dn);s(this,"puzzleDescriptionRequest",new sn);s(this,"puzzleIDRequest",new on);s(this,"setupAnchor",new tn);s(this,"setupAlg",new cr);s(this,"setupTransformation",new rn);s(this,"tempoScale",new hn);s(this,"timestampRequest",new mn);s(this,"viewerLink",new fn);s(this,"visualizationFormat",new wn);s(this,"title",new lr);s(this,"videoURL",new Nt);s(this,"competitionID",new lr);s(this,"animationTimelineLeavesRequest",new Bi);s(this,"puzzleLoader",new ln({puzzleIDRequest:this.puzzleIDRequest,puzzleDescriptionRequest:this.puzzleDescriptionRequest},this.userVisibleErrorTracker));s(this,"kpuzzle",new nn({puzzleLoader:this.puzzleLoader}));s(this,"puzzleID",new an({puzzleLoader:this.puzzleLoader}));s(this,"puzzleAlg",new dr({algWithIssues:this.alg,kpuzzle:this.kpuzzle}));s(this,"puzzleSetupAlg",new dr({algWithIssues:this.setupAlg,kpuzzle:this.kpuzzle}));s(this,"visualizationStrategy",new vn({visualizationRequest:this.visualizationFormat,puzzleID:this.puzzleID}));s(this,"indexerConstructor",new $i({alg:this.alg,puzzle:this.puzzleID,visualizationStrategy:this.visualizationStrategy,indexerConstructorRequest:this.indexerConstructorRequest,animationTimelineLeaves:this.animationTimelineLeavesRequest}));s(this,"setupAlgTransformation",new Fi({setupAlg:this.puzzleSetupAlg,kpuzzle:this.kpuzzle}));s(this,"indexer",new Ji({indexerConstructor:this.indexerConstructor,algWithIssues:this.puzzleAlg,kpuzzle:this.kpuzzle,animationTimelineLeaves:this.animationTimelineLeavesRequest}));s(this,"anchorTransformation",new Vi({setupTransformation:this.setupTransformation,setupAnchor:this.setupAnchor,setupAlgTransformation:this.setupAlgTransformation,indexer:this.indexer}));s(this,"timeRange",new gn({indexer:this.indexer}));s(this,"detailedTimelineInfo",new un({timestampRequest:this.timestampRequest,timeRange:this.timeRange,setupAnchor:this.setupAnchor,setupAlg:this.setupAlg}));s(this,"coarseTimelineInfo",new cn({detailedTimelineInfo:this.detailedTimelineInfo,playingInfo:this.playingInfo}));s(this,"currentMoveInfo",new Wi({indexer:this.indexer,detailedTimelineInfo:this.detailedTimelineInfo,catchUpMove:this.catchUpMove}));s(this,"buttonAppearance",new Ni({coarseTimelineInfo:this.coarseTimelineInfo,viewerLink:this.viewerLink}));s(this,"currentLeavesSimplified",new qi({currentMoveInfo:this.currentMoveInfo}));s(this,"currentPattern",new Qi({anchoredStart:this.anchorTransformation,currentLeavesSimplified:this.currentLeavesSimplified,indexer:this.indexer}));s(this,"legacyPosition",new Ki({currentMoveInfo:this.currentMoveInfo,currentPattern:this.currentPattern}));s(this,"twistySceneModel",new Gn(this))}async twizzleLink(){let[t,e,r,i,n,a,l,c]=await Promise.all([this.viewerLink.get(),this.puzzleID.get(),this.puzzleDescriptionRequest.get(),this.alg.get(),this.setupAlg.get(),this.setupAnchor.get(),this.twistySceneModel.stickeringRequest.get(),this.twistySceneModel.twistyPlayerModel.title.get()]),d=t==="experimental-twizzle-explorer",u=new URL(`https://alpha.twizzle.net/${d?"explore":"edit"}/`);return i.alg.experimentalIsEmpty()||u.searchParams.set("alg",i.alg.toString()),n.alg.experimentalIsEmpty()||u.searchParams.set("setup-alg",n.alg.toString()),a!=="start"&&u.searchParams.set("setup-anchor",a),l!=="full"&&l!==null&&u.searchParams.set("experimental-stickering",l),d&&r!==pe?u.searchParams.set("puzzle-description",r):e!=="3x3x3"&&u.searchParams.set("puzzle",e),c&&u.searchParams.set("title",c),u.toString()}experimentalAddAlgLeaf(t,e){let r=t.as(I);r?this.experimentalAddMove(r,e):this.alg.set((async()=>{let n=(await this.alg.get()).alg.concat(new S([t]));return this.timestampRequest.set("end"),n})())}experimentalAddMove(t,e){let r=typeof t=="string"?new I(t):t;this.alg.set((async()=>{let[{alg:i},n]=await Promise.all([this.alg.get(),this.puzzleLoader.get()]),a=xt(i,r,{...e,...await qt(n)});return this.timestampRequest.set("end"),this.catchUpMove.set({move:r,amount:0}),a})())}experimentalRemoveFinalChild(){this.alg.set((async()=>{let t=(await this.alg.get()).alg,e=Array.from(t.childAlgNodes()),[r]=e.splice(-1);if(!r)return t;this.timestampRequest.set("end");let i=r.as(I);return i&&this.catchUpMove.set({move:i.invert(),amount:0}),new S(e)})())}};function m(t){return new Error(`Cannot get \`.${t}\` directly from a \`TwistyPlayer\`.`)}var Xn=class extends P{constructor(){super(...arguments);s(this,"experimentalModel",new $n);s(this,"experimentalGet",new Jn(this.experimentalModel))}set alg(e){this.experimentalModel.alg.set(e)}get alg(){throw m("alg")}set experimentalSetupAlg(e){this.experimentalModel.setupAlg.set(e)}get experimentalSetupAlg(){throw m("setup")}set experimentalSetupAnchor(e){this.experimentalModel.setupAnchor.set(e)}get experimentalSetupAnchor(){throw m("anchor")}set puzzle(e){this.experimentalModel.puzzleIDRequest.set(e)}get puzzle(){throw m("puzzle")}set experimentalPuzzleDescription(e){this.experimentalModel.puzzleDescriptionRequest.set(e)}get experimentalPuzzleDescription(){throw m("experimentalPuzzleDescription")}set timestamp(e){this.experimentalModel.timestampRequest.set(e)}get timestamp(){throw m("timestamp")}set hintFacelets(e){this.experimentalModel.twistySceneModel.hintFacelet.set(e)}get hintFacelets(){throw m("hintFacelets")}set experimentalStickering(e){this.experimentalModel.twistySceneModel.stickeringRequest.set(e)}get experimentalStickering(){throw m("experimentalStickering")}set experimentalStickeringMaskOrbits(e){this.experimentalModel.twistySceneModel.stickeringMaskRequest.set(e)}get experimentalStickeringMaskOrbits(){throw m("experimentalStickeringMaskOrbits")}set experimentalFaceletScale(e){this.experimentalModel.twistySceneModel.faceletScale.set(e)}get experimentalFaceletScale(){throw m("experimentalFaceletScale")}set backView(e){this.experimentalModel.backView.set(e)}get backView(){throw m("backView")}set background(e){this.experimentalModel.twistySceneModel.background.set(e)}get background(){throw m("background")}set colorScheme(e){this.experimentalModel.twistySceneModel.colorSchemeRequest.set(e)}get colorScheme(){throw m("colorScheme")}set controlPanel(e){this.experimentalModel.controlPanel.set(e)}get controlPanel(){throw m("controlPanel")}set visualization(e){this.experimentalModel.visualizationFormat.set(e)}get visualization(){throw m("visualization")}set experimentalTitle(e){this.experimentalModel.title.set(e)}get experimentalTitle(){throw m("experimentalTitle")}set experimentalVideoURL(e){this.experimentalModel.videoURL.set(e)}get experimentalVideoURL(){throw m("experimentalVideoURL")}set experimentalCompetitionID(e){this.experimentalModel.competitionID.set(e)}get experimentalCompetitionID(){throw m("experimentalCompetitionID")}set viewerLink(e){this.experimentalModel.viewerLink.set(e)}get viewerLink(){throw m("viewerLink")}set experimentalMovePressInput(e){this.experimentalModel.twistySceneModel.movePressInput.set(e)}get experimentalMovePressInput(){throw m("experimentalMovePressInput")}set experimentalMovePressCancelOptions(e){this.experimentalModel.twistySceneModel.movePressCancelOptions.set(e)}get experimentalMovePressCancelOptions(){throw m("experimentalMovePressCancelOptions")}set cameraLatitude(e){this.experimentalModel.twistySceneModel.orbitCoordinatesRequest.set({latitude:e})}get cameraLatitude(){throw m("cameraLatitude")}set cameraLongitude(e){this.experimentalModel.twistySceneModel.orbitCoordinatesRequest.set({longitude:e})}get cameraLongitude(){throw m("cameraLongitude")}set cameraDistance(e){this.experimentalModel.twistySceneModel.orbitCoordinatesRequest.set({distance:e})}get cameraDistance(){throw m("cameraDistance")}set cameraLatitudeLimit(e){this.experimentalModel.twistySceneModel.latitudeLimit.set(e)}get cameraLatitudeLimit(){throw m("cameraLatitudeLimit")}set indexer(e){this.experimentalModel.indexerConstructorRequest.set(e)}get indexer(){throw m("indexer")}set tempoScale(e){this.experimentalModel.tempoScale.set(e)}get tempoScale(){throw m("tempoScale")}set experimentalSprite(e){this.experimentalModel.twistySceneModel.foundationStickerSpriteURL.set(e)}get experimentalSprite(){throw m("experimentalSprite")}set experimentalHintSprite(e){this.experimentalModel.twistySceneModel.hintStickerSpriteURL.set(e)}get experimentalHintSprite(){throw m("experimentalHintSprite")}set fullscreenElement(e){this.experimentalModel.twistySceneModel.fullscreenElement.set(e)}get fullscreenElement(){throw m("fullscreenElement")}set experimentalInitialHintFaceletsAnimation(e){this.experimentalModel.twistySceneModel.initialHintFaceletsAnimation.set(e)}get experimentalInitialHintFaceletsAnimation(){throw m("experimentalInitialHintFaceletsAnimation")}set experimentalHintFaceletsElevation(e){this.experimentalModel.twistySceneModel.hintFaceletsElevation.set(e)}get experimentalHintFaceletsElevation(){throw m("experimentalHintFaceletsElevation")}set experimentalDragInput(e){this.experimentalModel.twistySceneModel.dragInput.set(e)}get experimentalDragInput(){throw m("experimentalDragInput")}},Jn=class{constructor(t){s(this,"model");this.model=t}async alg(){return(await this.model.alg.get()).alg}async setupAlg(){return(await this.model.setupAlg.get()).alg}puzzleID(){return this.model.puzzleID.get()}async timestamp(){return(await this.model.detailedTimelineInfo.get()).timestamp}},It="data-",rt={alg:"alg","experimental-setup-alg":"experimentalSetupAlg","experimental-setup-anchor":"experimentalSetupAnchor",puzzle:"puzzle","experimental-puzzle-description":"experimentalPuzzleDescription",visualization:"visualization","hint-facelets":"hintFacelets","experimental-stickering":"experimentalStickering","experimental-stickering-mask-orbits":"experimentalStickeringMaskOrbits",background:"background","color-scheme":"colorScheme","control-panel":"controlPanel","back-view":"backView","experimental-facelet-scale":"experimentalFaceletScale","experimental-initial-hint-facelets-animation":"experimentalInitialHintFaceletsAnimation","experimental-hint-facelets-elevation":"experimentalHintFaceletsElevation","viewer-link":"viewerLink","experimental-move-press-input":"experimentalMovePressInput","experimental-drag-input":"experimentalDragInput","experimental-title":"experimentalTitle","experimental-video-url":"experimentalVideoURL","experimental-competition-id":"experimentalCompetitionID","camera-latitude":"cameraLatitude","camera-longitude":"cameraLongitude","camera-distance":"cameraDistance","camera-latitude-limit":"cameraLatitudeLimit","tempo-scale":"tempoScale","experimental-sprite":"experimentalSprite","experimental-hint-sprite":"experimentalHintSprite"},Kn=Object.fromEntries(Object.values(rt).map(t=>[t,!0])),es={experimentalMovePressCancelOptions:!0},gr,ii=Symbol("intersectedCallback");function ts(t){gr??(gr=new IntersectionObserver((e,r)=>{for(let i of e)i.isIntersecting&&i.intersectionRect.height>0&&(i.target[ii](),r.unobserve(i.target))})),gr.observe(t)}var mt,Ie,ye,Le,De,V,Ce,Ee,gt,ni,Er,Ve=(Er=class extends Xn{constructor(e={}){super();h(this,gt);s(this,"controller",new bi(this.experimentalModel,this));s(this,"buttons");s(this,"experimentalCanvasClickCallback",()=>{});h(this,mt,new Fe(this,"controls-",["auto"].concat(Object.keys(Ai))));h(this,Ie,document.createElement("div"));h(this,ye,document.createElement("div"));h(this,Le,!1);h(this,De,"auto");h(this,V,null);h(this,Ce,new Br);h(this,Ee,null);for(let[r,i]of Object.entries(e)){if(!(Kn[r]||es[r])){console.warn(`Invalid config passed to TwistyPlayer: ${r}`);break}this[r]=i}}connectedCallback(){this.addCSS(Jr),ts(this)}async[ii](){if(o(this,Le))return;f(this,Le,!0),this.addElement(o(this,Ie)).classList.add("visualization-wrapper"),this.addElement(o(this,ye)).classList.add("error-elem"),o(this,ye).textContent="Error",this.experimentalModel.userVisibleErrorTracker.addFreshListener(r=>{let i=r.errors[0]??null;this.contentWrapper.classList.toggle("error",!!i),i&&(o(this,ye).textContent=i)});let e=new Zr(this.experimentalModel,this.controller);this.contentWrapper.appendChild(e),this.buttons=new Qr(this.experimentalModel,this.controller,this),this.contentWrapper.appendChild(this.buttons),this.experimentalModel.twistySceneModel.background.addFreshListener(r=>{this.contentWrapper.classList.toggle("checkered",["auto","checkered"].includes(r)),this.contentWrapper.classList.toggle("checkered-transparent",r==="checkered-transparent")}),this.experimentalModel.twistySceneModel.colorScheme.addFreshListener(r=>{this.contentWrapper.classList.toggle("dark-mode",["dark"].includes(r))}),this.experimentalModel.controlPanel.addFreshListener(r=>{o(this,mt).setValue(r)}),this.experimentalModel.visualizationStrategy.addFreshListener(k(this,gt,ni).bind(this)),this.experimentalModel.puzzleID.addFreshListener(this.flash.bind(this))}experimentalSetFlashLevel(e){f(this,De,e)}flash(){o(this,De)==="auto"&&o(this,V)?.animate([{opacity:.25},{opacity:1}],{duration:250,easing:"ease-out"})}async experimentalCurrentVantages(){this.connectedCallback();let e=o(this,V);return e instanceof Et?e.experimentalVantages():[]}async experimentalCurrentCanvases(){let e=await this.experimentalCurrentVantages(),r=[];for(let i of e)r.push((await i.canvasInfo()).canvas);return r}async experimentalCurrentThreeJSPuzzleObject(e){this.connectedCallback();let i=await(await o(this,Ce).promise).experimentalTwisty3DPuzzleWrapper(),n=i.twisty3DPuzzle(),a=(async()=>{await n,await new Promise(l=>setTimeout(l,0))})();if(e){let l=new xe(async()=>{});i.addEventListener("render-scheduled",async()=>{l.requestIsPending()||(l.requestAnimFrame(),await a,e())})}return n}jumpToStart(e){this.controller.jumpToStart(e)}jumpToEnd(e){this.controller.jumpToEnd(e)}play(){this.controller.togglePlay(!0)}pause(){this.controller.togglePlay(!1)}togglePlay(e){this.controller.togglePlay(e)}experimentalAddMove(e,r){this.experimentalModel.experimentalAddMove(e,r)}experimentalAddAlgLeaf(e,r){this.experimentalModel.experimentalAddAlgLeaf(e,r)}static get observedAttributes(){let e=[];for(let r of Object.keys(rt))e.push(r,It+r);return e}experimentalRemoveFinalChild(){this.experimentalModel.experimentalRemoveFinalChild()}attributeChangedCallback(e,r,i){e.startsWith(It)&&(e=e.slice(It.length));let n=rt[e];n&&(this[n]=i)}async experimentalScreenshot(e){return(await or(this.experimentalModel,e)).dataURL}async experimentalDownloadScreenshot(e){if(["2D","experimental-2D-LL","experimental-2D-LL-face"].includes(await this.experimentalModel.visualizationStrategy.get())){let i=await o(this,V).currentTwisty2DPuzzleWrapper().twisty2DPuzzle(),n=new XMLSerializer().serializeToString(i.svgWrapper.svgElement),a=URL.createObjectURL(new Blob([n]));Xr(a,e??await $r(this.experimentalModel),"svg")}else await(await or(this.experimentalModel)).download(e)}},mt=new WeakMap,Ie=new WeakMap,ye=new WeakMap,Le=new WeakMap,De=new WeakMap,V=new WeakMap,Ce=new WeakMap,Ee=new WeakMap,gt=new WeakSet,ni=function(e){if(e!==o(this,Ee)){o(this,V)?.remove(),o(this,V)?.disconnect();let r;switch(e){case"2D":case"experimental-2D-LL":case"experimental-2D-LL-face":{r=new Vr(this.experimentalModel.twistySceneModel,e);break}case"Cube3D":case"PG3D":{r=new Et(this.experimentalModel),o(this,Ce).handleNewValue(r);break}default:throw new Error("Invalid visualization")}o(this,Ie).appendChild(r),f(this,V,r),f(this,Ee,e)}},Er);b.define("twisty-player",Ve);var rs=class extends Me{traverseAlg(t,e){let r=[],i=0;for(let n of t.childAlgNodes()){let a=this.traverseAlgNode(n,{numMovesSoFar:e.numMovesSoFar+i});r.push(a.tokens),i+=a.numLeavesInside}return{tokens:Array.prototype.concat(...r),numLeavesInside:i}}traverseGrouping(t,e){let r=this.traverseAlg(t.alg,e);return{tokens:r.tokens,numLeavesInside:r.numLeavesInside*t.amount}}traverseMove(t,e){return{tokens:[{leaf:t,idx:e.numMovesSoFar}],numLeavesInside:1}}traverseCommutator(t,e){let r=this.traverseAlg(t.A,e),i=this.traverseAlg(t.B,{numMovesSoFar:e.numMovesSoFar+r.numLeavesInside});return{tokens:r.tokens.concat(i.tokens),numLeavesInside:r.numLeavesInside*2+i.numLeavesInside}}traverseConjugate(t,e){let r=this.traverseAlg(t.A,e),i=this.traverseAlg(t.B,{numMovesSoFar:e.numMovesSoFar+r.numLeavesInside});return{tokens:r.tokens.concat(i.tokens),numLeavesInside:r.numLeavesInside*2+i.numLeavesInside*2}}traversePause(t,e){return{tokens:[{leaf:t,idx:e.numMovesSoFar}],numLeavesInside:1}}traverseNewline(t,e){return{tokens:[],numLeavesInside:0}}traverseLineComment(t,e){return{tokens:[],numLeavesInside:0}}},is=he(rs),ns=class extends w{getDefaultValue(){return""}},ss=class extends v{derive(t){return ei(t.value)}},as=class extends Q{getDefaultValue(){return{selectionStart:0,selectionEnd:0,endChangedMostRecently:!1}}async derive(t,e){let{selectionStart:r,selectionEnd:i}=t,n=await e,a=t.selectionStart===n.selectionStart&&t.selectionEnd!==(await e).selectionEnd;return{selectionStart:r,selectionEnd:i,endChangedMostRecently:a}}},os=class extends v{derive(t){return t.selectionInfo.endChangedMostRecently?t.selectionInfo.selectionEnd:t.selectionInfo.selectionStart}},ls=class extends v{derive(t){return is(t.algWithIssues.alg,{numMovesSoFar:0}).tokens}},cs=class extends v{derive(t){function e(i){if(i===null)return null;let n;return t.targetChar<i.leaf[W]?n="before":t.targetChar===i.leaf[W]?n="start":t.targetChar<i.leaf[ce]?n="inside":t.targetChar===i.leaf[ce]?n="end":n="after",{leafInfo:i,where:n}}let r=null;for(let i of t.leafTokens){if(t.targetChar<i.leaf[W]&&r!==null)return e(r);if(t.targetChar<=i.leaf[ce])return e(i);r=i}return e(r)}},us=class{constructor(){s(this,"valueProp",new ns);s(this,"selectionProp",new as);s(this,"targetCharProp",new os({selectionInfo:this.selectionProp}));s(this,"algEditorAlgWithIssues",new ss({value:this.valueProp}));s(this,"leafTokensProp",new ls({algWithIssues:this.algEditorAlgWithIssues}));s(this,"leafToHighlight",new cs({leafTokens:this.leafTokensProp,targetChar:this.targetCharProp}))}},ds="//";function hs(t){try{return S.fromString(t)}catch{return null}}function si(t,e){let r=t.indexOf(e);return r===-1?[t,""]:[t.slice(0,r),t.slice(r)]}function fr(t){let e=[];for(let r of t.split(`
`)){let[i,n]=si(r,ds);i=i.replaceAll("\u2019","'"),e.push(i+n)}return e.join(`
`)}function ps(t,e){let{value:r}=t,{selectionStart:i,selectionEnd:n}=t,a=r.slice(0,i),l=r.slice(n);e=e.replaceAll(`\r
`,`
`);let c=a.match(/\/\/[^\n]*$/),d=r[i-1]==="/"&&e[0]==="/",u=c||d,g=e.match(/\/\/[^\n]*$/),p=e;if(u){let[R,oe]=si(e,`
`);p=R+fr(oe)}else p=fr(e);let z=!u&&i!==0&&![`
`," "].includes(p[0])&&![`
`," "].includes(r[i-1]),M=!g&&n!==r.length&&![`
`," "].includes(p.at(-1))&&![`
`," "].includes(r[n]);function D(R,oe){let Ue=R+p+oe,le=!!hs(a+Ue+l);return le&&(p=Ue),le}z&&M&&D(" "," ")||z&&D(" ","")||M&&D(""," "),ee?.execCommand("insertText",!1,p)||t.setRangeText(p,i,n,"end")}var ai=new E;ai.replaceSync(`
:host {
  width: 384px;
  display: grid;
}

.wrapper {
  /*overflow: hidden;
  resize: horizontal;*/

  background: var(--background, none);
  display: grid;
}

textarea, .carbon-copy {
  grid-area: 1 / 1 / 2 / 2;

  width: 100%;
  font-family: sans-serif;
  line-height: 1.2em;

  font-size: var(--font-size, inherit);
  font-family: var(--font-family, sans-serif);

  box-sizing: border-box;

  padding: var(--padding, 0.5em);
  /* Prevent horizontal growth. */
  overflow-x: hidden;
}

textarea {
  resize: none;
  background: none;
  z-index: 2;
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.25));
  overflow: hidden;
}

.carbon-copy {
  white-space: pre-wrap;
  word-wrap: break-word;
  color: transparent;
  user-select: none;
  pointer-events: none;

  z-index: 1;
}

.carbon-copy .highlight {
  background: var(--highlight-color, rgba(255, 128, 0, 0.5));
  padding: 0.1em 0.2em;
  margin: -0.1em -0.2em;
  border-radius: 0.2em;
}

.wrapper.issue-warning textarea,
.wrapper.valid-for-puzzle-warning textarea {
  outline: none;
  border: 1px solid rgba(200, 200, 0, 0.5);
  background: rgba(255, 255, 0, 0.1);
}

.wrapper.issue-error textarea,
.wrapper.valid-for-puzzle-error textarea {
  outline: none;
  border: 1px solid red;
  background: rgba(255, 0, 0, 0.1);
}
`);var _e="for-twisty-player",wr="placeholder",vr="twisty-player-prop",y,_,ne,B,se,ft,N,Z,U,Je,Pe,Rt,Ne,Pr,ms=(Pr=class extends P{constructor(e){super();h(this,U);s(this,"model",new us);h(this,y,document.createElement("textarea"));h(this,_,document.createElement("div"));h(this,ne,document.createElement("span"));h(this,B,document.createElement("span"));h(this,se,document.createElement("span"));h(this,ft,new Fe(this,"valid-for-puzzle-",["none","warning","error"]));h(this,N,null);h(this,Z);s(this,"debugNeverRequestTimestamp",!1);h(this,Pe,!1);h(this,Ne,null);o(this,_).classList.add("carbon-copy"),this.addElement(o(this,_)),o(this,y).rows=1,this.addElement(o(this,y)),o(this,ne).classList.add("prefix"),o(this,_).appendChild(o(this,ne)),o(this,B).classList.add("highlight"),o(this,_).appendChild(o(this,B)),o(this,se).classList.add("suffix"),o(this,_).appendChild(o(this,se)),o(this,y).placeholder="Alg",o(this,y).setAttribute("spellcheck","false"),this.addCSS(ai),o(this,y).addEventListener("input",()=>{f(this,Pe,!0),this.onInput()}),o(this,y).addEventListener("blur",()=>this.onBlur()),document.addEventListener("selectionchange",()=>this.onSelectionChange()),e?.twistyPlayer&&(this.twistyPlayer=e.twistyPlayer),f(this,Z,e?.twistyPlayerProp??"alg"),e?.twistyPlayerProp==="alg"&&this.model.leafToHighlight.addFreshListener(r=>{r&&this.highlightLeaf(r.leafInfo.leaf)})}connectedCallback(){o(this,y).addEventListener("paste",e=>{let r=e.clipboardData?.getData("text");r&&(ps(o(this,y),r),e.preventDefault(),this.onInput())})}set algString(e){o(this,y).value=e,this.onInput()}get algString(){return o(this,y).value}set placeholder(e){o(this,y).placeholder=e}onInput(){o(this,B).hidden=!0,this.highlightLeaf(null);let e=o(this,y).value.trimEnd();this.model.valueProp.set(e),o(this,U,Je)?.set(e)}async onSelectionChange(){if(document.activeElement!==this||this.shadow.activeElement!==o(this,y)||o(this,Z)!=="alg")return;let{selectionStart:e,selectionEnd:r}=o(this,y);this.model.selectionProp.set({selectionStart:e,selectionEnd:r})}async onBlur(){}setAlgIssueClassForPuzzle(e){o(this,ft).setValue(e)}highlightLeaf(e){if(e===null){o(this,ne).textContent="",o(this,B).textContent="",o(this,se).textContent=k(this,U,Rt).call(this,o(this,y).value);return}e!==o(this,Ne)&&(f(this,Ne,e),o(this,ne).textContent=o(this,y).value.slice(0,e[W]),o(this,B).textContent=o(this,y).value.slice(e[W],e[ce]),o(this,se).textContent=k(this,U,Rt).call(this,o(this,y).value.slice(e[ce])),o(this,B).hidden=!1)}get twistyPlayer(){return o(this,N)}set twistyPlayer(e){if(o(this,N)){console.warn("twisty-player reassignment/clearing is not supported");return}f(this,N,e),e&&((async()=>this.algString=o(this,U,Je)?(await o(this,U,Je).get()).alg.toString():"")(),o(this,Z)==="alg"&&(o(this,N)?.experimentalModel.puzzleAlg.addFreshListener(r=>{if(r.issues.errors.length===0){this.setAlgIssueClassForPuzzle(r.issues.warnings.length===0?"none":"warning");let i=r.alg,n=S.fromString(this.algString);i.isIdentical(n)||(this.algString=i.toString(),this.onInput())}else this.setAlgIssueClassForPuzzle("error")}),this.model.leafToHighlight.addFreshListener(async r=>{if(r===null)return;let[i,n]=await Promise.all([await e.experimentalModel.indexer.get(),await e.experimentalModel.timestampRequest.get()]);if(n==="auto"&&!o(this,Pe))return;let a=i.indexToMoveStartTimestamp(r.leafInfo.idx),l=i.moveDuration(r.leafInfo.idx),c;switch(r.where){case"before":{c=a;break}case"start":case"inside":{c=a+l/4;break}case"end":case"after":{c=a+l;break}default:throw console.log("invalid where"),new Error("Invalid where!")}this.debugNeverRequestTimestamp||e.experimentalModel.timestampRequest.set(c)}),e.experimentalModel.currentLeavesSimplified.addFreshListener(async r=>{let n=(await e.experimentalModel.indexer.get()).getAnimLeaf(r.patternIndex);this.highlightLeaf(n)})))}attributeChangedCallback(e,r,i){switch(e){case _e:{let n=document.getElementById(i);if(!n){console.warn(`${_e}= elem does not exist`);return}if(!(n instanceof Ve)){console.warn(`${_e}=is not a twisty-player`);return}this.twistyPlayer=n;return}case wr:{this.placeholder=i;return}case vr:{if(o(this,N))throw console.log("cannot set prop"),new Error("cannot set prop after twisty player");f(this,Z,i);return}}}static get observedAttributes(){return[_e,wr,vr]}},y=new WeakMap,_=new WeakMap,ne=new WeakMap,B=new WeakMap,se=new WeakMap,ft=new WeakMap,N=new WeakMap,Z=new WeakMap,U=new WeakSet,Je=function(){return o(this,N)===null?null:o(this,N).experimentalModel[o(this,Z)]},Pe=new WeakMap,Rt=function(e){return e.endsWith(`
`)?`${e} `:e},Ne=new WeakMap,Pr);b.define("twisty-alg-editor",ms);async function gs(t){return new Promise((e,r)=>{try{let i=document.getElementById(t);i&&e(i);let n=new MutationObserver(a=>{for(let l of a)l.attributeName==="id"&&l.target instanceof Element&&l.target.getAttribute("id")===t&&(e(l.target),n.disconnect())});n.observe(document.body,{attributeFilter:["id"],subtree:!0})}catch(i){r(i)}})}var oi=new E;oi.replaceSync(`
:host {
  display: inline;
  --comment-opacity: 0.4;
  --active-background-shade: rgba(66, 133, 244);
}

.wrapper {
  display: inline;
  --current-color: currentColor
}

a {
  color: currentColor;

  &:not(:hover) {
    text-decoration: none;
  }

  &:hover {
    background: color-mix(in oklab, currentColor 20%, transparent);
  }

  &:active {
    color: currentColor;
    animation: 1s linear flash;
  }
}

@keyframes flash {
  from { opacity: 0.5; }
  to { opacity: 1; }
}

twisty-alg-leaf-elem.twisty-alg-line-comment {
  opacity: var(--comment-opacity);
}

.current-move {
  background: color-mix(in oklab, var(--active-background-shade) 30%, transparent);
  margin-left: -0.1em;
  margin-right: -0.1em;
  padding-left: 0.1em;
  padding-right: 0.1em;
  border-radius: 0.1em;
}
`);var fs=.25,ge=class extends Tt{constructor(e,r,i,n,a,l){super();s(this,"algOrAlgNode");if(this.algOrAlgNode=n,this.classList.add(e),l){let c=this.appendChild(document.createElement("a"));c.href="#",c.textContent=r,c.addEventListener("click",d=>{d.preventDefault(),i.twistyAlgViewer.jumpToIndex(i.earliestMoveIndex,a)})}else this.appendChild(document.createElement("span")).textContent=r}pathToIndex(e){return[]}setCurrentMove(e){this.classList.toggle("current-move",e)}};b.define("twisty-alg-leaf-elem",ge);var fe=class extends Tt{constructor(e,r){super();s(this,"queue",[]);s(this,"algOrAlgNode");this.algOrAlgNode=r,this.classList.add(e)}addString(e){let r=document.createElement("span");r.textContent=e,this.queue.push(r)}addElem(e){return this.queue.push(e.element),e.moveCount}flushQueue(e=O.Forwards){for(let r of li(this.queue,e))this.append(r);this.queue=[]}pathToIndex(e){return[]}};b.define("twisty-alg-wrapper-elem",fe);function ws(t){return t===O.Forwards?O.Backwards:O.Forwards}function vs(t,e){return e<0?ws(t):t}function li(t,e){if(e===O.Forwards)return t;let r=Array.from(t);return r.reverse(),r}var ys=class extends Me{traverseAlg(t,e){let r=0,i=new fe("twisty-alg-alg",t),n=!0;for(let a of Ft(t.childAlgNodes(),e.direction))n||i.addString(" "),n=!1,a.as(Qe)?.experimentalNISSGrouping&&i.addString("^("),a.as(ue)?.experimentalNISSPlaceholder||(r+=i.addElem(this.traverseAlgNode(a,{earliestMoveIndex:e.earliestMoveIndex+r,twistyAlgViewer:e.twistyAlgViewer,direction:e.direction}))),a.as(Qe)?.experimentalNISSGrouping&&i.addString(")");return i.flushQueue(e.direction),{moveCount:r,element:i}}traverseGrouping(t,e){let r=t.experimentalAsSquare1Tuple(),i=vs(e.direction,t.amount),n=0,a=new fe("twisty-alg-grouping",t);return a.addString("("),r?(n+=a.addElem({moveCount:1,element:new ge("twisty-alg-move",r[0].amount.toString(),e,r[0],!0,!0)}),a.addString(", "),n+=a.addElem({moveCount:1,element:new ge("twisty-alg-move",r[1].amount.toString(),e,r[1],!0,!0)})):n+=a.addElem(this.traverseAlg(t.alg,{earliestMoveIndex:e.earliestMoveIndex+n,twistyAlgViewer:e.twistyAlgViewer,direction:i})),a.addString(`)${t.experimentalRepetitionSuffix}`),a.flushQueue(),{moveCount:n*Math.abs(t.amount),element:a}}traverseMove(t,e){let r=new ge("twisty-alg-move",t.toString(),e,t,!0,!0);return e.twistyAlgViewer.highlighter.addMove(t[W],r),{moveCount:1,element:r}}traverseCommutator(t,e){let r=0,i=new fe("twisty-alg-commutator",t);i.addString("["),i.flushQueue();let[n,a]=li([t.A,t.B],e.direction);return r+=i.addElem(this.traverseAlg(n,{earliestMoveIndex:e.earliestMoveIndex+r,twistyAlgViewer:e.twistyAlgViewer,direction:e.direction})),i.addString(", "),r+=i.addElem(this.traverseAlg(a,{earliestMoveIndex:e.earliestMoveIndex+r,twistyAlgViewer:e.twistyAlgViewer,direction:e.direction})),i.flushQueue(e.direction),i.addString("]"),i.flushQueue(),{moveCount:r*2,element:i}}traverseConjugate(t,e){let r=0,i=new fe("twisty-alg-conjugate",t);i.addString("[");let n=i.addElem(this.traverseAlg(t.A,{earliestMoveIndex:e.earliestMoveIndex+r,twistyAlgViewer:e.twistyAlgViewer,direction:e.direction}));return r+=n,i.addString(": "),r+=i.addElem(this.traverseAlg(t.B,{earliestMoveIndex:e.earliestMoveIndex+r,twistyAlgViewer:e.twistyAlgViewer,direction:e.direction})),i.addString("]"),i.flushQueue(),{moveCount:r+n,element:i}}traversePause(t,e){return t.experimentalNISSGrouping?this.traverseAlg(t.experimentalNISSGrouping.alg,e):{moveCount:1,element:new ge("twisty-alg-pause",".",e,t,!0,!0)}}traverseNewline(t,e){let r=new fe("twisty-alg-newline",t);return r.append(document.createElement("br")),{moveCount:0,element:r}}traverseLineComment(t,e){return{moveCount:0,element:new ge("twisty-alg-line-comment",`//${t.text}`,e,t,!1,!1)}}},Ms=he(ys),xs=class{constructor(){s(this,"moveCharIndexMap",new Map);s(this,"currentElem",null)}addMove(t,e){this.moveCharIndexMap.set(t,e)}set(t){let e=t?this.moveCharIndexMap.get(t[W])??null:null;this.currentElem!==e&&(this.currentElem?.setCurrentMove(!1),e?.setCurrentMove(!0),this.currentElem=e)}},Re,Oe,$,wt,ui,Nr,ci=(Nr=class extends P{constructor(e){super({mode:"open"});h(this,wt);s(this,"highlighter",new xs);h(this,Re);h(this,Oe);h(this,$,null);s(this,"lastClickTimestamp",null);this.addCSS(oi),e?.twistyPlayer&&(this.twistyPlayer=e?.twistyPlayer)}connectedCallback(){}setAlg(e){o(this,Oe)?.isIdentical(e)||(f(this,Re,Ms(e,{earliestMoveIndex:0,twistyAlgViewer:this,direction:O.Forwards}).element),f(this,Oe,e),this.contentWrapper.textContent="",this.contentWrapper.appendChild(o(this,Re)))}get twistyPlayer(){return o(this,$)}set twistyPlayer(e){k(this,wt,ui).call(this,e)}async jumpToIndex(e,r){let i=o(this,$);if(i){i.pause();let n=(async()=>{let a=await i.experimentalModel.indexer.get(),l=r?a.moveDuration(e)*fs:0;return a.indexToMoveStartTimestamp(e)+a.moveDuration(e)-l})();i.experimentalModel.timestampRequest.set(await n),this.lastClickTimestamp===await n?(i.play(),this.lastClickTimestamp=null):this.lastClickTimestamp=await n}}async attributeChangedCallback(e,r,i){if(e==="for"){let n=document.getElementById(i);if(n||console.info("for= elem does not exist, waiting for one"),await customElements.whenDefined("twisty-player"),n=await gs(i),!(n instanceof Ve)){console.warn("for= elem is not a twisty-player");return}this.twistyPlayer=n}}static get observedAttributes(){return["for"]}},Re=new WeakMap,Oe=new WeakMap,$=new WeakMap,wt=new WeakSet,ui=async function(e){if(o(this,$)){console.warn("twisty-player reassignment is not supported");return}if(e===null)throw new Error("clearing twistyPlayer is not supported");f(this,$,e),o(this,$).experimentalModel.alg.addFreshListener(r=>{this.setAlg(r.alg)}),e.experimentalModel.currentMoveInfo.addFreshListener(r=>{let i=r.currentMoves[0];if(i??(i=r.movesStarting[0]),i??(i=r.movesFinishing[0]),!i)this.highlighter.set(null);else{let n=i.move;this.highlighter.set(n)}}),e.experimentalModel.detailedTimelineInfo.addFreshListener(r=>{r.timestamp!==this.lastClickTimestamp&&(this.lastClickTimestamp=null)})},Nr);b.define("twisty-alg-viewer",ci);var Ke=new E;Ke.replaceSync(`
.wrapper {
  background: rgb(255, 245, 235);
  border: 1px solid rgba(0, 0, 0, 0.25);

  /* Workaround from https://stackoverflow.com/questions/40010597/how-do-i-apply-opacity-to-a-css-color-variable */
  --text-color: 0, 0, 0;
  --heading-background: 255, 230, 210;

  color: rgb(var(--text-color));
}

.setup-alg, twisty-alg-viewer {
  padding: 0.5em 1em;
}

.heading {
  background: rgba(var(--heading-background), 1);
  color: rgba(var(--text-color), 1);
  font-weight: bold;
  padding: 0.25em 0.5em;
  display: grid;
  grid-template-columns: auto 1fr;

  /* For the move count hover elems. */
  position: sticky;
}

.heading.title {
  background: rgb(255, 245, 235);
  font-size: 150%;
  white-space: pre-wrap;
}

.heading .move-count {
  font-weight: initial;
  text-align: right;
  color: rgba(var(--text-color), 0.4);
}

.wrapper.dark-mode .heading .move-count {
  color: rgba(var(--text-color), 0.7);
}

.heading a {
  text-decoration: none;
  color: inherit;
}

twisty-player {
  width: 100%;
  min-height: 128px;
  height: 288px;
  resize: vertical;
  overflow-y: hidden;
}

twisty-player + .heading {
  padding-top: 0.5em;
}

twisty-alg-viewer {
  display: inline-block;
}

.wrapper {
  container-type: inline-size;
}

.scrollable-region {
  border-top: 1px solid rgba(0, 0, 0, 0.25);
}

.scrollable-region {
  max-height: 18em;
  overflow-y: auto;
}

@container (min-width: 512px) {
  .responsive-wrapper {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  twisty-player {
    height: 320px
  }
  .scrollable-region {
    border-top: none;
    border-left: 1px solid rgba(0, 0, 0, 0.25);
    contain: strict;
    max-height: 100cqh;
  }
}

.wrapper:fullscreen,
.wrapper:fullscreen .responsive-wrapper {
  width: 100%;
  height: 100%;
}

.wrapper:fullscreen twisty-player,
.wrapper:fullscreen .scrollable-region {
  height: 50%;
}

@container (min-width: 512px) {
  .wrapper:fullscreen twisty-player,
  .wrapper:fullscreen .scrollable-region {
    height: 100%;
  }
}

/* TODO: dedup with Twizzle Editor */
.move-count > span:hover:before {
  background-color: rgba(var(--heading-background), 1);
  color: rgba(var(--text-color), 1);
  backdrop-filter: blur(4px);
  z-index: 100;
  position: absolute;
  padding: 0.5em;
  top: 1.5em;
  right: 0;
  content: attr(data-before);
  white-space: pre-wrap;
  text-align: left;
}

.move-count > span:hover {
  color: rgba(var(--text-color), 1);
  cursor: help;
}
`);var di=new E;di.replaceSync(`
.wrapper {
  background: white;
  --heading-background: 232, 239, 253
}

.wrapper.dark-mode {
  --text-color: 236, 236, 236;
  --heading-background: 29, 29, 29;
}

.scrollable-region {
  overflow-y: auto;
}

.wrapper.dark-mode {
  background: #262626;
  --text-color: 142, 142, 142;
  border-color: #FFFFFF44;
}

.wrapper.dark-mode .heading:not(.title) {
  background: #1d1d1d;
}

.heading.title {
  background: none;
}
`);function zs(t="",e=location.href){let r={alg:"alg","setup-alg":"experimental-setup-alg","setup-anchor":"experimental-setup-anchor",puzzle:"puzzle",stickering:"experimental-stickering","puzzle-description":"experimental-puzzle-description",title:"experimental-title","video-url":"experimental-video-url",competition:"experimental-competition-id"},i=new URL(e).searchParams,n={};for(let[a,l]of Object.entries(r)){let c=i.get(t+a);if(c!==null){let d=rt[l];n[d]=c}}return n}var Ze="outer block moves (e.g. R, Rw, or 4r)",$e="inner block moves (e.g. M or 2-5r)",yr={[T.OuterBlockTurnMetric]:`HTM = OBTM ("Outer Block Turn Metric"):
\u2022 ${$e} count as 2 turns
\u2022 ${Ze} count as 1 turn
\u2022 rotations (e.g. x) count as 0 turns`,[T.OuterBlockQuantumTurnMetric]:`QTM = OBQTM ("Outer Block Quantum Turn Metric"):
\u2022 ${$e} count as 2 turns per quantum (e.g. M2 counts as 4)
\u2022 ${Ze} count as 1 turn per quantum (e.g. R2 counts as 2)
\u2022 rotations (e.g. x) count as 0 turns`,[T.RangeBlockTurnMetric]:`STM = RBTM ("Range Block Turn Metric"):
\u2022 ${$e} count as 1 turn
\u2022 ${Ze} count as 1 turn
\u2022 rotations (e.g. x) count as 0 turns`,[T.RangeBlockQuantumTurnMetric]:`SQTM = RBQTM ("Range Block Quantum Turn Metric"):
\u2022 ${$e} count as 1 turn per quantum (e.g. M2 counts as 2)
\u2022 ${Ze} count as 1 turn per quantum (e.g. R2 counts as 2)
\u2022 rotations (e.g. x) count as 0 turns`,[T.ExecutionTurnMetric]:`ETM ("Execution Turn Metric"):
\u2022 all moves (including rotations) count as 1 turn`},Ts={[T.OuterBlockTurnMetric]:"OB",[T.OuterBlockQuantumTurnMetric]:"OBQ",[T.RangeBlockTurnMetric]:"RB",[T.RangeBlockQuantumTurnMetric]:"RBQ",[T.ExecutionTurnMetric]:"E"},q,Ot,vt,X,ae,je,et,Rr,Ss=(Rr=class extends P{constructor(e){super({mode:"open"});h(this,q);s(this,"twistyPlayer",null);s(this,"a",null);s(this,"options");h(this,vt);h(this,X);h(this,ae);h(this,je);this.options=e}async connectedCallback(){if(f(this,ae,this.addElement(document.createElement("div"))),o(this,ae).classList.add("responsive-wrapper"),this.options?.colorScheme==="dark"&&this.contentWrapper.classList.add("dark-mode"),this.addCSS(Ke),this.options?.cdnForumTweaks&&this.addCSS(di),this.a=this.querySelector("a"),!this.a)return;let e=zs("",this.a.href),r=this.a?.href,{hostname:i,pathname:n}=new URL(r);if(i!=="alpha.twizzle.net"){k(this,q,Ot).call(this);return}if(["/edit/","/explore/"].includes(n)){let a=n==="/explore/";if(e.puzzle&&!(e.puzzle in Ye)){let d=(await import("./puzzle-geometry-2IT2AHHF.js")).getPuzzleDescriptionString(e.puzzle);delete e.puzzle,e.experimentalPuzzleDescription=d}if(this.twistyPlayer=o(this,ae).appendChild(new Ve({background:this.options?.cdnForumTweaks?"checkered-transparent":"checkered",colorScheme:this.options?.colorScheme==="dark"?"dark":"light",...e,viewerLink:a?"experimental-twizzle-explorer":"auto"})),this.twistyPlayer.fullscreenElement=this.contentWrapper,e.experimentalTitle&&(this.twistyPlayer.experimentalTitle=e.experimentalTitle),f(this,X,o(this,ae).appendChild(document.createElement("div"))),o(this,X).classList.add("scrollable-region"),e.experimentalTitle&&k(this,q,et).call(this,e.experimentalTitle).classList.add("title"),e.experimentalSetupAlg){k(this,q,et).call(this,"Setup",async()=>(await this.twistyPlayer?.experimentalModel.setupAlg.get())?.alg.toString()??null);let d=o(this,X).appendChild(document.createElement("div"));d.classList.add("setup-alg"),d.textContent=new S(e.experimentalSetupAlg).toString()}let l=k(this,q,et).call(this,"Moves",async()=>(await this.twistyPlayer?.experimentalModel.alg.get())?.alg.toString()??null);f(this,je,l.appendChild(ks(this.twistyPlayer.experimentalModel))),o(this,je).classList.add("move-count"),o(this,X).appendChild(new ci({twistyPlayer:this.twistyPlayer})).part.add("twisty-alg-viewer")}else k(this,q,Ot).call(this)}},q=new WeakSet,Ot=function(){if(this.contentWrapper.textContent="",this.a){let r=this.contentWrapper.appendChild(document.createElement("span"));r.textContent="\u2757\uFE0F",r.title="Could not show a player for link",this.addElement(this.a)}this.removeCSS(Ke);let e=this.shadow.adoptedStyleSheets.indexOf(Ke);typeof e<"u"&&this.shadow.adoptedStyleSheets.splice(e,e+1),o(this,vt)?.remove()},vt=new WeakMap,X=new WeakMap,ae=new WeakMap,je=new WeakMap,et=function(e,r){let i=o(this,X).appendChild(document.createElement("div"));i.classList.add("heading");let n=i.appendChild(document.createElement("span"));if(n.textContent=e,r){n.textContent+=" ";let a=n.appendChild(document.createElement("a"));a.textContent="\u{1F4CB}",a.href="#",a.title="Copy to clipboard";async function l(c){a.textContent=c,await new Promise(d=>setTimeout(d,2e3)),a.textContent===c&&(a.textContent="\u{1F4CB}")}a.addEventListener("click",async c=>{c.preventDefault(),a.textContent="\u{1F4CB}\u2026";let d=await r();if(d)try{await navigator.clipboard.writeText(d),l("\u{1F4CB}\u2705")}catch(u){throw l("\u{1F4CB}\u274C"),u}else l("\u{1F4CB}\u274C")})}return i},Rr);b.define("twizzle-link",Ss);function ks(t,e=document.createElement("span")){async function r(){let[i,n]=await Promise.all([t.puzzleAlg.get(),t.puzzleLoader.get()]);if(i.issues.errors.length!==0){e.textContent="";return}let a=!0;function l(c){a?a=!1:e.append(")(");let d=e.appendChild(document.createElement("span")),u=Xt(n,c,i.alg);d.append(`${Ts[c]}: `);let g=d.appendChild(document.createElement("span"));g.textContent=u.toString(),g.classList.add("move-number"),d.setAttribute("data-before",yr[c]??""),d.setAttribute("title",yr[c]??"")}e.textContent="(",n.id==="3x3x3"?(l(T.OuterBlockTurnMetric),l(T.OuterBlockQuantumTurnMetric),l(T.RangeBlockTurnMetric)):n.pg&&(l(T.RangeBlockTurnMetric),l(T.RangeBlockQuantumTurnMetric)),l(T.ExecutionTurnMetric),e.append(")")}return t.puzzleAlg.addFreshListener(r),t.puzzleID.addFreshListener(r),e}export{S as Alg,Ve as TwistyPlayer,He as cube3x3x3,Jt as randomScrambleForEvent};
