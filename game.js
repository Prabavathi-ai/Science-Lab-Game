
"use strict";

// ======================================
// G0378 SCIENCE LAB - FINAL GAME
// ======================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const dashboard = document.getElementById("dashboard");
const gameScreen = document.getElementById("gameScreen");
const tutorialScreen = document.getElementById("tutorialScreen");
const resultScreen = document.getElementById("resultScreen");

// ======================================
// LEVELS
// ======================================

const levels = [
  {
    name: "Basic Mixing",
    icon: "💧",
    difficulty: "EASY",
    description: "Collect water and blue solution. Mix them and reach the target.",
    time: 60,
    recipes: [["Water", "Blue Solution"]],
    hazards: 0
  },
  {
    name: "Color Chemistry",
    icon: "🌈",
    difficulty: "EASY",
    description: "Combine red and yellow solutions to create an orange mixture.",
    time: 65,
    recipes: [["Red Solution", "Yellow Solution"]],
    hazards: 1
  },
  {
    name: "Moving Hazards",
    icon: "⚡",
    difficulty: "MEDIUM",
    description: "Collect water and green solution while avoiding moving hazards.",
    time: 70,
    recipes: [["Water", "Green Solution"]],
    hazards: 2
  },
  {
    name: "Dual Targets",
    icon: "🎯",
    difficulty: "MEDIUM",
    description: "Complete two different experiments and reach both targets.",
    time: 90,
    recipes: [
      ["Blue Solution", "Yellow Solution"],
      ["Red Solution", "Water"]
    ],
    hazards: 2
  },
  {
    name: "Master Scientist",
    icon: "🏆",
    difficulty: "HARD",
    description: "Complete three experiments while avoiding laboratory hazards.",
    time: 110,
    recipes: [
      ["Water", "Blue Solution"],
      ["Red Solution", "Yellow Solution"],
      ["Blue Solution", "Red Solution"]
    ],
    hazards: 3
  }
];

// ======================================
// MATERIALS AND COMBINATIONS
// ======================================

const materialInfo = {
  "Water": { emoji: "💧", color: "#39baff" },
  "Blue Solution": { emoji: "🔵", color: "#4386ff" },
  "Red Solution": { emoji: "🔴", color: "#ff6262" },
  "Yellow Solution": { emoji: "🟡", color: "#ffca42" },
  "Green Solution": { emoji: "🟢", color: "#39c982" }
};

const combinations = {
  "Blue Solution|Water": "Blue Mixture",
  "Red Solution|Yellow Solution": "Orange Mixture",
  "Green Solution|Water": "Green Mixture",
  "Blue Solution|Yellow Solution": "Green Mixture",
  "Red Solution|Water": "Pink Mixture",
  "Blue Solution|Red Solution": "Purple Mixture"
};

// ======================================
// GAME VARIABLES
// ======================================

let currentLevel = 1;
let pendingLevel = 1;
let unlockedLevel = 1;

let score = 0;
let lives = 3;
let timeLeft = 60;

let playing = false;
let completed = false;
let gameFinished = false;

let timerInterval = null;
let animationId = null;

let player = {
  x: 55,
  y: 55,
  size: 30,
  speed: 3.5
};

let keys = {};
let materials = [];
let hazards = [];
let targets = [];
let collected = [];

let selectedMaterial = null;
let currentTargetIndex = 0;
let damageCooldown = 0;
let frameTime = 0;

const station = {
  x: 450,
  y: 250,
  radius: 35
};

// ======================================
// DASHBOARD
// ======================================

function showLevels() {
  document.getElementById("levels").scrollIntoView({
    behavior: "smooth"
  });
}

function renderLevels() {
  const grid = document.getElementById("levelGrid");
  grid.innerHTML = "";

  levels.forEach((level, index) => {
    const number = index + 1;
    const unlocked = number <= unlockedLevel;

    const card = document.createElement("article");
    card.className = "level-card " + (unlocked ? "unlocked" : "");

    card.innerHTML = `
      <div style="color:#8298a9;font-size:12px">LEVEL 0${number}</div>
      <div class="level-icon">${unlocked ? level.icon : "🔒"}</div>
      <h3>${level.name}</h3>
      <p>${level.description}</p>
      <div class="difficulty ${level.difficulty.toLowerCase()}">
        ${level.difficulty}
      </div>
      <button type="button" ${unlocked ? "" : "disabled"}>
        ${unlocked ? "PLAY LEVEL →" : "LOCKED"}
      </button>
    `;

    if (unlocked) {
      card.querySelector("button").addEventListener("click", () => {
        selectLevel(number);
      });
    }

    grid.appendChild(card);
  });
}

// ======================================
// TUTORIAL
// ======================================

function selectLevel(number) {
  if (number > unlockedLevel) return;

  pendingLevel = number;

  const level = levels[number - 1];

  document.getElementById("tutorialTitle").textContent =
    `Ready for Level ${number}?`;

  document.getElementById("tutorialDescription").textContent =
    `${level.name}: ${level.description}`;

  dashboard.classList.add("hidden");
  tutorialScreen.classList.remove("hidden");
}

function launchTutorialLevel() {
  tutorialScreen.classList.add("hidden");
  startLevel(pendingLevel);
}

// ======================================
// START LEVEL
// ======================================

function startLevel(number) {
  if (number < 1 || number > levels.length) return;

  stopGame();

  currentLevel = number;

  const config = levels[number - 1];

  score = 0;
  lives = 3;
  timeLeft = config.time;

  currentTargetIndex = 0;
  collected = [];
  selectedMaterial = null;

  playing = true;
  completed = false;
  gameFinished = false;
  damageCooldown = 0;
  frameTime = 0;
  keys = {};

  player = {
    x: 55,
    y: 55,
    size: 30,
    speed: 3.5
  };

  createTargets(config);
  createHazards(config);
  loadCurrentExperiment();

  dashboard.classList.add("hidden");
  tutorialScreen.classList.add("hidden");
  resultScreen.classList.add("hidden");
  gameScreen.classList.remove("hidden");

  document.getElementById("levelTitle").textContent =
    `LEVEL ${number} – ${config.name}`;

  updateHUD();
  drawGame();

  timerInterval = setInterval(() => {
    if (!playing) return;

    timeLeft--;
    updateHUD();

    if (timeLeft <= 0) {
      endGame(false, "Time is over! Try the experiment again.");
    }
  }, 1000);

  animationId = requestAnimationFrame(gameLoop);
}

function stopGame() {
  playing = false;

  clearInterval(timerInterval);

  if (animationId !== null) {
    cancelAnimationFrame(animationId);
  }

  animationId = null;
  keys = {};
}

// ======================================
// CREATE TARGETS AND HAZARDS
// ======================================

function createTargets(config) {
  const positions = [
    { x: 790, y: 95 },
    { x: 790, y: 250 },
    { x: 790, y: 405 }
  ];

  targets = config.recipes.map((recipe, index) => ({
    ...positions[index],
    done: false
  }));
}

function createHazards(config) {
  const positions = [
    { x: 280, y: 185 },
    { x: 540, y: 345 },
    { x: 620, y: 130 }
  ];

  hazards = Array.from({ length: config.hazards }, (_, i) => ({
    x: positions[i].x,
    y: positions[i].y,
    w: 34,
    h: 34,
    dx: i % 2 === 0
      ? 1.5 + currentLevel * 0.25
      : -1.5 - currentLevel * 0.25,
    min: 130,
    max: 755
  }));
}

// ======================================
// LOAD EXPERIMENT
// ======================================

function loadCurrentExperiment() {
  const recipe = levels[currentLevel - 1].recipes[currentTargetIndex];

  const positions = [
    { x: 180, y: 100 },
    { x: 700, y: 100 }
  ];

  materials = recipe.map((name, index) => ({
    name,
    x: positions[index].x,
    y: positions[index].y,
    size: 24,
    collected: false
  }));

  collected = [];
  selectedMaterial = null;

  document.getElementById("instructions").textContent =
    `Experiment ${currentTargetIndex + 1}: Collect ${recipe.join(" and ")}. Then visit the mixing station and press SPACE.`;

  updateHUD();
}

// ======================================
// GAME LOOP
// ======================================

function gameLoop() {
  if (!playing) return;

  updateGame();
  drawGame();

  if (playing) {
    animationId = requestAnimationFrame(gameLoop);
  }
}

// ======================================
// PLAYER MOVEMENT AND COLLISIONS
// ======================================

function updateGame() {
  frameTime++;

  const oldX = player.x;
  const oldY = player.y;

  if (keys.ArrowUp || keys.w || keys.W) {
    player.y -= player.speed;
  }

  if (keys.ArrowDown || keys.s || keys.S) {
    player.y += player.speed;
  }

  if (keys.ArrowLeft || keys.a || keys.A) {
    player.x -= player.speed;
  }

  if (keys.ArrowRight || keys.d || keys.D) {
    player.x += player.speed;
  }

  player.x = Math.max(
    8,
    Math.min(canvas.width - player.size - 8, player.x)
  );

  player.y = Math.max(
    8,
    Math.min(canvas.height - player.size - 8, player.y)
  );

  const hit = hazards.some(h => rectCollision(player, h));

  if (hit) {
    player.x = oldX;
    player.y = oldY;

    if (damageCooldown <= 0) {
      lives--;
      damageCooldown = 75;
      updateHUD();

      if (lives <= 0) {
        endGame(false, "You ran out of lives. Avoid the moving laboratory hazards!");
        return;
      }
    }
  }

  if (damageCooldown > 0) {
    damageCooldown--;
  }

  hazards.forEach(h => {
    h.x += h.dx;

    if (h.x < h.min || h.x + h.w > h.max) {
      h.dx *= -1;
    }
  });

  materials.forEach(material => {
    if (
      !material.collected &&
      distanceToPoint(player, material.x, material.y) < 35
    ) {
      material.collected = true;
      collected.push(material.name);
      score += 10;
      updateHUD();

      if (collected.length === 2) {
        setInstruction(
          "Both materials collected! Go to the centre mixing station and press SPACE."
        );
      }
    }
  });

  if (selectedMaterial) {
    const target = targets[currentTargetIndex];

    if (
      target &&
      distanceToPoint(player, target.x, target.y) < 43
    ) {
      completeTarget();
    }
  }
}

// ======================================
// MIXING ACTION
// ======================================

function interact() {
  if (!playing) return;

  if (collected.length < 2) {
    setInstruction("Collect both required materials before mixing.");
    return;
  }

  if (distanceToPoint(player, station.x, station.y) > 78) {
    setInstruction("Move closer to the centre mixing station before pressing SPACE.");
    return;
  }

  combineMaterials();
}

function combineMaterials() {
  const pair = collected.slice().sort().join("|");

  const recipe = levels[currentLevel - 1]
    .recipes[currentTargetIndex]
    .slice()
    .sort()
    .join("|");

  const result = combinations[pair];

  if (!result || pair !== recipe) {
    setInstruction("Incorrect combination. Collect the correct materials again.");
    loadCurrentExperiment();
    return;
  }

  selectedMaterial = result;
  collected = [];
  score += 25;

  updateHUD();

  setInstruction(
    `Great! You created ${result}. Move to the glowing target on the right.`
  );
}

// ======================================
// COMPLETE TARGET
// ======================================

function completeTarget() {
  const target = targets[currentTargetIndex];

  if (!target || target.done) return;

  target.done = true;
  score += 50;
  selectedMaterial = null;
  currentTargetIndex++;

  updateHUD();

  if (currentTargetIndex >= levels[currentLevel - 1].recipes.length) {
    endGame(
      true,
      "Excellent work! You successfully completed every experiment in this level."
    );
    return;
  }

  loadCurrentExperiment();

  setInstruction(
    `Target completed! Collect the materials for experiment ${currentTargetIndex + 1}.`
  );
}

function setInstruction(message) {
  document.getElementById("instructions").textContent = message;
}

// ======================================
// DRAWING HELPERS
// ======================================

function drawRoundedRect(x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function drawGlowCircle(x, y, radius, color) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 22;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ======================================
// DRAW GAME
// ======================================

function drawGame() {
  const time = frameTime / 60;
  const pulse = 1 + Math.sin(time * 3) * 0.06;
  const bob = Math.sin(time * 8) * 2;

  // Background
  const bg = ctx.createLinearGradient(0, 0, 900, 500);
  bg.addColorStop(0, "#101d38");
  bg.addColorStop(0.5, "#142747");
  bg.addColorStop(1, "#0b1630");

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 500);

  // Grid
  ctx.strokeStyle = "rgba(66,232,255,0.10)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= 900; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 500);
    ctx.stroke();
  }

  for (let y = 0; y <= 500; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(900, y);
    ctx.stroke();
  }

  // Border
  ctx.save();
  ctx.strokeStyle = "#42e8ff";
  ctx.lineWidth = 4;
  ctx.shadowColor = "#42e8ff";
  ctx.shadowBlur = 14;
  ctx.strokeRect(4, 4, 892, 492);
  ctx.restore();

  // Mixing station glow
  const glow = ctx.createRadialGradient(
    station.x, station.y, 5,
    station.x, station.y, 85
  );

  glow.addColorStop(0, "rgba(66,232,255,.32)");
  glow.addColorStop(1, "rgba(66,232,255,0)");

  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(station.x, station.y, 85, 0, Math.PI * 2);
  ctx.fill();

  // Mixing station rings
  ctx.save();
  ctx.strokeStyle = "#42e8ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(station.x, station.y, 48 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  const stationGradient = ctx.createLinearGradient(
    station.x - 35, station.y - 35,
    station.x + 35, station.y + 35
  );

  stationGradient.addColorStop(0, "#236b87");
  stationGradient.addColorStop(1, "#182e57");

  ctx.fillStyle = stationGradient;
  ctx.beginPath();
  ctx.arc(station.x, station.y, 36, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#42e8ff";
  ctx.stroke();

  ctx.font = "30px Arial";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.fillText("⚗️", station.x, station.y + 11);
  ctx.restore();

  // Materials
  materials.forEach(m => {
    if (m.collected) return;

    const info = materialInfo[m.name];
    const radius = 24 + Math.sin(time * 4 + m.x) * 2;

    drawGlowCircle(m.x, m.y, radius + 3, info.color);

    const gradient = ctx.createRadialGradient(
      m.x - 8, m.y - 8, 2,
      m.x, m.y, radius
    );

    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(.3, info.color);
    gradient.addColorStop(1, "#152c50");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(m.x, m.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = "24px Arial";
    ctx.textAlign = "center";
    ctx.fillText(info.emoji, m.x, m.y + 8);
  });

  // Hazards
  hazards.forEach(h => {
    ctx.save();

    ctx.shadowColor = "#ff4c6a";
    ctx.shadowBlur = 15;

    const gradient = ctx.createLinearGradient(
      h.x, h.y, h.x + h.w, h.y + h.h
    );

    gradient.addColorStop(0, "#ff6b7c");
    gradient.addColorStop(1, "#a51f49");

    ctx.fillStyle = gradient;
    drawRoundedRect(h.x, h.y, h.w, h.h, 8);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.font = "22px Arial";
    ctx.textAlign = "center";
    ctx.fillText("⚠️", h.x + h.w / 2, h.y + 26);

    ctx.restore();
  });

  // Targets
  targets.forEach((target, index) => {
    const active = index === currentTargetIndex && !target.done;

    ctx.save();

    if (active) {
      ctx.shadowColor = "#ffc857";
      ctx.shadowBlur = 20;
    }

    ctx.strokeStyle = target.done ? "#42e8bd" : "#ffc857";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(target.x, target.y, active ? 37 * pulse : 36, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = target.done ? "#087d75" : "#b75b25";
    ctx.beginPath();
    ctx.arc(target.x, target.y, 27, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.font = "25px Arial";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.fillText(target.done ? "✓" : "🎯", target.x, target.y + 9);

    ctx.restore();
  });

  // Scientist
  ctx.save();

  const px = player.x + player.size / 2;
  const py = player.y + player.size / 2 + bob;

  if (damageCooldown > 0 && Math.floor(time * 15) % 2 === 0) {
    ctx.globalAlpha = .45;
  }

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath();
  ctx.ellipse(px, py + 22, 17, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  const coat = ctx.createLinearGradient(
    px - 12, py, px + 12, py + 25
  );

  coat.addColorStop(0, "#ffffff");
  coat.addColorStop(1, "#9bc8ed");

  ctx.fillStyle = coat;
  drawRoundedRect(px - 13, py + 1, 26, 23, 7);
  ctx.fill();

  ctx.strokeStyle = "#4c9bd5";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Shirt
  ctx.fillStyle = "#42e8ff";
  ctx.beginPath();
  ctx.moveTo(px - 5, py + 3);
  ctx.lineTo(px + 5, py + 3);
  ctx.lineTo(px, py + 19);
  ctx.closePath();
  ctx.fill();

  // Arms
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(px - 11, py + 7);
  ctx.lineTo(px - 17, py + 15);
  ctx.moveTo(px + 11, py + 7);
  ctx.lineTo(px + 17, py + 15);
  ctx.stroke();

  // Head
  ctx.fillStyle = "#f2bd8e";
  ctx.beginPath();
  ctx.arc(px, py - 9, 10, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = "#70442c";
  ctx.beginPath();
  ctx.arc(px, py - 14, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(px - 9, py - 14, 4, 8);

  // Goggles
  ctx.strokeStyle = "#42e8ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py - 9, 7, Math.PI, Math.PI * 2);
  ctx.stroke();

  // Eyes
  ctx.fillStyle = "#26364f";
  ctx.beginPath();
  ctx.arc(px - 3, py - 9, 1.3, 0, Math.PI * 2);
  ctx.arc(px + 3, py - 9, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Label
  ctx.shadowColor = "#42e8ff";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#42e8ff";
  ctx.font = "bold 10px Arial";
  ctx.textAlign = "center";
  ctx.fillText("SCIENTIST", px, py + 37);

  ctx.restore();

  // Selected mixture
  if (selectedMaterial) {
    ctx.save();

    ctx.fillStyle = "rgba(10,20,43,.9)";
    drawRoundedRect(315, 455, 270, 30, 10);
    ctx.fill();

    ctx.strokeStyle = "#42e8ff";
    ctx.stroke();

    ctx.fillStyle = "#42e8ff";
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";
    ctx.fillText(`MIXTURE: ${selectedMaterial}`, 450, 475);

    ctx.restore();
  }

  ctx.textAlign = "left";
}

// ======================================
// DISTANCE AND COLLISION
// ======================================

function distanceToPoint(obj, x, y) {
  return Math.hypot(
    obj.x + obj.size / 2 - x,
    obj.y + obj.size / 2 - y
  );
}

function rectCollision(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.size > b.x &&
    a.y < b.y + b.h &&
    a.y + a.size > b.y
  );
}

// ======================================
// HUD
// ======================================

function updateHUD() {
  document.getElementById("score").textContent = score;
  document.getElementById("lives").textContent = lives;
  document.getElementById("timer").textContent = timeLeft;

  const done = targets.filter(t => t.done).length;

  document.getElementById("targetCount").textContent =
    `${done}/${targets.length}`;

  document.getElementById("inventory").textContent =
    "Inventory: " +
    (collected.length ? collected.join(", ") : "Empty") +
    (selectedMaterial ? ` | Mixture: ${selectedMaterial}` : "");
}

// ======================================
// WIN / LOSE
// ======================================

function endGame(won, message) {
  if (!playing) return;

  stopGame();
  completed = won;

  if (won) {
    if (currentLevel < 5) {
      unlockedLevel = Math.max(unlockedLevel, currentLevel + 1);
    } else {
      gameFinished = true;
    }
  }

  document.getElementById("resultIcon").textContent =
    won ? "🏆" : "🧪";

  document.getElementById("resultTitle").textContent =
    won
      ? (gameFinished ? "MASTER SCIENTIST!" : "MISSION COMPLETE!")
      : "MISSION FAILED!";

  document.getElementById("resultMessage").textContent =
    gameFinished
      ? "Congratulations! You completed all five laboratory missions."
      : message;

  document.getElementById("resultScore").textContent =
    `Final Score: ${score}`;

  document.getElementById("resultButton").textContent =
    won
      ? (gameFinished ? "PLAY AGAIN" : "NEXT LEVEL →")
      : "TRY AGAIN";

  resultScreen.classList.remove("hidden");
}

function resultAction() {
  resultScreen.classList.add("hidden");

  if (!completed) {
    startLevel(currentLevel);
    return;
  }

  if (gameFinished) {
    gameFinished = false;
    unlockedLevel = 1;
    renderLevels();
    startLevel(1);
    return;
  }

  startLevel(currentLevel + 1);
}

function restartGame() {
  startLevel(currentLevel);
}

// ======================================
// BACK TO DASHBOARD
// ======================================

function backToDashboard() {
  stopGame();

  resultScreen.classList.add("hidden");
  tutorialScreen.classList.add("hidden");
  gameScreen.classList.add("hidden");

  dashboard.classList.remove("hidden");

  renderLevels();

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// ======================================
// KEYBOARD CONTROLS
// ======================================

document.addEventListener("keydown", event => {
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)
  ) {
    event.preventDefault();
  }

  keys[event.key] = true;

  if (event.code === "Space" && !event.repeat) {
    interact();
  }
});

document.addEventListener("keyup", event => {
  keys[event.key] = false;
});

// ======================================
// CLICK / TOUCH MOVEMENT BUTTONS
// ======================================

document.querySelectorAll(".move-btn").forEach(button => {
  const key = button.dataset.key;

  function stopMovement() {
    keys[key] = false;
    button.classList.remove("active");
  }

  button.addEventListener("pointerdown", event => {
    event.preventDefault();

    if (!playing) return;

    keys[key] = true;
    button.classList.add("active");

    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener("pointerup", stopMovement);
  button.addEventListener("pointercancel", stopMovement);
  button.addEventListener("lostpointercapture", stopMovement);

  window.addEventListener("blur", stopMovement);
});

// ======================================
// INITIALIZE
// ======================================

renderLevels();
