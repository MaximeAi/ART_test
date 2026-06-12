
let organisms = [];
let spores = [];
let ripples = [];

let holdStart = 0;
let lastBirth = 0;
let pointerWasDown = false;

const CFG = {
  organismCount: 28,
  sporeCount: 150,
  maxOrganisms: 60,
  holdBirthDelay: 520,
  birthInterval: 460,
  interactionRadius: 170,
  bgAlpha: 28
};

function setup() {
  createCanvas(windowWidth, windowHeight);
  pixelDensity(min(2, displayDensity()));
  colorMode(HSB, 360, 100, 100, 100);
  noStroke();

  for (let i = 0; i < CFG.organismCount; i++) {
    organisms.push(new Organism(random(width), random(height), random(18, 54)));
  }

  for (let i = 0; i < CFG.sporeCount; i++) {
    spores.push(new Spore());
  }
}

function draw() {
  drawWater();

  let p = getPointer();
  let down = isPointerDown();

  if (down && !pointerWasDown) {
    holdStart = millis();
    lastBirth = millis();
    ripples.push(new Ripple(p.x, p.y));
  }

  if (down && millis() - holdStart > CFG.holdBirthDelay && millis() - lastBirth > CFG.birthInterval) {
    birthAt(p.x + random(-32, 32), p.y + random(-32, 32));
    lastBirth = millis();
  }

  for (let s of spores) {
    s.update(p, down);
    s.show();
  }

  for (let i = ripples.length - 1; i >= 0; i--) {
    ripples[i].update();
    ripples[i].show();
    if (ripples[i].dead()) ripples.splice(i, 1);
  }

  for (let i = organisms.length - 1; i >= 0; i--) {
    let o = organisms[i];
    o.update(p, down, ripples);
    o.show();
    if (o.dead()) {
      createDeathDust(o.pos.x, o.pos.y, o.baseSize);
      organisms.splice(i, 1);
    }
  }

  pointerWasDown = down;
}

function drawWater() {
  blendMode(BLEND);
  background(225, 45, 4, CFG.bgAlpha);

  push();
  noFill();
  strokeWeight(1);
  for (let i = 0; i < 16; i++) {
    let y = height * (i / 15);
    let hue = 185 + sin(frameCount * 0.005 + i) * 18;
    stroke(hue, 45, 35, 7);
    beginShape();
    for (let x = -40; x <= width + 40; x += 30) {
      let n = noise(x * 0.003, i * 0.25, frameCount * 0.004);
      let yy = y + map(n, 0, 1, -45, 45);
      curveVertex(x, yy);
    }
    endShape();
  }
  pop();
}

function birthAt(x, y) {
  if (organisms.length >= CFG.maxOrganisms) return;
  organisms.push(new Organism(constrain(x, 0, width), constrain(y, 0, height), random(12, 26), true));
  ripples.push(new Ripple(x, y, 70));
}

function createDeathDust(x, y, amount) {
  for (let i = 0; i < min(18, amount); i++) {
    spores.push(new Spore(x, y, true));
  }
  while (spores.length > 260) spores.shift();
}

function getPointer() {
  if (touches.length > 0) return createVector(touches[0].x, touches[0].y);
  return createVector(mouseX, mouseY);
}

function isPointerDown() {
  return touches.length > 0 || mouseIsPressed;
}

function touchStarted() { return false; }
function touchMoved() { return false; }
function touchEnded() { return false; }

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

class Organism {
  constructor(x, y, size, newborn = false) {
    this.pos = createVector(x, y);
    this.vel = p5.Vector.random2D().mult(random(0.12, 0.55));
    this.acc = createVector(0, 0);
    this.baseSize = size;
    this.currentSize = newborn ? 1 : size;
    this.targetSize = size;
    this.energy = newborn ? 0.85 : random(0.35, 0.9);
    this.age = 0;
    this.lifeSpan = random(2200, 5200);
    this.phase = random(TAU);
    this.hue = random([175, 190, 205, 270, 310]) + random(-12, 12);
    this.tendrils = int(random(5, 11));
    this.seed = random(1000);
  }

  update(pointer, down, ripples) {
    this.age++;

    let d = dist(pointer.x, pointer.y, this.pos.x, this.pos.y);
    let influence = d < CFG.interactionRadius ? map(d, 0, CFG.interactionRadius, 1, 0) : 0;

    if (influence > 0) {
      let toP = p5.Vector.sub(pointer, this.pos).normalize().mult(0.025 * influence);
      this.acc.add(toP);
      this.energy = min(1.4, this.energy + 0.006 * influence);
    } else {
      this.energy = max(0.18, this.energy - 0.00035);
    }

    for (let r of ripples) {
      let rd = dist(this.pos.x, this.pos.y, r.x, r.y);
      let band = abs(rd - r.radius);
      if (band < 24) {
        let away = p5.Vector.sub(this.pos, createVector(r.x, r.y)).normalize();
        away.mult(map(band, 0, 24, 0.28, 0));
        this.acc.add(away);
      }
    }

    let angle = noise(this.seed, this.age * 0.006) * TAU * 2;
    this.acc.add(p5.Vector.fromAngle(angle).mult(0.012));

    this.vel.add(this.acc);
    this.vel.limit(1.25 + influence * 1.8);
    this.vel.mult(0.985);
    this.pos.add(this.vel);
    this.acc.mult(0);

    this.wrap();

    let pulseSpeed = 0.025 + this.energy * 0.05 + influence * 0.11;
    let pulse = sin(frameCount * pulseSpeed + this.phase);
    this.targetSize = this.baseSize * (1 + pulse * (0.06 + influence * 0.16));
    this.currentSize = lerp(this.currentSize, this.targetSize, 0.055);

    if (this.age > this.lifeSpan && random() < 0.004) {
      this.energy -= 0.004;
      this.baseSize *= 0.998;
    }
  }

  wrap() {
    let m = 80;
    if (this.pos.x < -m) this.pos.x = width + m;
    if (this.pos.x > width + m) this.pos.x = -m;
    if (this.pos.y < -m) this.pos.y = height + m;
    if (this.pos.y > height + m) this.pos.y = -m;
  }

  show() {
    push();
    translate(this.pos.x, this.pos.y);

    let r = this.currentSize;
    let alpha = map(this.energy, 0, 1.4, 30, 85, true);

    drawGlow(0, 0, r * 2.6, this.hue, 55, 65, alpha * 0.38);

    noFill();
    for (let k = 0; k < this.tendrils; k++) {
      let a = (TAU / this.tendrils) * k + this.phase + sin(frameCount * 0.01 + k) * 0.35;
      let len = r * randomStable(this.seed + k, 0.85, 1.55);
      stroke(this.hue + 25, 40, 85, 16);
      strokeWeight(0.75);
      beginShape();
      for (let t = 0; t <= 1; t += 0.25) {
        let wave = sin(frameCount * 0.025 + k * 3 + t * 5) * r * 0.15;
        let x = cos(a) * len * t + cos(a + HALF_PI) * wave;
        let y = sin(a) * len * t + sin(a + HALF_PI) * wave;
        curveVertex(x, y);
      }
      endShape();
    }

    drawGlow(0, 0, r * 1.25, this.hue, 65, 90, alpha);

    fill(this.hue + 35, 45, 100, 80);
    circle(0, 0, r * 0.24 + sin(frameCount * 0.05 + this.phase) * r * 0.03);

    noFill();
    stroke(this.hue, 22, 100, 38);
    strokeWeight(1);
    circle(0, 0, r * 1.15);

    pop();
  }

  dead() {
    return this.energy < 0.08 || this.baseSize < 5;
  }
}

class Spore {
  constructor(x = random(width), y = random(height), burst = false) {
    this.pos = createVector(x, y);
    this.vel = burst ? p5.Vector.random2D().mult(random(0.4, 2.5)) : p5.Vector.random2D().mult(random(0.04, 0.25));
    this.size = burst ? random(1.2, 3) : random(0.6, 2.2);
    this.hue = random(175, 220);
    this.life = burst ? random(90, 180) : 999999;
    this.seed = random(9999);
  }

  update(pointer, down) {
    let n = noise(this.pos.x * 0.004, this.pos.y * 0.004, frameCount * 0.004 + this.seed);
    let a = n * TAU * 2;
    this.vel.add(p5.Vector.fromAngle(a).mult(0.01));

    if (down) {
      let d = dist(pointer.x, pointer.y, this.pos.x, this.pos.y);
      if (d < 120) {
        let away = p5.Vector.sub(this.pos, pointer).normalize().mult(map(d, 0, 120, 0.12, 0));
        this.vel.add(away);
      }
    }

    this.vel.limit(0.8);
    this.vel.mult(0.992);
    this.pos.add(this.vel);

    if (this.pos.x < 0) this.pos.x = width;
    if (this.pos.x > width) this.pos.x = 0;
    if (this.pos.y < 0) this.pos.y = height;
    if (this.pos.y > height) this.pos.y = 0;

    this.life--;
  }

  show() {
    let a = this.life < 999999 ? map(this.life, 0, 180, 0, 35, true) : 24;
    fill(this.hue, 40, 95, a);
    circle(this.pos.x, this.pos.y, this.size);
  }
}

class Ripple {
  constructor(x, y, maxR = 260) {
    this.x = x;
    this.y = y;
    this.radius = 4;
    this.maxR = maxR;
    this.life = 100;
  }

  update() {
    this.radius += 5.2;
    this.life -= 2.8;
  }

  show() {
    noFill();
    stroke(190, 55, 90, this.life * 0.55);
    strokeWeight(1);
    circle(this.x, this.y, this.radius);
    stroke(210, 20, 100, this.life * 0.22);
    circle(this.x, this.y, this.radius * 0.72);
  }

  dead() {
    return this.life <= 0 || this.radius > this.maxR;
  }
}

function drawGlow(x, y, r, h, s, b, a) {
  const ctx = drawingContext;
  const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0.0, hsbaString(h, s * 0.25, 100, a));
  grad.addColorStop(0.28, hsbaString(h, s, b, a * 0.55));
  grad.addColorStop(1.0, hsbaString(h, s, b, 0));
  ctx.fillStyle = grad;
  noStroke();
  circle(x, y, r * 2);
}

function hsbaString(h, s, b, a) {
  let c = color((h % 360 + 360) % 360, s, b, a);
  let levels = c.levels;
  return `rgba(${levels[0]},${levels[1]},${levels[2]},${levels[3] / 255})`;
}

function randomStable(seed, minV, maxV) {
  let v = sin(seed * 12.9898) * 43758.5453;
  return map(v - floor(v), 0, 1, minV, maxV);
}
