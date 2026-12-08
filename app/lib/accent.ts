/** One turn of the accent wheel. hue-cycle.css declares the same duration. */
export const ACCENT_PERIOD_MS = 80_000

/**
 * Inline in <head>. Ties the wheel to the clock, so a reload, a new tab or the next
 * page shows the colour the last one did instead of starting again at orange.
 *
 * The delay gets the first paint about right. It is not exact, because the animation
 * starts when the stylesheet applies rather than when this runs, so on
 * `animationstart` the start time is set from the clock as well.
 */
export const accentScript = `(function(){
var P=${ACCENT_PERIOD_MS},d=-(Date.now()%P),root=document.documentElement;
root.style.setProperty('--accent-delay',d+'ms');
document.addEventListener('animationstart',function(e){
if(e.animationName!=='accent-wheel')return;
root.getAnimations().forEach(function(a){
if(a.animationName==='accent-wheel')a.startTime=-((performance.timeOrigin+d)%P)})})})()`
