// Real browser -> Spring session/CSRF -> authenticated simulated ESP32 -> PostgreSQL -> Python.
// No credentials or device tokens enter test output, screenshots, or traces.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const execute=promisify(execFile);
const base = process.env.PLANT_BASE_URL ?? 'http://127.0.0.1:18080';
const device = process.env.PLANT_DEVICE_URL;
assert.ok(device, 'Set PLANT_DEVICE_URL to the verified simulation device URL');
const status = await fetch(device+'/status', {headers:{'X-Device-Token':process.env.DEVICE_TOKEN}});
assert.equal(status.status,200);
const safety = await status.json();
assert.equal(safety.mode,'simulation'); assert.equal(safety.hardwareOutputEnabled,false);
const browser = await chromium.launch({headless:true, ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {})});
const context = await browser.newContext();
await context.addInitScript(() => {
    window.e2eScheduler = {maxDelayMs:0};
    let last=performance.now();
    setInterval(()=>{const now=performance.now(); window.e2eScheduler.maxDelayMs=Math.max(window.e2eScheduler.maxDelayMs,now-last-100);last=now;},100);
});
const page = await context.newPage();
const trace=[];
let phase='scenario';
const traced=new Map();
page.on('request', request=>{
    if(new URL(request.url()).pathname==='/movement' && request.method()==='POST') {
        const {command,sequence,steering}=request.postDataJSON();
        const event={phase,command,sequence,steering,at:performance.now()};
        traced.set(request,event); trace.push(event); if(trace.length>4096) trace.shift();
    }
});
page.on('response',response=>{const event=traced.get(response.request());if(event){event.status=response.status();event.elapsedMs=performance.now()-event.at;traced.delete(response.request());}});
page.on('requestfailed',request=>{const event=traced.get(request);if(event){event.failure=request.failure()?.errorText;traced.delete(request);}});
// Bound asynchronous route gates too, so a missing request cannot hang CI.
const deadlineTimer = setTimeout(() => { console.error('Browser scenario exceeded 120 seconds'); void browser.close(); }, 120000);
const errors=[]; page.on('pageerror',error=>errors.push(error.message));
const movement=[];
page.on('request',request=>{if(new URL(request.url()).pathname==='/movement' && request.method()==='POST') movement.push(request.postDataJSON());});
const text = selector => page.locator(selector).innerText();
async function contains(selector, expected) {
    try { await page.waitForFunction(([s,t])=>document.querySelector(s)?.textContent?.includes(t), [selector,expected], {timeout:10000}); }
    catch (error) { throw new Error(`${selector}: expected ${expected}; actual ${await page.locator(selector).textContent()}`, {cause:error}); }
}
async function ack(command, steering) {
    await page.waitForFunction(([command,steering]) => {
        const status = document.querySelector('#movementStatus')?.dataset;
        return status?.command === command && (!steering || status.steering === steering);
    }, [command,steering], {timeout:10000});
}
async function key(key, expected){await page.keyboard.down(key);await ack(expected);}
try {
    let csrfRequests=0;
    page.on('request',request=>{
        if(new URL(request.url()).pathname==='/csrf') csrfRequests++;
        assert.equal(request.headers()['x-device-token'],undefined);
    });
    let releaseCsrf;
    const csrfGate=new Promise(resolve=>{releaseCsrf=resolve;});
    await page.route('**/csrf',async route=>{await csrfGate;await route.continue();});
    const response=await page.goto(base+'/'); assert.equal(response.status(),200);
    assert.equal(await page.locator('#movementStatus').count(),0);
    await page.getByRole('button',{name:'Datos',exact:true}).waitFor();
    assert.equal(await page.locator('#SignIn, #SignOut, #authStatus').count(),0);
    assert.equal(await page.locator('#CaptureData').isEnabled(),true);
    console.log('E2E: First capture');
    // Datos owns capture; movement is mounted only after selecting its tab.
    assert.equal(movement.length,0);
    await page.locator('#CaptureData').click();
    await page.waitForFunction(()=>document.querySelector('#CaptureData').disabled);
    assert.equal(csrfRequests,1); assert.equal(movement.length,0);
    releaseCsrf();
    await page.waitForFunction(()=>!document.querySelector('#CaptureData').disabled);
    await page.unroute('**/csrf');
    await contains('#sensorStatus','Lecturas simuladas por software');
    await contains('#soilMoisture','45 %');
    assert.equal(await text('#humidity'),'60.0');
    assert.equal(await page.locator('.sensor-card').count(),4);
    assert.equal(csrfRequests,1);
    const cookie=(await context.cookies()).find(c=>c.name==='JSESSIONID');
    assert.equal(cookie.httpOnly,true); assert.equal(cookie.sameSite,'Strict');
    const noCsrf=await context.request.post(base+'/movement/session'); assert.equal(noCsrf.status(),403);
    console.log('E2E: Bootstrap creates');
    // Bootstrap creates no robot epoch or motion. Later actions reuse its CSRF promise.
    assert.equal(csrfRequests,1);
    await page.getByRole('button',{name:'Movimiento',exact:true}).click();
    await page.locator('#movementStatus[data-state=IDLE]').waitFor();
    const movementBounds = () => page.locator('.direction-pad button, #movementStatus').evaluateAll(controls =>
        controls.map(control => control.getBoundingClientRect().toJSON()));
    const idleBounds = await movementBounds();
    await key('w','FORWARD'); await page.keyboard.down('a');
    await ack('FORWARD','LEFT');
    assert.deepEqual(await movementBounds(),idleBounds,'Turning must not displace driving controls or the status badge');
    await page.keyboard.up('a'); await ack('FORWARD','CENTER');
    await page.keyboard.up('w'); await ack('STOP');
    assert.deepEqual(await movementBounds(),idleBounds,'STOP must not displace driving controls or the status badge');
    for (const [letter,command] of [['s','BACKWARD'],['d','RIGHT']]) {
        await key(letter,command); await page.keyboard.up(letter); await ack('STOP');
    }
    for (const [drive, command] of [['w','FORWARD'],['s','BACKWARD']]) {
      for (const [turn, steering] of [['a','LEFT'],['d','RIGHT']]) {
        await key(drive,command); await page.keyboard.down(turn);
        await ack(command,steering);
        await page.keyboard.up(turn); await ack(command,'CENTER');
        await page.keyboard.up(drive); await ack('STOP');
      }
    }
    // Real sensor simulator -> Spring -> confirmed servo state, with a brief CENTER keypress.
    await page.keyboard.down('e'); await contains('.servo-reading','Girando +');
    await page.waitForTimeout(180);
    await page.keyboard.up('e'); await contains('.servo-reading','Detenido');
    await page.keyboard.down('r'); await page.keyboard.up('r');
    await contains('.servo-reading','100°'); await contains('.servo-reading','Detenido');
    await page.keyboard.down('q'); await contains('.servo-reading','Girando −');
    await page.getByRole('button',{name:'Datos',exact:true}).click(); await page.keyboard.up('q');
    await page.getByRole('button',{name:'Movimiento',exact:true}).click();
    await contains('.servo-reading','Detenido');
    // Exercise STOP while a key is held, then ensure release cannot restart movement.
    await key('w','FORWARD'); await page.locator('#StopMovement').click();
    await ack('STOP'); await page.keyboard.up('w');
    console.log('E2E: Repeated keydown');
    // Repeated keydown while physically held must not restart after emergency STOP.
    const stoppedCount=movement.length;
    await page.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'w',repeat:true,bubbles:true})));
    await page.waitForTimeout(350); assert.equal(movement.length,stoppedCount);
    console.log('E2E: Heartbeats keep');
    // Heartbeats keep a held direction alive past the firmware watchdog window.
    phase='heartbeat';
    await key('w','FORWARD'); await page.waitForTimeout(3200);
    const renewals=trace.filter(r=>r.phase==='heartbeat' && r.command==='FORWARD');
    const gaps=renewals.slice(1).map((event,index)=>event.at-renewals[index].at);
    const scheduler=await page.evaluate(()=>window.e2eScheduler);
    console.log('Heartbeat evidence',JSON.stringify({acknowledged:renewals.filter(r=>r.status===200).length,maxGapMs:Math.max(0,...gaps),scheduler}));
    assert.ok(renewals.filter(r=>r.status===200).length>=10,'At least ten ACKed renewals in this hold, excluding previous movements');
    assert.ok(renewals.every(r=>!r.failure && (!r.status || r.status===200)),'Heartbeat failure must not be hidden until key release');
    assert.ok(Math.max(0,...gaps)<1500,'Heartbeat scheduling exceeded the independent watchdog');
    await page.keyboard.up('w'); await ack('STOP');
    phase='scenario';
    if (process.env.PLANT_TEST_RENDERER_STALL === '1') {
        // Deterministic CPU starvation of the renderer, not a longer device timeout.
        await key('w','FORWARD');
        await page.evaluate(()=>{const end=performance.now()+2200;while(performance.now()<end) {/* deliberate test stall */}});
        await contains('.movement .control-error','STOP unconfirmed');
        const stopped=await (await fetch(device+'/status',{headers:{'X-Device-Token':process.env.DEVICE_TOKEN}})).json();
        assert.equal(stopped.command,'STOP'); assert.equal(stopped.controlActive,false);
        const count=movement.length;
        await page.waitForTimeout(350); assert.equal(movement.length,count,'Renderer recovery must not resume motion');
        await page.keyboard.up('w');
        console.log('PASS renderer stall: independent watchdog STOP; no automatic resume');
    }
    console.log('E2E: Browser blur');
    // Browser blur clears held keys; restoring focus does not restart.
    await key('a','LEFT'); await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await ack('STOP');
    const blurCount=movement.length; await page.waitForTimeout(350); assert.equal(movement.length,blurCount);
    await page.keyboard.up('a');
    await key('w','FORWARD');
    // An editable dashboard field must stop control and ignore WASD typing.
    await page.evaluate(()=>{const input=document.createElement('input');input.id='test-text-field';document.body.append(input);input.focus();});
    await ack('STOP');
    const count=movement.length; await page.locator('#test-text-field').pressSequentially('wasd');
    assert.equal(movement.length,count); await page.locator('#test-text-field').evaluate(el=>el.remove());
    console.log('E2E: Delay a real');
    // Delay a real acquisition response until after release; only STOP may follow it.
    let releaseAcquisition, acquisitionArrived;
    const arrival=new Promise(resolve=>{acquisitionArrived=resolve;});
    const gate=new Promise(resolve=>{releaseAcquisition=resolve;});
    await page.route('**/movement/session',async route=>{
        const response=await route.fetch(); acquisitionArrived(); await gate; await route.fulfill({response});
    });
    const acquireCount=movement.length;
    await page.keyboard.down('w'); await arrival; await page.keyboard.up('w');
    releaseAcquisition(); await ack('STOP');
    assert.deepEqual(movement.slice(acquireCount).map(r=>r.command),['STOP']);
    await page.unroute('**/movement/session');
    console.log('E2E: Hold FORWARD');
    // Hold FORWARD before forwarding to Spring so STOP wins the race and FORWARD gets 409.
    let releaseMove, moveArrived;
    const moveArrival=new Promise(resolve=>{moveArrived=resolve;});
    const moveGate=new Promise(resolve=>{releaseMove=resolve;});
    await page.route('**/movement',async route=>{
        if(route.request().postDataJSON().command==='FORWARD'){moveArrived();await moveGate;}
        await route.continue();
    });
    await page.keyboard.down('w'); await moveArrival; await page.keyboard.up('w');
    await ack('STOP');
    const rejected=page.waitForResponse(r=>new URL(r.url()).pathname==='/movement' && r.status()===409);
    releaseMove();await rejected;await page.waitForTimeout(100);
    assert.equal(await page.locator('#movementStatus').getAttribute('data-command'),'STOP');
    await page.unroute('**/movement');
    console.log('E2E: Genuine short');
    // Genuine short presses through the complete stack, followed by fresh actions.
    for(const letter of ['w','a','s','d']){
        await page.keyboard.down(letter);await page.waitForTimeout(50);await page.keyboard.up(letter);
        await ack('STOP');
    }
    console.log('E2E: All editable');
    // All editable targets ignore robot keys; entering them also cancels movement.
    for(const tag of ['textarea','div']){
        await page.evaluate(tag=>{const el=document.createElement(tag);el.id='editable-test';if(tag==='div')el.contentEditable='true';document.body.append(el);el.focus();},tag);
        const before=movement.length;await page.locator('#editable-test').pressSequentially('wasd');
        assert.equal(movement.length,before);await page.locator('#editable-test').evaluate(el=>el.remove());
    }
    await key('w','FORWARD');
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
    await ack('STOP');
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await page.keyboard.up('w');
    await page.getByRole('button',{name:'Datos',exact:true}).click();
    const captureResponse=page.waitForResponse(r=>new URL(r.url()).pathname==='/sensors/capture');
    await page.locator('#CaptureData').click();
    assert.match(await text('#CaptureData'),/Capturando…/);
    const capture=await (await captureResponse).json();
    assert.equal(capture.predictionModel,'synthetic-five-crops-v2');
    assert.ok(['frijol','tomate','sandía','melón','lechuga'].includes(capture.prediction));
    assert.equal(capture.predictionStatus,'SUCCEEDED'); assert.equal(capture.simulated,true); assert.ok(capture.id);
    await contains('#sensorStatus','Lecturas simuladas por software');
    await contains('#soilMoisture','45 %');
    assert.equal(await text('#humidity'),'60.0');
    assert.equal(await page.locator('.sensor-card').count(),4);
    await contains('#prediction',capture.prediction.charAt(0).toUpperCase()+capture.prediction.slice(1));
    const latest=await (await context.request.get(base+'/sensors')).json();
    assert.equal(latest.id,capture.id); assert.equal(latest.prediction,capture.prediction);
    await page.reload(); await contains('#prediction',capture.prediction.charAt(0).toUpperCase()+capture.prediction.slice(1));
    // Explicit UI fixture for mixed physical/demo provenance; no claim of hardware measurement.
    await page.route('**/sensors/capture', route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...capture,temperatureSource:'dht11',humiditySource:'dht11',phSource:'potentiometer'})}));
    await page.locator('#CaptureData').click();
    await contains('#sensorStatus','pH simulado con potenciómetro');
    assert.equal(capture.temperatureSource,'software');
    await page.waitForFunction(()=>!document.querySelector('#CaptureData').disabled);
    await page.unroute('**/sensors/capture');
    // Failure rendering uses a deliberately failed transport; successful paths above are unmocked.
    await page.route('**/sensors/capture',route=>route.fulfill({status:504,contentType:'application/problem+json',body:'{"status":504}'}));
    await page.locator('#CaptureData').click(); await contains('#sensorStatus','Device timed out');
    await contains('#prediction','Sin nueva recomendación');
    await page.waitForFunction(()=>!document.querySelector('#CaptureData').disabled);
    await page.unroute('**/sensors/capture');
    await page.getByRole('button',{name:'Movimiento',exact:true}).click();
    await page.route('**/movement/session',route=>route.fulfill({status:502,contentType:'application/problem+json',body:'{"status":502}'}));
    await page.keyboard.down('w'); await contains('.movement .control-error','Device unreachable');
    const failureCount=movement.length; await page.waitForTimeout(400); assert.equal(movement.length,failureCount);
    await page.keyboard.up('w'); await page.unroute('**/movement/session');
    // A movement transport failure clears held keys and must survive the cleanup STOP ack.
    await page.route('**/movement',route=>route.request().postDataJSON().command==='FORWARD'
        ? route.abort('failed') : route.continue());
    await page.keyboard.down('w'); await contains('.movement .control-error','Connection lost');
    await ack('STOP');
    const failedMovementCount=movement.length;
    await page.keyboard.down('w');await page.waitForTimeout(350);
    assert.equal(movement.length,failedMovementCount);
    await page.keyboard.up('w');await page.unroute('**/movement');
    await key('a','LEFT');await page.keyboard.up('a');await ack('STOP');
    await page.getByRole('button',{name:'Datos',exact:true}).click();
    assert.equal(await page.locator('#CaptureData').isEnabled(),true);
    assert.deepEqual(errors,[]);
    console.log('E2E: A missing calibration');
    // A missing calibration must not replace the other measurements.
    await page.route('**/sensors/capture', async route => {
        const response = await route.fetch();
        const data = await response.json();
        await route.fulfill({response, json:{...data,soilMoisture:null,soilStatus:'calibration-pending',soilMoistureSource:'resistive-analog',prediction:null,predictionStatus:'PENDING',predictionModel:null}});
    });
    await page.locator('#CaptureData').click();
    await contains('#soilMoisture','Calibración pendiente');
    await contains('#prediction','Recomendación pendiente');
    assert.equal(await text('#humidity'),'60.0');
    await page.unroute('**/sensors/capture');
    console.log('E2E: Domain-abstention');
    // Domain-abstention UI fixture; backend/real-Python behavior is exercised by smoke-docker.py.
    await page.route('**/sensors/capture',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...capture,ph:9.1,soilMoisture:58,prediction:null,predictionStatus:'OUT_OF_DOMAIN',predictionError:'ml-out-of-domain'})}));
    await page.locator('#CaptureData').click();
    await contains('#prediction','Fuera del rango del modelo');
    assert.equal(await text('#ph'),'9.10');
    await page.waitForFunction(()=>!document.querySelector('#CaptureData').disabled);
    await page.unroute('**/sensors/capture');
    console.log('E2E: A delayed initial');
    // A delayed initial GET cannot overwrite a newer capture.
    let releaseLatest, latestArrived;
    const latestGate=new Promise(resolve=>{releaseLatest=resolve;});
    const latestArrival=new Promise(resolve=>{latestArrived=resolve;});
    await page.route('**/sensors',async route=>{
        latestArrived(); await latestGate;
        await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...capture,ph:1,prediction:'frijol'})});
    });
    await page.reload(); await latestArrival;
    await page.locator('#CaptureData').click();
    await contains('#prediction',capture.prediction.charAt(0).toUpperCase()+capture.prediction.slice(1));
    releaseLatest(); await page.waitForTimeout(100);
    assert.equal(await text('#ph'),'6.50');
    await page.unroute('**/sensors');
    console.log('E2E: Dashboard screenshots');
    // Dashboard screenshots contain no secret fields.
    if(process.env.PLANT_SCREENSHOT_DIR){
        mkdirSync(process.env.PLANT_SCREENSHOT_DIR,{recursive:true});
        await page.setViewportSize({width:1440,height:1100});
        await page.screenshot({path:process.env.PLANT_SCREENSHOT_DIR+'/dashboard.png',fullPage:true});
        await page.setViewportSize({width:390,height:844});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No mobile horizontal overflow');
        await page.screenshot({path:process.env.PLANT_SCREENSHOT_DIR+'/dashboard-mobile.png',fullPage:true});
        await page.setViewportSize({width:1280,height:900});
    }
    // Pointer/touch-style press and cancellation use the same safe controller.
    await page.getByRole('button',{name:'Movimiento',exact:true}).click();
    const forward=page.getByRole('button',{name:'Adelante',exact:true});
    await forward.scrollIntoViewIfNeeded();
    const box=await forward.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();await ack('FORWARD');
    await page.mouse.up();await ack('STOP');
    if(process.env.PLANT_TEST_BROKER) {
        const broker=process.env.PLANT_TEST_BROKER;
        assert.match(broker,/^plant-browser-mqtt-[0-9a-f]{8}$/);
        await key('w','FORWARD');
        await execute('docker',['stop',broker]);
        await contains('.movement .control-error','Connection lost');
        const deadline=performance.now()+2000;
        let state;
        do {
            state=await (await fetch(device+'/status',{headers:{'X-Device-Token':process.env.DEVICE_TOKEN}})).json();
            if(!state.controlActive && state.command==='STOP') break;
            await new Promise(resolve=>setTimeout(resolve,25));
        } while(performance.now()<deadline);
        assert.equal(state.controlActive,false); assert.equal(state.command,'STOP');
        const before=movement.length;
        await execute('docker',['start',broker]);
        let ready=false;
        const reconnectDeadline=performance.now()+10000;
        while(performance.now()<reconnectDeadline) {
            if((await context.request.get(base+'/sensor-servo')).status()===200) {ready=true;break;}
            await new Promise(resolve=>setTimeout(resolve,100));
        }
        assert.ok(ready,'Broker and device presence must recover');
        await page.waitForTimeout(350); assert.equal(movement.length,before,'Reconnect must not replay motion');
        await page.keyboard.up('w');
        await key('a','LEFT'); await page.keyboard.up('a'); await ack('STOP');
        console.log('PASS broker outage/restart: watchdog STOP, fresh presence, no automatic resume');
    }
    await key('w','FORWARD');
    const wifi=online=>fetch(device+'/simulation/wifi',{method:'POST',headers:{'X-Device-Token':process.env.DEVICE_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({online})});
    assert.equal((await wifi(false)).status,200);
    await contains('.movement .control-error','Connection lost');
    const disconnected=await (await fetch(device+'/status',{headers:{'X-Device-Token':process.env.DEVICE_TOKEN}})).json();
    assert.equal(disconnected.command,'STOP'); assert.equal(disconnected.controlActive,false);
    await page.waitForTimeout(350);
    const disconnectedCount=movement.length;
    assert.equal((await wifi(true)).status,200);
    await page.waitForTimeout(1250);
    assert.equal(movement.length,disconnectedCount,'Wi-Fi recovery must not resume held movement');
    await page.keyboard.up('w');
    await key('a','LEFT'); await page.keyboard.up('a'); await ack('STOP');
    console.log('PASS simulated Wi-Fi loss/recovery: STOP and fresh explicit control');
    console.log('E2E: Actual page abandonment');
    // Actual page abandonment must deliver a keepalive STOP and never reacquire.
    await key('w','FORWARD');
    const leavingAt=performance.now();
    await page.goto('about:blank');
    // Chromium may discard the page's response event after navigation. Verify the
    // device directly before its 1500 ms watchdog could hide a lost keepalive.
    const deadline=leavingAt+750;
    let stopped;
    do {
        stopped=await (await fetch(device+'/status',{headers:{'X-Device-Token':process.env.DEVICE_TOKEN}})).json();
        if(stopped.command==='STOP' && !stopped.controlActive) break;
        await new Promise(resolve=>setTimeout(resolve,20));
    } while(performance.now()<deadline);
    assert.equal(stopped.command,'STOP');assert.equal(stopped.controlActive,false);
    assert.ok(performance.now()-leavingAt<750,'STOP must reach the device before watchdog expiration');
    console.log('PASS browser E2E: anonymous dashboard, CSRF, cookies, WASD, priority/release, STOP, heartbeats, blur, typing guard, capture, real ML, persisted reload, errors');
} catch(error) {
    console.error('E2E diagnostic',JSON.stringify({trace:trace.slice(-35),scheduler:await page.evaluate(()=>window.e2eScheduler).catch(()=>null)}));
    throw error;
} finally { clearTimeout(deadlineTimer); await context.close(); await browser.close(); }
